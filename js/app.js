// Entry point: hash router + service worker registration
import { h } from './utils.js';
import { renderPatients } from './ui/screens/patients.js';
import { renderPatient } from './ui/screens/patient.js';
import { renderSettings } from './ui/screens/settings.js';
import { chooseBilanPdf } from './ui/screens/pdf.js';
import { openProgrammePdf } from './ui/screens/programme-pdf-action.js';
import { toast } from './ui/screens/common.js';
import { getBilan } from './db.js';

const root = document.getElementById('app');
let renderToken = 0;

function parseRoute() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const parts = hash.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts.length === 0) return { name: 'patients' };
  if (parts[0] === 'patient' && parts[1]) return { name: 'patient', id: parts[1] };
  if (parts[0] === 'bilan' && parts[1]) return { name: 'bilan', id: parts[1] };
  if (parts[0] === 'programme' && parts[1]) return { name: 'programme', id: parts[1] };
  if (parts[0] === 'reglages') return { name: 'settings' };
  return { name: 'notfound' };
}

async function renderBilan(container, bilanId) {
  const bilan = await getBilan(bilanId);
  const exitTo = bilan ? `#/patient/${encodeURIComponent(bilan.patientId)}` : '#/';
  let mod;
  try {
    mod = await import('./ui/bilan-editor.js');
  } catch (err) {
    console.error(err);
    container.replaceChildren(h('div', { class: 'screen' },
      h('div', { class: 'empty-state' },
        h('p', {}, "Impossible de charger l'éditeur de bilan."),
        h('a', { class: 'btn btn-primary', href: exitTo }, 'Retour'))));
    return;
  }
  await mod.renderBilanEditor(container, {
    bilanId,
    onExit: async () => {
      const b = await getBilan(bilanId);
      location.hash = b ? `#/patient/${encodeURIComponent(b.patientId)}` : '#/';
    },
    onPdf: id => chooseBilanPdf(id || bilanId),
  });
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
        h('a', { class: 'btn btn-primary', href: `#/bilan/${encodeURIComponent(bilanId)}` }, 'Retour au bilan'))));
    return;
  }
  await mod.renderProgrammeEditor(container, {
    bilanId,
    onExit: () => { location.hash = `#/bilan/${encodeURIComponent(bilanId)}`; },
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

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      reg?.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            toast("Mise à jour disponible : relancez l'application.", 'info', { duration: 6000 });
          }
        });
      });
    }).catch(err => console.warn('Service worker non enregistré', err));
  });
}
