// « Fiche papier » (bilan à remplir à la main, 1 page A4) : vierge depuis la liste des patients,
// pré-remplie depuis la fiche patient. Même mécanisme de partage / téléchargement que les autres PDF.
import { getSettings } from '../../db.js';
import { toast } from './common.js';

let busy = false;

/** patient null -> fiche vierge ; sinon fiche pré-remplie (en-tête du cabinet + identité). */
export async function openPaperSheet(patient = null) {
  if (busy) return;
  busy = true;
  let t = null;
  try {
    t = toast('Génération de la fiche papier…', 'info', { duration: 0 });
    const settings = await getSettings();
    const [{ generatePaperSheetPdf, paperSheetFilename }, { sharePdf }] = await Promise.all([
      import('../../pdf/fiche-papier-pdf.js'), import('../../pdf/generate.js'),
    ]);
    const blob = await generatePaperSheetPdf({ settings, patient });
    t.close(); t = null;
    await sharePdf(blob, paperSheetFilename(patient));
  } catch (err) {
    t?.close();
    if (err?.name === 'AbortError') return; // partage annulé
    console.error(err);
    toast('Erreur lors de la génération de la fiche papier : ' + (err?.message || err), 'error', { duration: 5000 });
  } finally {
    // verrou conservé brièvement : un double appui ne produit pas un second PDF
    setTimeout(() => { busy = false; }, 1500);
  }
}
