// Sauvegarde / restauration JSON
import { exportAll, importAll, getMeta, saveMeta } from './db.js';
import { todayISO } from './utils.js';

export const BACKUP_REMINDER_DAYS = 14;

export function backupFilename() {
  return `kinebilan-sauvegarde-${todayISO()}.json`;
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Exporte toutes les données. { share = true } essaie navigator.share (fichier) d'abord.
 * -> { method: 'share' | 'download', count: { patients, bilans } }
 * Lève une AbortError si l'utilisateur annule le partage.
 */
export async function exportBackup({ share = true } = {}) {
  const dump = await exportAll();
  const filename = backupFilename();
  const json = JSON.stringify(dump, null, 1);
  const blob = new Blob([json], { type: 'application/json' });
  let method = 'download';
  let file = null;
  try { file = new File([blob], filename, { type: 'application/json' }); } catch { /* old Safari */ }
  if (share && file && navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], title: 'Sauvegarde KinéBilan' });
    method = 'share';
  } else {
    download(blob, filename);
  }
  await saveMeta({ lastBackupAt: new Date().toISOString() });
  return { method, count: { patients: dump.patients.length, bilans: dump.bilans.length } };
}

/** Lit et valide un fichier de sauvegarde -> dump */
export async function readBackupFile(file) {
  const text = await file.text();
  let dump;
  try { dump = JSON.parse(text); } catch { throw new Error('Fichier illisible (JSON invalide).'); }
  if (!dump || dump.app !== 'kinebilan') throw new Error("Ce fichier n'est pas une sauvegarde KinéBilan.");
  if (!Array.isArray(dump.patients) || !Array.isArray(dump.bilans)) throw new Error('Sauvegarde incomplète ou corrompue.');
  return dump;
}

/** Importe un fichier (fusion par défaut) -> { patients, bilans } */
export async function importBackupFile(file, { merge = true } = {}) {
  const dump = await readBackupFile(file);
  return importAll(dump, { merge });
}

/** Ouvre le sélecteur de fichier -> Promise<File|null> */
export function pickBackupFile() {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.style.display = 'none';
    input.addEventListener('change', () => { resolve(input.files[0] || null); input.remove(); });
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
