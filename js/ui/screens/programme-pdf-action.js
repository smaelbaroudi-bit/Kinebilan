// PDF patient du programme d'exercices (onPdf du programme) — même logique que pdf.js
import { getBilan, getPatient, getSettings } from '../../db.js';
import { toast } from './common.js';

let busy = false;

export async function openProgrammePdf(bilanId) {
  if (busy) return;
  busy = true;
  let t = null;
  try {
    const bilan = await getBilan(bilanId);
    if (!bilan) throw new Error('Bilan introuvable');
    if (!bilan.programme?.items?.length) {
      toast("Le programme d'exercices est vide.", 'warning');
      return;
    }
    t = toast('Génération du PDF patient…', 'info', { duration: 0 });
    const [patient, settings] = await Promise.all([getPatient(bilan.patientId), getSettings()]);
    if (!patient) throw new Error('Patient introuvable');
    const [{ generateProgrammePdf, programmeFilename }, { sharePdf }] = await Promise.all([
      import('../../pdf/programme-pdf.js'), import('../../pdf/generate.js'),
    ]);
    const blob = await generateProgrammePdf({ bilan, patient, settings });
    t.close(); t = null;
    await sharePdf(blob, programmeFilename(bilan, patient));
  } catch (err) {
    t?.close();
    if (err?.name === 'AbortError') return; // share cancelled
    console.error(err);
    toast('Erreur lors de la génération du PDF : ' + (err?.message || err), 'error', { duration: 5000 });
  } finally {
    // keep the lock briefly: a double tap must not produce a second PDF
    setTimeout(() => { busy = false; }, 1500);
  }
}
