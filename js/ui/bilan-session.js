// Bilan editing session shared by the full editor (bilan-editor.js) and the guided editor (bilan-adaptive.js):
// loading bilan + patient, emergency draft (localStorage), autosave (600 ms), flush, pagehide/visibilitychange,
// flush hooks (service worker update), save status.
import { h, ageFromBirthdate } from '../utils.js';
import { getBilan, getPatient, saveBilan, getBilans } from '../db.js';
import { writeDraft, clearDraft, takeNewerDraft, addFlushHook } from './screens/common.js';

export const SAVE_DELAY = 600;

/**
 * Loads a bilan. Returns null when it does not exist (the caller shows its own error screen).
 * Returned session:
 * - bilan (getter, always the latest state), patient, allBilans, saveStatus (<span>),
 * - ctx = { patient, ageAns, bilan }, mutated in place so live interpretations see the current state,
 * - recovered: emergency draft re-applied at load time (or null),
 * - update(patch), setField(sectionId, fieldId, value), flush(), attach(isConnected), cleanup(),
 * - onUpdate(fn) (called after each update), onCleanup(fn), persistRecovered(), previousBilan(), alive.
 */
export async function openBilanSession(bilanId) {
  let bilan, patient;
  try {
    bilan = await getBilan(bilanId);
    patient = bilan ? await getPatient(bilan.patientId) : null;
  } catch (e) {
    console.error(e);
  }
  if (!bilan) return null;
  patient = patient || { nom: '', prenom: '', dateNaissance: '' };
  bilan = { modules: [], data: {}, status: 'brouillon', type: 'initial', ...bilan };
  bilan.data = bilan.data || {};
  bilan.modules = Array.isArray(bilan.modules) ? bilan.modules : [];

  // QA-008: re-apply an emergency draft written on pagehide if it is newer than the stored bilan.
  const draftKey = 'bilan:' + bilan.id;
  const recovered = takeNewerDraft(draftKey, bilan.updatedAt);
  if (recovered && recovered.id === bilan.id) {
    bilan = { ...bilan, ...recovered, id: bilan.id, patientId: bilan.patientId, programme: bilan.programme,
      data: recovered.data || bilan.data, modules: Array.isArray(recovered.modules) ? recovered.modules : bilan.modules };
  }

  let allBilans = [];
  try { allBilans = (await getBilans(bilan.patientId)) || []; } catch (e) { console.warn('getBilans', e); }

  // Shared ctx, mutated in place so live interpretations see the current state.
  const ctx = { patient, ageAns: null, bilan };
  const syncCtx = () => { ctx.bilan = bilan; ctx.ageAns = ageFromBirthdate(patient.dateNaissance, bilan.date || undefined); };
  syncCtx();

  // ---------- autosave ----------
  let dirty = false, timer = null, chain = Promise.resolve(), alive = true, inFlight = 0;
  const saveStatus = h('span', { class: 'be-save', 'aria-live': 'polite' });
  const setSaveStatus = (state) => {
    saveStatus.dataset.state = state;
    saveStatus.textContent = { saved: 'Enregistré ✓', pending: 'Modifié…', saving: 'Enregistrement…', error: 'Erreur d’enregistrement' }[state];
  };
  setSaveStatus('saved');

  function persist() {
    dirty = false;
    const snapshot = bilan;
    setSaveStatus('saving');
    inFlight++;
    // The programme editor owns `programme`: keep the latest stored version.
    chain = chain.then(async () => {
      const stored = await getBilan(snapshot.id).catch(() => null);
      return saveBilan(stored && 'programme' in stored ? { ...snapshot, programme: stored.programme } : snapshot);
    }).then(saved => {
      inFlight--;
      if (saved) bilan = { ...bilan, createdAt: saved.createdAt, updatedAt: saved.updatedAt, id: saved.id };
      syncCtx();
      if (!dirty && !timer) { setSaveStatus('saved'); if (!inFlight) clearDraft(draftKey); }
    }).catch(err => {
      inFlight--;
      console.error('saveBilan', err);
      dirty = true;
      setSaveStatus('error');
    });
    return chain;
  }
  function scheduleSave() {
    dirty = true;
    setSaveStatus('pending');
    clearTimeout(timer);
    timer = setTimeout(() => { timer = null; persist(); }, SAVE_DELAY);
  }
  async function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (dirty) persist();
    await chain;
  }

  const updateListeners = new Set();
  function update(patch) {
    bilan = { ...bilan, ...patch };
    syncCtx();
    scheduleSave();
    for (const fn of updateListeners) { try { fn(patch); } catch (e) { console.error(e); } }
  }
  function setField(sectionId, fieldId, value) {
    const cur = bilan.data[sectionId] || {};
    update({ data: { ...bilan.data, [sectionId]: { ...cur, [fieldId]: value } } });
  }

  // Synchronous emergency copy: the async IndexedDB write may not finish before the page dies.
  const saveDraftNow = () => {
    if (dirty || timer || inFlight) { const { programme, ...rest } = bilan; writeDraft(draftKey, rest); }
  };
  let isConnected = () => true;
  const cleanupListeners = new Set();
  const onVisibility = () => {
    if (!isConnected()) return cleanup();
    if (document.visibilityState === 'hidden') { saveDraftNow(); flush(); }
  };
  const onPageHide = () => { if (isConnected()) { saveDraftNow(); flush(); } };
  let removeFlushHook = null;

  /** Starts listening to page lifecycle events. `connected()` tells whether the editor is still displayed. */
  function attach(connected) {
    if (connected) isConnected = connected;
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    removeFlushHook = addFlushHook(async () => { saveDraftNow(); await flush(); });
  }
  function cleanup() {
    if (!alive) return;
    alive = false;
    removeFlushHook?.();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
    for (const fn of cleanupListeners) { try { fn(); } catch (e) { console.error(e); } }
  }

  /** Saves the emergency draft that was re-applied at load time. */
  function persistRecovered() {
    if (!recovered) return false;
    dirty = true;
    persist();
    return true;
  }

  /** Most recent earlier bilan of the patient (null for an initial bilan). */
  function previousBilan() {
    if (bilan.type === 'initial') return null;
    const key = b => `${b.date || ''}|${b.createdAt || ''}`;
    const cur = key(bilan);
    const prev = allBilans.filter(b => b.id !== bilan.id && key(b) < cur);
    return prev.length ? prev[prev.length - 1] : null;
  }

  return {
    get bilan() { return bilan; },
    get alive() { return alive; },
    patient, ctx, allBilans, recovered, saveStatus,
    update, setField, flush, attach, cleanup, persistRecovered, previousBilan,
    onUpdate: fn => { updateListeners.add(fn); return () => updateListeners.delete(fn); },
    onCleanup: fn => { cleanupListeners.add(fn); return () => cleanupListeners.delete(fn); },
  };
}

/** Remembers which editor view was used last for a bilan (programme editor « Retour »). */
export function rememberView(bilanId, view) {
  try { sessionStorage.setItem('kinebilan-vue:' + bilanId, view); } catch { /* ignore */ }
}
export function lastView(bilanId) {
  try { return sessionStorage.getItem('kinebilan-vue:' + bilanId) || ''; } catch { return ''; }
}
