// PDF generation (pdfmake 0.2, global window.pdfMake loaded on demand by loader.js) + sharing helpers.
import { buildDocDefinition, fitSynthesisLevel, stripGraphics } from './build.js';
import { renderPdf, sanitizeSettingsImages } from './images.js';
import { loadPdfMake } from './loader.js';

export { buildDocDefinition };

async function loadDeps() {
  const schema = await import('../schema/index.js');
  const deps = { getSectionsForBilan: schema.getSectionsForBilan, SCALES: schema.SCALES || {}, nextBdkDue: schema.nextBdkDue, MODULES: schema.MODULES || [] };
  try { deps.extractIndicators = (await import('../schema/indicators.js')).extractIndicators; } catch (e) { console.warn('indicators indisponibles', e); }
  try { deps.bodyChartToSVG = (await import('../ui/bodychart.js')).bodyChartToSVG; } catch (e) { console.warn('bodychart indisponible', e); }
  return deps;
}

const toBlob = (doc) => renderPdf(doc, 'getBlob');

/** Page count of a document definition (renders it once; the footer receives pageCount). */
async function countPages(doc) {
  let pages = 0;
  const probe = { ...doc, footer: (c, n) => { pages = n; return doc.footer(c, n); } };
  await renderPdf(probe, 'getBuffer', 10000);
  return pages;
}

/**
 * -> Promise<Blob> (application/pdf)
 * mode : 'complet' (défaut) = fiche de synthèse (page 1) + bilan détaillé ;
 *        'synthese' = fiche de synthèse seule, une page A4 (envoi au médecin, NGAP).
 * La fiche de synthèse est ajustée pour tenir sur une page (textes longs tronqués, « voir bilan détaillé »).
 */
export async function generateBilanPdf({ bilan, patient, previousBilans = [], settings = {}, mode = 'complet' }) {
  await loadPdfMake();
  const deps = await loadDeps();
  // Undecodable logo / signature (corrupt PNG, JPEG…) are dropped before pdfmake sees them.
  settings = await sanitizeSettingsImages(settings);
  const args = { bilan, patient, previousBilans, settings, mode: mode === 'synthese' ? 'synthese' : 'complet' };
  let level = 0;
  try { level = await fitSynthesisLevel(args, deps, countPages); } catch (e) { console.warn('Ajustement de la synthèse impossible', e); }
  const doc = buildDocDefinition({ ...args, level }, deps);
  try {
    return await toBlob(doc);
  } catch (e) {
    // An invalid image / SVG must not block the document: retry without graphics.
    console.warn('Génération PDF : nouvel essai sans images', e);
    const plain = { ...doc, content: stripGraphics(doc.content) };
    return toBlob(plain);
  }
}

function strip(s) {
  return String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

/** ex. 'Bilan_initial_DUPONT_Jean_2026-11-19.pdf' */
export function pdfFilename(bilan, patient, mode = 'complet') {
  const parts = [mode === 'synthese' ? 'Synthese_bilan' : 'Bilan', strip(bilan && bilan.type) || 'kine',
    strip(patient && patient.nom).toUpperCase(), strip(patient && patient.prenom),
    (bilan && /^\d{4}-\d{2}-\d{2}$/.test(bilan.date || '')) ? bilan.date : ''];
  return parts.filter(Boolean).join('_') + '.pdf';
}

const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.navigator.standalone === true ||
  (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);

/** Share sheet when available, otherwise download (or open in a new tab on iOS standalone). */
export async function sharePdf(blob, filename) {
  const name = filename || 'bilan.pdf';
  let file = null;
  try { file = new File([blob], name, { type: 'application/pdf' }); } catch { file = null; }
  if (file && navigator.canShare && navigator.share) {
    let can = false;
    try { can = navigator.canShare({ files: [file] }); } catch { can = false; }
    if (can) {
      try {
        await navigator.share({ files: [file], title: name.replace(/\.pdf$/, '') });
        return 'shared';
      } catch (e) {
        if (e && e.name === 'AbortError') return 'cancelled';
        // otherwise fall through to download
      }
    }
  }
  const url = URL.createObjectURL(blob);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  if (isIOS() && isStandalone()) {
    const w = window.open(url, '_blank');
    if (!w) window.location.href = url;
    return 'opened';
  }
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => a.remove(), 0);
  return 'downloaded';
}
