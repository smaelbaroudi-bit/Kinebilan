// PDF generation action (onPdf)
import { getBilan, getPatient, getBilans, getSettings } from '../../db.js';
import { toast } from './common.js';

let busy = false;

/** Bilans antérieurs : date < bilan.date, ou même date et créés avant */
export function previousBilansOf(bilan, all) {
  return all.filter(b => b.id !== bilan.id && (
    (b.date || '') < (bilan.date || '') ||
    ((b.date || '') === (bilan.date || '') && (b.createdAt || '') < (bilan.createdAt || ''))));
}

export async function openBilanPdf(bilanId) {
  if (busy) return;
  busy = true;
  const t = toast('Génération du PDF…', 'info', { duration: 0 });
  try {
    const bilan = await getBilan(bilanId);
    if (!bilan) throw new Error('Bilan introuvable');
    const [patient, all, settings] = await Promise.all([
      getPatient(bilan.patientId), getBilans(bilan.patientId), getSettings(),
    ]);
    if (!patient) throw new Error('Patient introuvable');
    const { generateBilanPdf, sharePdf, pdfFilename } = await import('../../pdf/generate.js');
    const blob = await generateBilanPdf({ bilan, patient, previousBilans: previousBilansOf(bilan, all), settings });
    t.close();
    await sharePdf(blob, pdfFilename(bilan, patient));
  } catch (err) {
    t.close();
    if (err?.name === 'AbortError') return; // share cancelled
    console.error(err);
    toast('Erreur lors de la génération du PDF : ' + (err?.message || err), 'error', { duration: 5000 });
  } finally {
    busy = false;
  }
}
