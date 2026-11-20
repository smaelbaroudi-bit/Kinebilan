// Sauvegarde / restauration — fichier chiffré par mot de passe (js/crypto.js).
// Les anciens fichiers JSON en clair restent importables (compatibilité), après validation stricte.
import { exportAll, importAll, getMeta, saveMeta } from './db.js';
import { todayISO } from './utils.js';
import { encryptJSON, decryptJSON, isEncrypted } from './crypto.js';

export const BACKUP_REMINDER_DAYS = 14;
export const MIN_PASSWORD_LENGTH = 8;
const MAX_FILE_BYTES = 200 * 1024 * 1024;   // garde-fou mémoire sur smartphone

// Extension .json (contenu = enveloppe JSON chiffrée) : iOS ne laisse pas sélectionner dans le sélecteur
// de fichiers une extension inconnue (.kbk sans UTI déclaré), et Android ne partage ni l'une ni l'autre
// (repli sur téléchargement). .json reste donc le choix le plus fiable pour l'import sur un autre appareil.
export function backupFilename() {
  return `kinebilan-sauvegarde-${todayISO()}.json`;
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.hidden = true;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Exporte toutes les données, chiffrées avec `password` (≥ 8 caractères).
 * { share = true } essaie navigator.share (fichier) d'abord.
 * -> { method: 'share' | 'download', count: { patients, bilans } }
 * Lève une AbortError si l'utilisateur annule le partage.
 */
export async function exportBackup({ password, share = true } = {}) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Mot de passe requis (${MIN_PASSWORD_LENGTH} caractères minimum).`);
  }
  const dump = await exportAll();
  const envelope = await encryptJSON(dump, password);
  const filename = backupFilename();
  const blob = new Blob([JSON.stringify(envelope)], { type: 'application/json' });
  let method = 'download';
  let file = null;
  try { file = new File([blob], filename, { type: 'application/json' }); } catch { /* old Safari */ }
  let canShare = false;
  try { canShare = !!(share && file && navigator.canShare && navigator.canShare({ files: [file] })); } catch { canShare = false; }
  if (canShare) {
    await navigator.share({ files: [file], title: 'Sauvegarde KinéBilan (chiffrée)' });
    method = 'share';
  } else {
    download(blob, filename);
  }
  await saveMeta({ lastBackupAt: new Date().toISOString() });
  return { method, count: { patients: dump.patients.length, bilans: dump.bilans.length } };
}

// ---------- validation / assainissement d'une sauvegarde importée ----------

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DEPTH = 24;
const MAX_STRING = 8 * 1024 * 1024;
const MAX_ID = 200;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_RE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/;
const RASTER_DATAURL_RE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
const MAX_IMAGE_DATAURL = 3 * 1024 * 1024;

const isPlainObject = v => !!v && typeof v === 'object' && !Array.isArray(v)
  && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);

/** Deep copy of JSON-like data: drops prototype-polluting keys, functions, non-finite numbers, excessive depth. */
function cleanValue(v, depth = 0) {
  if (v === null) return null;
  switch (typeof v) {
    case 'string': return v.length > MAX_STRING ? v.slice(0, MAX_STRING) : v;
    case 'number': return Number.isFinite(v) ? v : null;
    case 'boolean': return v;
    case 'object': break;
    default: return undefined;
  }
  if (depth >= MAX_DEPTH) return undefined;
  if (Array.isArray(v)) return v.map(x => cleanValue(x, depth + 1)).filter(x => x !== undefined);
  if (!isPlainObject(v)) return undefined;
  const out = {};
  for (const k of Object.keys(v)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    const c = cleanValue(v[k], depth + 1);
    if (c !== undefined) out[k] = c;
  }
  return out;
}

const str = v => (typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
const validId = v => typeof v === 'string' && v.length > 0 && v.length <= MAX_ID;
const isoOr = (v, d = '') => (typeof v === 'string' && ISO_RE.test(v) ? v : d);
const MAGIC = {
  png: b => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
    && b[12] === 0x49 && b[13] === 0x48 && b[14] === 0x44 && b[15] === 0x52, // PNG signature + IHDR chunk
  jpeg: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  gif: b => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 && (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61,
  webp: b => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
};
/** True if the base64 payload starts with the binary signature of the declared raster type. */
function hasValidImageSignature(v) {
  const m = /^data:image\/(png|jpeg|webp|gif);base64,/.exec(v);
  if (!m) return false;
  try {
    const head = atob(v.slice(m[0].length, m[0].length + 24)); // 18 bytes are enough for every check
    if (head.length < 16) return false;
    const bytes = Array.from(head, c => c.charCodeAt(0));
    return MAGIC[m[1]](bytes);
  } catch {
    return false;
  }
}
export const isSafeImageDataURL = v => typeof v === 'string' && v.length <= MAX_IMAGE_DATAURL && RASTER_DATAURL_RE.test(v)
  && hasValidImageSignature(v);

const PATIENT_STRINGS = ['nom', 'prenom', 'telephone', 'profession', 'medecinPrescripteur', 'notes'];
function sanitizePatient(raw) {
  const p = cleanValue(raw);
  if (!isPlainObject(p) || !validId(p.id)) return null;
  for (const k of PATIENT_STRINGS) p[k] = str(p[k]);
  p.dateNaissance = typeof p.dateNaissance === 'string' && DATE_RE.test(p.dateNaissance) ? p.dateNaissance : '';
  p.sexe = ['F', 'M', 'autre'].includes(p.sexe) ? p.sexe : '';
  p.createdAt = isoOr(p.createdAt);
  p.updatedAt = isoOr(p.updatedAt);
  return p;
}

function sanitizeBilan(raw) {
  const b = cleanValue(raw);
  if (!isPlainObject(b) || !validId(b.id) || !validId(b.patientId)) return null;
  b.type = ['initial', 'intermediaire', 'final'].includes(b.type) ? b.type : 'initial';
  b.date = typeof b.date === 'string' && DATE_RE.test(b.date) ? b.date : '';
  b.modules = Array.isArray(b.modules) ? b.modules.filter(m => typeof m === 'string' && m.length <= MAX_ID) : [];
  if (!isPlainObject(b.data)) b.data = {};
  for (const k of Object.keys(b.data)) if (!isPlainObject(b.data[k])) delete b.data[k];
  b.status = b.status === 'termine' ? 'termine' : 'brouillon';
  if ('programme' in b && !isPlainObject(b.programme)) delete b.programme;
  b.createdAt = isoOr(b.createdAt);
  b.updatedAt = isoOr(b.updatedAt);
  return b;
}

const SETTINGS_STRINGS = ['nomCabinet', 'praticien', 'titre', 'adresse', 'codePostal', 'ville',
  'telephone', 'email', 'rpps', 'adeli'];
function sanitizeSettings(raw) {
  let s = raw;
  if (Array.isArray(s)) s = s.find(x => x && x.key === 'cabinet');
  if (!isPlainObject(s)) return null;
  const out = { key: 'cabinet' };   // whitelist: unknown keys (e.g. 'meta') are ignored
  for (const k of SETTINGS_STRINGS) out[k] = str(s[k]).slice(0, 2000);
  out.logo = isSafeImageDataURL(s.logo) ? s.logo : '';
  out.signature = isSafeImageDataURL(s.signature) ? s.signature : '';
  return out;
}

/** Validates a decrypted / plain dump -> sanitized dump (throws a French message if unusable). */
export function validateDump(raw) {
  if (!isPlainObject(raw) || raw.app !== 'kinebilan') throw new Error("Ce fichier n'est pas une sauvegarde KinéBilan.");
  if (!Array.isArray(raw.patients) || !Array.isArray(raw.bilans)) throw new Error('Sauvegarde incomplète ou corrompue.');
  const patients = raw.patients.map(sanitizePatient).filter(Boolean);
  const bilans = raw.bilans.map(sanitizeBilan).filter(Boolean);
  const rejected = (raw.patients.length - patients.length) + (raw.bilans.length - bilans.length);
  return {
    app: 'kinebilan',
    version: Number.isInteger(raw.version) ? raw.version : 1,
    exportedAt: isoOr(raw.exportedAt),
    patients, bilans,
    settings: sanitizeSettings(raw.settings),
    rejected,
  };
}

/**
 * Lit un fichier de sauvegarde (sans le déchiffrer).
 * -> { encrypted: true, envelope } | { encrypted: false, dump /* validé *\/ }
 */
export async function openBackupFile(file) {
  if (!file) throw new Error('Aucun fichier sélectionné.');
  if (file.size > MAX_FILE_BYTES) throw new Error('Fichier trop volumineux pour une sauvegarde KinéBilan.');
  const text = await file.text();
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error("Fichier illisible : ce n'est pas une sauvegarde KinéBilan."); }
  if (isEncrypted(parsed)) return { encrypted: true, envelope: parsed };
  if (isPlainObject(parsed) && parsed.app === 'kinebilan' && parsed.format === 'encrypted') {
    throw new Error('Sauvegarde chiffrée endommagée ou incomplète.');
  }
  return { encrypted: false, dump: validateDump(parsed) };
}

/**
 * Déchiffre une enveloppe -> dump validé.
 * Lève Error('MOT_DE_PASSE') si le mot de passe est incorrect (ou le fichier altéré).
 */
export async function unlockBackup(envelope, password) {
  let raw;
  try {
    raw = await decryptJSON(envelope, password);
  } catch (err) {
    if (err && err.message === 'MOT_DE_PASSE') throw err;
    if (err && err.message === 'FORMAT') throw new Error('Sauvegarde chiffrée endommagée ou de format inconnu.');
    throw err;
  }
  return validateDump(raw);
}

/** Compatibilité : lit et valide un fichier -> dump (mot de passe requis si chiffré). */
export async function readBackupFile(file, { password } = {}) {
  const r = await openBackupFile(file);
  if (!r.encrypted) return r.dump;
  if (!password) throw new Error('MOT_DE_PASSE_REQUIS');
  return unlockBackup(r.envelope, password);
}

/** Importe un fichier (fusion par défaut) -> { patients, bilans } */
export async function importBackupFile(file, { merge = true, password } = {}) {
  const dump = await readBackupFile(file, { password });
  return importAll(dump, { merge });
}

/** Ouvre le sélecteur de fichier -> Promise<File|null> */
export function pickBackupFile() {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.hidden = true;
    input.addEventListener('change', () => { resolve(input.files[0] || null); input.remove(); });
    input.addEventListener('cancel', () => { resolve(null); input.remove(); });
    document.body.appendChild(input);
    input.click();
  });
}

/** -> { lastBackupAt: ISO|'', days: number|null, due: boolean } */
export async function backupStatus() {
  const { lastBackupAt } = await getMeta();
  if (!lastBackupAt) return { lastBackupAt: '', days: null, due: true };
  const days = Math.floor((Date.now() - new Date(lastBackupAt).getTime()) / 86400000);
  return { lastBackupAt, days, due: days > BACKUP_REMINDER_DAYS };
}
