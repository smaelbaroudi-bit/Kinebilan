// Fiche papier de bilan (pdfmake 0.2, global window.pdfMake chargé à la demande).
import { stripGraphics } from './build.js';
import { renderPdf, sanitizeSettingsImages } from './images.js';
import { loadPdfMake } from './loader.js';
import { buildPaperSheetDoc, paperSheetFilename } from './fiche-papier.js';

export { buildPaperSheetDoc, paperSheetFilename };

/** Rendu -> { blob, pages } ; la fonction `footer` reçoit le nombre de pages. */
async function render(doc) {
  let pages = 0;
  const footer = doc.footer;
  const blob = await renderPdf({ ...doc, footer: (c, n) => { pages = n; return footer ? footer(c, n) : null; } }, 'getBlob');
  return { blob, pages };
}

/**
 * -> Promise<Blob> (application/pdf), une page A4.
 * patient null : fiche vierge ; sinon fiche pré-remplie (identité). L'en-tête du cabinet vient des réglages.
 */
export async function generatePaperSheetPdf({ settings = {}, patient = null, date = null } = {}) {
  await loadPdfMake();
  // Logo illisible (PNG / JPEG corrompu) : retiré avant pdfmake, qui ne rappellerait jamais.
  settings = await sanitizeSettingsImages(settings);
  let doc = buildPaperSheetDoc({ settings, patient, date });
  try {
    const first = await render(doc);
    if (first.pages <= 1) return first.blob;
    // Filet de sécurité (jamais constaté : toutes les valeurs sont tronquées) : version plus serrée.
    console.warn(`Fiche papier : ${first.pages} pages, version compacte`);
    doc = buildPaperSheetDoc({ settings, patient, date, density: 1 });
    return (await render(doc)).blob;
  } catch (e) {
    console.warn('Fiche papier : nouvel essai sans images', e);
    return (await render({ ...doc, content: stripGraphics(doc.content) })).blob;
  }
}
