// IndexedDB access layer — see docs/ARCHITECTURE.md (API Agent A)
import { uid } from './utils.js';

const DB_NAME = 'kinebilan';
const DB_VERSION = 1;
let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('patients')) db.createObjectStore('patients', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('bilans')) {
        const s = db.createObjectStore('bilans', { keyPath: 'id' });
        s.createIndex('patientId', 'patientId', { unique: false });
      }
      if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); dbPromise = null; };
      resolve(db);
    };
    req.onerror = () => { dbPromise = null; reject(req.error); };
    req.onblocked = () => console.warn('IndexedDB bloquée par un autre onglet');
  });
  return dbPromise;
}

function reqP(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaction annulée'));
  });
}

async function store(name, mode = 'readonly') {
  const db = await openDB();
  return db.transaction(name, mode).objectStore(name);
}

const collator = new Intl.Collator('fr', { sensitivity: 'base' });
const nowISO = () => new Date().toISOString();

// ---- Patients ----
export async function getPatients() {
  const list = await reqP((await store('patients')).getAll());
  return list.sort((a, b) =>
    collator.compare(a.nom || '', b.nom || '') || collator.compare(a.prenom || '', b.prenom || ''));
}

export async function getPatient(id) {
  return (await reqP((await store('patients')).get(id))) || null;
}

export async function savePatient(patient) {
  const now = nowISO();
  const p = {
    nom: '', prenom: '', dateNaissance: '', sexe: '', telephone: '', profession: '',
    medecinPrescripteur: '', notes: '',
    ...patient,
    id: patient.id || uid(),
    createdAt: patient.createdAt || now,
    updatedAt: now,
  };
  const s = await store('patients', 'readwrite');
  await reqP(s.put(p));
  return p;
}

export async function deletePatient(id) {
  const db = await openDB();
  const tx = db.transaction(['patients', 'bilans', 'settings'], 'readwrite');
  tx.objectStore('patients').delete(id);
  const idx = tx.objectStore('bilans').index('patientId');
  const keys = await reqP(idx.getAllKeys(id));
  for (const k of keys) tx.objectStore('bilans').delete(k);
  await updateBilanIndex(tx.objectStore('settings'), entries => { for (const k of keys) delete entries[k]; });
  await txDone(tx);
}

// ---- Bilans ----
function compareBilans(a, b) {
  return (a.date || '').localeCompare(b.date || '') || (a.createdAt || '').localeCompare(b.createdAt || '');
}

export async function getBilans(patientId) {
  const s = await store('bilans');
  const list = await reqP(s.index('patientId').getAll(patientId));
  return list.sort(compareBilans);
}

export async function getAllBilans() {
  return (await reqP((await store('bilans')).getAll())).sort(compareBilans);
}

export async function getBilan(id) {
  return (await reqP((await store('bilans')).get(id))) || null;
}

export async function saveBilan(bilan) {
  const now = nowISO();
  const b = {
    type: 'initial', date: now.slice(0, 10), modules: [], data: {}, status: 'brouillon',
    ...bilan,
    id: bilan.id || uid(),
    createdAt: bilan.createdAt || now,
    updatedAt: now,
  };
  const db = await openDB();
  const tx = db.transaction(['bilans', 'settings'], 'readwrite');
  tx.objectStore('bilans').put(b);
  await updateBilanIndex(tx.objectStore('settings'), entries => { entries[b.id] = bilanSummary(b); });
  await txDone(tx);
  return b;
}

export async function deleteBilan(id) {
  const db = await openDB();
  const tx = db.transaction(['bilans', 'settings'], 'readwrite');
  tx.objectStore('bilans').delete(id);
  await updateBilanIndex(tx.objectStore('settings'), entries => { delete entries[id]; });
  await txDone(tx);
}

// ---- Bilan dates summary (OPT-7) ----
// Settings record { key: 'bilanIndex', v: 1, entries: { [bilanId]: [patientId, date] } }, updated in the same
// transaction as every bilan write, so the patient list no longer deserializes every full bilan.
// No IndexedDB version change. Missing or inconsistent (count differs) -> rebuilt once from the bilans store.
// Internal: not exported in backups (exportAll only reads the 'cabinet' record).
const BILAN_INDEX = 'bilanIndex';
const bilanSummary = b => [b.patientId, b.date || ''];

async function updateBilanIndex(settingsStore, mutate) {
  const cur = await reqP(settingsStore.get(BILAN_INDEX));
  if (!cur || cur.v !== 1 || !cur.entries) { settingsStore.delete(BILAN_INDEX); return; } // rebuilt on next read
  mutate(cur.entries);
  settingsStore.put(cur);
}

/** -> Map(patientId -> date 'YYYY-MM-DD' of the most recent bilan) */
export async function getLastBilanDates() {
  const db = await openDB();
  let tx = db.transaction(['bilans', 'settings'], 'readonly');
  const [idx, count] = await Promise.all([
    reqP(tx.objectStore('settings').get(BILAN_INDEX)), reqP(tx.objectStore('bilans').count()),
  ]);
  if (!count) return new Map(); // nothing to summarize: no record written (an emptied base stays empty)
  let entries = idx && idx.v === 1 && idx.entries;
  if (!entries || Object.keys(entries).length !== count) {
    // Single read-write transaction: no bilan write can slip between the full read and the stored summary.
    tx = db.transaction(['bilans', 'settings'], 'readwrite');
    const all = await reqP(tx.objectStore('bilans').getAll());
    entries = {};
    for (const b of all) entries[b.id] = bilanSummary(b);
    tx.objectStore('settings').put({ key: BILAN_INDEX, v: 1, entries });
    await txDone(tx);
  }
  const last = new Map();
  for (const [patientId, date] of Object.values(entries)) {
    if (!last.has(patientId) || date >= last.get(patientId)) last.set(patientId, date);
  }
  return last;
}

// ---- Settings ----
const DEFAULT_SETTINGS = {
  key: 'cabinet', nomCabinet: '', praticien: '', titre: '', adresse: '', codePostal: '', ville: '',
  telephone: '', email: '', rpps: '', adeli: '', logo: '', signature: '',
};

export async function getSettings() {
  const s = await reqP((await store('settings')).get('cabinet'));
  return { ...DEFAULT_SETTINGS, ...(s || {}), key: 'cabinet' };
}

export async function saveSettings(settings) {
  const s = { ...DEFAULT_SETTINGS, ...settings, key: 'cabinet' };
  await reqP((await store('settings', 'readwrite')).put(s));
  return s;
}

// Internal metadata (key 'meta'): { lastBackupAt: ISO|'' }
export async function getMeta() {
  const m = await reqP((await store('settings')).get('meta'));
  return { lastBackupAt: '', ...(m || {}), key: 'meta' };
}

export async function saveMeta(patch) {
  const m = { ...(await getMeta()), ...patch, key: 'meta' };
  await reqP((await store('settings', 'readwrite')).put(m));
  return m;
}

// ---- Export / import ----
export async function exportAll() {
  const db = await openDB();
  const tx = db.transaction(['patients', 'bilans', 'settings'], 'readonly');
  const [patients, bilans, settings] = await Promise.all([
    reqP(tx.objectStore('patients').getAll()),
    reqP(tx.objectStore('bilans').getAll()),
    reqP(tx.objectStore('settings').get('cabinet')),
  ]);
  return {
    app: 'kinebilan', version: 1, exportedAt: nowISO(),
    patients, bilans, settings: settings ? { ...DEFAULT_SETTINGS, ...settings } : { ...DEFAULT_SETTINGS },
  };
}

/**
 * merge=true : ajoute/met à jour (le plus récent `updatedAt` l'emporte pour un même id).
 * merge=false : remplace toutes les données (patients, bilans, réglages cabinet).
 * -> { patients: n, bilans: n }
 */
export async function importAll(dump, { merge = true } = {}) {
  if (!dump || dump.app !== 'kinebilan') throw new Error('Fichier non reconnu (pas une sauvegarde KinéBilan).');
  const patients = Array.isArray(dump.patients) ? dump.patients.filter(p => p && p.id) : [];
  const bilans = Array.isArray(dump.bilans) ? dump.bilans.filter(b => b && b.id && b.patientId) : [];
  let settings = dump.settings;
  if (Array.isArray(settings)) settings = settings.find(s => s && s.key === 'cabinet');

  const db = await openDB();
  const tx = db.transaction(['patients', 'bilans', 'settings'], 'readwrite');
  const ps = tx.objectStore('patients'), bs = tx.objectStore('bilans'), ss = tx.objectStore('settings');
  let np = 0, nb = 0;

  if (!merge) { ps.clear(); bs.clear(); ss.delete('cabinet'); }

  const upsert = async (st, rec) => {
    if (merge) {
      const cur = await reqP(st.get(rec.id));
      if (cur && (cur.updatedAt || '') > (rec.updatedAt || '')) return false;
    }
    st.put(rec);
    return true;
  };
  for (const p of patients) if (await upsert(ps, p)) np++;
  for (const b of bilans) if (await upsert(bs, b)) nb++;

  if (settings && typeof settings === 'object') {
    const cur = merge ? await reqP(ss.get('cabinet')) : null;
    const merged = { ...DEFAULT_SETTINGS, ...(cur || {}) };
    for (const [k, v] of Object.entries(settings)) if (v !== '' && v != null) merged[k] = v;
    merged.key = 'cabinet';
    ss.put(merged);
  }
  ss.delete(BILAN_INDEX); // rebuilt on next read
  await txDone(tx);
  return { patients: np, bilans: nb };
}

// Efface toutes les données (patients, bilans, réglages, méta)
export async function clearAll() {
  const db = await openDB();
  const tx = db.transaction(['patients', 'bilans', 'settings'], 'readwrite');
  tx.objectStore('patients').clear();
  tx.objectStore('bilans').clear();
  tx.objectStore('settings').clear();
  await txDone(tx);
}
