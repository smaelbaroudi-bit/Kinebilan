// PDF generation action (onPdf)
import { getBilan, getPatient, getBilans, getSettings } from '../../db.js';
import { toast, openSheet } from './common.js';
import { h } from '../../utils.js';

let busy = false;
let choiceSheet = null; // open choice sheet (only one at a time)
// Double taps: the choice sheet is opened only once, and calls are ignored while a PDF is generated.

/** Bilans antérieurs : date < bilan.date, ou même date et créés avant */
export function previousBilansOf(bilan, all) {
  return all.filter(b => b.id !== bilan.id && (
    (b.date || '') < (bilan.date || '') ||
    ((b.date || '') === (bilan.date || '') && (b.createdAt || '') < (bilan.createdAt || ''))));
}

export async function openBilanPdf(bilanId, mode = 'complet') {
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
    const blob = await generateBilanPdf({ bilan, patient, previousBilans: previousBilansOf(bilan, all), settings, mode });
    t.close();
    await sharePdf(blob, pdfFilename(bilan, patient, mode));
  } catch (err) {
    t.close();
    if (err?.name === 'AbortError') return; // share cancelled
    console.error(err);
    toast('Erreur lors de la génération du PDF : ' + (err?.message || err), 'error', { duration: 5000 });
  } finally {
    busy = false;
  }
}

/** Small choice sheet: full report or one-page synthesis, then generates the PDF. */
export function chooseBilanPdf(bilanId) {
  if (choiceSheet?.el.isConnected) return choiceSheet;
  const choice = (mode, title, sub, primary) => h('button', { type: 'button',
    class: `btn btn-block pdf-choice${primary ? ' btn-primary' : ''}`, dataset: { mode },
    onclick: () => { sheet.close(); openBilanPdf(bilanId, mode); } },
    h('span', { class: 'pdf-choice-title' }, title), h('span', { class: 'pdf-choice-sub' }, sub));
  const content = h('div', { class: 'action-list' },
    choice('complet', 'Bilan complet', 'Fiche de synthèse + bilan détaillé', true),
    choice('synthese', 'Synthèse seule (1 page)', 'Pour le prescripteur ou le médecin traitant', false));
  const sheet = openSheet('Générer le PDF', content, { onClose: () => { choiceSheet = null; } });
  choiceSheet = sheet;
  return sheet;
}
