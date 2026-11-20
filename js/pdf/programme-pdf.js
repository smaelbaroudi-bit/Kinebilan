// Patient exercise programme PDF (pdfmake 0.2, global window.pdfMake).
import { stripGraphics } from './build.js';
import { buildProgrammeDoc, programmeFilename, formatDosage } from './programme-build.js';

export { buildProgrammeDoc, programmeFilename, formatDosage };

/** Exercise library is optional: a missing / broken module must not block the PDF. */
async function loadDeps() {
  try {
    const lib = await import('../exercises/library.js');
    return {
      getExercise: typeof lib.getExercise === 'function' ? lib.getExercise : () => null,
      categories: lib.EXERCISE_CATEGORIES || undefined,
      levels: lib.EXERCISE_LEVELS || undefined,
    };
  } catch (e) {
    console.warn('Bibliothèque d’exercices indisponible', e);
    return { getExercise: () => null };
  }
}

/** pdfmake never calls back on some rendering errors (e.g. a corrupt image): give up after a delay. */
function toBlob(doc, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Délai de génération du PDF dépassé')), timeoutMs);
    try {
      window.pdfMake.createPdf(doc).getBlob(blob => { clearTimeout(timer); resolve(blob); });
    } catch (e) { clearTimeout(timer); reject(e); }
  });
}

/** -> Promise<Blob> (application/pdf) */
export async function generateProgrammePdf({ bilan, patient, settings = {} }) {
  if (!window.pdfMake || !window.pdfMake.createPdf) throw new Error('pdfmake non chargé');
  const deps = await loadDeps();
  const doc = buildProgrammeDoc({ bilan, patient, settings }, deps);
  try {
    return await toBlob(doc);
  } catch (e) {
    // An invalid logo / signature must not block the document: retry without images.
    console.warn('Programme PDF : nouvel essai sans images', e);
    return toBlob({ ...doc, content: stripGraphics(doc.content) });
  }
}
