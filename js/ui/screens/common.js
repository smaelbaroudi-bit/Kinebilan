// Shared UI helpers: toast, confirmDialog, openSheet
import { h } from '../../utils.js';

let toastHost = null;

/** toast(msg, type = 'info' | 'success' | 'error' | 'warning', { duration }) -> { close } */
export function toast(msg, type = 'info', { duration = 3200 } = {}) {
  if (!toastHost || !toastHost.isConnected) {
    toastHost = h('div', { class: 'toast-host', 'aria-live': 'polite', role: 'status' });
    document.body.appendChild(toastHost);
  }
  const el = h('div', { class: `toast toast-${type}` }, msg);
  toastHost.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const close = () => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 250);
  };
  if (duration > 0) setTimeout(close, duration);
  el.addEventListener('click', close);
  return { close };
}

/**
 * confirmDialog(msg, { title, okLabel, cancelLabel, danger }) -> Promise<boolean>
 */
export function confirmDialog(msg, { title = 'Confirmation', okLabel = 'Confirmer', cancelLabel = 'Annuler', danger = false } = {}) {
  return new Promise(resolve => {
    let done = false;
    const finish = v => {
      if (done) return;
      done = true;
      backdrop.classList.remove('open');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => backdrop.remove(), 200);
      resolve(v);
    };
    const onKey = e => { if (e.key === 'Escape') finish(false); };
    const okBtn = h('button', { type: 'button', class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, onclick: () => finish(true) }, okLabel);
    const dialog = h('div', { class: 'modal', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title },
      h('h2', { class: 'modal-title' }, title),
      h('p', { class: 'modal-text' }, msg),
      h('div', { class: 'modal-actions' },
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => finish(false) }, cancelLabel),
        okBtn));
    const backdrop = h('div', { class: 'backdrop backdrop-center', onclick: e => { if (e.target === backdrop) finish(false); } }, dialog);
    document.body.appendChild(backdrop);
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => { backdrop.classList.add('open'); okBtn.focus(); });
  });
}

/**
 * openSheet(title, contentEl, { onClose }) -> { close, el, body }
 * Bottom sheet (mobile) / centered panel (wide screens).
 */
export function openSheet(title, contentEl, { onClose } = {}) {
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    backdrop.classList.remove('open');
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('no-scroll');
    setTimeout(() => backdrop.remove(), 250);
    onClose?.();
  };
  const onKey = e => { if (e.key === 'Escape') close(); };
  const body = h('div', { class: 'sheet-body' }, contentEl);
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-handle', 'aria-hidden': 'true' }),
    h('div', { class: 'sheet-header' },
      h('h2', { class: 'sheet-title' }, title),
      h('button', { type: 'button', class: 'btn btn-ghost btn-icon', 'aria-label': 'Fermer', onclick: close }, '✕')),
    body);
  const backdrop = h('div', { class: 'backdrop', onclick: e => { if (e.target === backdrop) close(); } }, sheet);
  document.body.appendChild(backdrop);
  document.body.classList.add('no-scroll');
  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => backdrop.classList.add('open'));
  return { close, el: sheet, body };
}

/** Labeled form field helper: field(label, inputEl, hint?) */
export function field(label, input, hint) {
  const id = input.id || ('f_' + Math.random().toString(36).slice(2, 9));
  input.id = id;
  return h('div', { class: 'form-row' },
    h('label', { class: 'form-label', for: id }, label),
    input,
    hint ? h('div', { class: 'form-hint' }, hint) : null);
}

/** Topbar: topbar({ title, back?: fn|href, actions?: Node[] }) */
export function topbar({ title, subtitle, back, actions = [] }) {
  const backBtn = back
    ? h('button', { type: 'button', class: 'btn btn-ghost btn-icon topbar-back', 'aria-label': 'Retour',
        onclick: () => (typeof back === 'function' ? back() : (location.hash = back)) }, '‹')
    : null;
  return h('header', { class: 'topbar' },
    backBtn,
    h('div', { class: 'topbar-titles' },
      h('h1', { class: 'topbar-title' }, title),
      subtitle ? h('div', { class: 'topbar-subtitle' }, subtitle) : null),
    h('div', { class: 'topbar-actions' }, actions));
}

/** Read a File as dataURL */
export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

// Emergency draft (QA-008): IndexedDB writes started on pagehide may never complete, so the latest
// unsaved state is also written synchronously to localStorage, re-applied on next load if it is more
// recent than the stored record, then erased. Every access is guarded (private mode, quota, disabled storage).
const PREFIX = 'kinebilan-secours:';

/** Synchronous write of { savedAt, data }. */
export function writeDraft(key, data) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ savedAt: new Date().toISOString(), data }));
    return true;
  } catch (err) {
    console.warn('Brouillon de secours non écrit', err);
    return false;
  }
}

/** -> { savedAt, data } | null */
export function readDraft(key) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const d = JSON.parse(raw);
    return d && typeof d.savedAt === 'string' && d.data && typeof d.data === 'object' ? d : null;
  } catch {
    return null;
  }
}

export function clearDraft(key) {
  try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
}

/** Returns the draft data if it is newer than `storedUpdatedAt` (ISO), otherwise erases it and returns null. */
export function takeNewerDraft(key, storedUpdatedAt) {
  const d = readDraft(key);
  if (!d) return null;
  if (!storedUpdatedAt || d.savedAt > storedUpdatedAt) return d.data;
  clearDraft(key);
  return null;
}

// ---------- pending saves before a programmatic reload (service worker update, OPT-2) ----------
const flushHooks = new Set();

/** Registers `fn` (sync or async: write the emergency draft, then finish the pending save). Returns the unregister function. */
export function addFlushHook(fn) {
  flushHooks.add(fn);
  return () => flushHooks.delete(fn);
}

/** Runs every registered hook; resolves when all are done or after `timeoutMs` (drafts are written synchronously first). */
export async function flushPendingSaves(timeoutMs = 3000) {
  const runs = [...flushHooks].map(fn => { try { return Promise.resolve(fn()).catch(err => console.warn(err)); } catch (err) { console.warn(err); return null; } });
  await Promise.race([Promise.all(runs), new Promise(r => setTimeout(r, timeoutMs))]);
}
