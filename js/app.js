// Entry point: hash router + service worker registration
import { h } from './utils.js';
import { renderPatients } from './ui/screens/patients.js';
import { renderPatient } from './ui/screens/patient.js';
import { renderSettings } from './ui/screens/settings.js';
import { chooseBilanPdf } from './ui/screens/pdf.js';
import { openProgrammePdf } from './ui/screens/programme-pdf-action.js';
import { toast, flushPendingSaves } from './ui/screens/common.js';
import { getBilan } from './db.js';

const root = document.getElementById('app');
let renderToken = 0;

function parseRoute() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const parts = hash.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts.length === 0) return { name: 'patients' };
  if (parts[0] === 'patient' && parts[1]) return { name: 'patient', id: parts[1] };
  if (parts[0] === 'bilan' && parts[1] && parts[2] === 'complet') return { name: 'bilan-complet', id: parts[1] };
  if (parts[0] === 'bilan' && parts[1]) return { name: 'bilan', id: parts[1] };
  if (parts[0] === 'programme' && parts[1]) return { name: 'programme', id: parts[1] };
  if (parts[0] === 'reglages') return { name: 'settings' };
  return { name: 'notfound' };
}

// #/bilan/:id -> guided editor (bilan-adaptive.js) ; #/bilan/:id/complet -> full editor (bilan-editor.js, V1).
async function renderBilan(container, bilanId, { full = false } = {}) {
  const bilan = await getBilan(bilanId);
  const exitTo = bilan ? `#/patient/${encodeURIComponent(bilan.patientId)}` : '#/';
  let mod;
  try {
    mod = await import(full ? './ui/bilan-editor.js' : './ui/bilan-adaptive.js');
  } catch (err) {
    console.error(err);
    container.replaceChildren(h('div', { class: 'screen' },
      h('div', { class: 'empty-state' },
        h('p', {}, "Impossible de charger l'éditeur de bilan."),
        h('a', { class: 'btn btn-primary', href: exitTo }, 'Retour'))));
    return;
  }
  const options = {
    bilanId,
    onExit: async () => {
      const b = await getBilan(bilanId);
      location.hash = b ? `#/patient/${encodeURIComponent(b.patientId)}` : '#/';
    },
    onPdf: id => chooseBilanPdf(id || bilanId),
  };
  if (full) {
    await mod.renderBilanEditor(container, { ...options, onGuidedView: id => { location.hash = `#/bilan/${encodeURIComponent(id || bilanId)}`; } });
  } else {
    await mod.renderBilanAdaptive(container, { ...options, onFullView: id => { location.hash = `#/bilan/${encodeURIComponent(id || bilanId)}/complet`; } });
  }
}

/** Editor the user came from (guided by default). */
async function bilanHash(bilanId) {
  let view = '';
  try { view = (await import('./ui/bilan-session.js')).lastView(bilanId); } catch { /* ignore */ }
  return `#/bilan/${encodeURIComponent(bilanId)}${view === 'complet' ? '/complet' : ''}`;
}

async function renderProgramme(container, bilanId) {
  let mod;
  try {
    mod = await import('./ui/programme-editor.js');
  } catch (err) {
    console.error(err);
    container.replaceChildren(h('div', { class: 'screen' },
      h('div', { class: 'empty-state' },
        h('p', {}, "Impossible de charger le programme d'exercices."),
        h('a', { class: 'btn btn-primary', href: await bilanHash(bilanId) }, 'Retour au bilan'))));
    return;
  }
  await mod.renderProgrammeEditor(container, {
    bilanId,
    onExit: async () => { location.hash = await bilanHash(bilanId); },
    onPdf: id => openProgrammePdf(id || bilanId),
  });
}

async function router() {
  const token = ++renderToken;
  // Close any sheet/dialog left open (e.g. browser back while a sheet is shown)
  document.querySelectorAll('.backdrop, .be-sheet-backdrop').forEach(el => el.remove());
  document.body.classList.remove('no-scroll');
  const route = parseRoute();
  const container = h('div', { class: 'view', dataset: { route: route.name } });
  try {
    switch (route.name) {
      case 'patients': await renderPatients(container); break;
      case 'patient': await renderPatient(container, route.id); break;
      case 'bilan': await renderBilan(container, route.id); break;
      case 'bilan-complet': await renderBilan(container, route.id, { full: true }); break;
      case 'programme': await renderProgramme(container, route.id); break;
      case 'settings': await renderSettings(container); break;
      default:
        container.append(h('div', { class: 'screen' }, h('div', { class: 'empty-state' },
          h('p', {}, 'Page introuvable.'), h('a', { class: 'btn btn-primary', href: '#/' }, 'Accueil'))));
    }
  } catch (err) {
    console.error(err);
    toast("Une erreur est survenue lors de l'affichage.", 'error');
  }
  if (token !== renderToken) return; // a newer navigation happened
  root.replaceChildren(container);
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', router);
router();

// Ask the browser to keep data (reduces eviction risk, notably on iOS)
if (navigator.storage?.persist) {
  navigator.storage.persisted?.().then(p => { if (!p) navigator.storage.persist().catch(() => {}); }).catch(() => {});
}

// ---------- service worker + update banner (OPT-2) ----------
// A new version installs in the background and waits; the user chooses when to reload, after the pending
// saves are flushed. One reload only, and only when the user asked for it (first install also fires controllerchange).
let updateRequested = false;

function showUpdateBanner(worker) {
  if (document.querySelector('.update-banner')) return;
  const btn = h('button', { type: 'button', class: 'btn btn-sm btn-primary' }, 'Recharger');
  const banner = h('div', { class: 'update-banner', role: 'status' },
    h('span', {}, 'Nouvelle version disponible'), btn);
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    btn.textContent = 'Mise à jour…';
    updateRequested = true;
    await flushPendingSaves();
    worker.postMessage('SKIP_WAITING');
    // The worker may already be active (another tab accepted): reload anyway after a short delay.
    setTimeout(() => { if (updateRequested) location.reload(); }, 4000);
  });
  document.body.appendChild(banner);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!updateRequested || reloading) return;
    reloading = true;
    location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      if (!reg) return;
      const watch = w => w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner(w);
      });
      if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner(reg.waiting);
      watch(reg.installing);
      reg.addEventListener('updatefound', () => watch(reg.installing));
      // Installed app resumed from the background (iOS): no navigation, so look for an update explicitly.
      let lastCheck = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || Date.now() - lastCheck < 30 * 60000) return;
        lastCheck = Date.now();
        reg.update().catch(() => {});
      });
    }).catch(err => console.warn('Service worker non enregistré', err));
  });
}
