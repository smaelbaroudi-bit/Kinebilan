// Variante réaliste : textes longs AVEC espaces, sans mot > 40 caractères ; puis mot long isolé (e-mail / URL)
const L = require('./lib');
const { check, capturePdf, fieldIn } = L;
const { execSync } = require('child_process');
const path = require('path');
(async () => {
  const { browser, page } = await L.launch();
  await L.goto(page, '#/');
  const db = (fn, ...a) => page.evaluate(async ([fn, a]) => (await import('./js/db.js'))[fn](...a), [fn, a]);
  const para = 'Douleur mécanique de l’épaule droite majorée à l’élévation, retentissement sur le sommeil. ';
  for (const [name, motifReps, medecin] of [['realiste', 30, 'Dr Marie-Claire Dupont-Lefèbvre, chirurgienne orthopédiste, Clinique du Parc'], ['tres-long-motif', 90, 'Dr Dupont'], ['mot-long', 2, 'Dr ' + 'x'.repeat(70)]]) {
    const p = await db('savePatient', { nom: 'Le Bihan de Kerguelen de La Villemarqué', prenom: 'Anne-Sophie Marie Joséphine', dateNaissance: '1980-01-01', profession: 'Professeure des écoles en réseau d’éducation prioritaire', medecinPrescripteur: medecin });
    const b = await db('saveBilan', { patientId: p.id, type: 'initial', date: '2026-11-19', modules: [], data: { prescription: { motif: para.repeat(motifReps), diagnostic_medical: 'Tendinopathie' } } });
    await page.goto(L.BASE + '#/bilan/' + b.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
    const pdf = await capturePdf(page, () => page.click('.be-footer-pdf'), 'E3b-' + name);
    const txt = execSync(`pdftotext "${pdf.path}" -`).toString().replace(/\s+/g, ' ');
    const n = (txt.match(/retentissement sur le sommeil\./g) || []).length;
    check('E3b.' + name, `Motif ${para.length * motifReps} car. / médecin ${medecin.length} car. : texte complet dans le PDF`, n >= motifReps, `${n}/${motifReps} phrases présentes`);
    execSync(`pdftoppm -r 60 -png -f 1 -l 1 "${pdf.path}" "${path.join(L.OUT, 'png-E3b-' + name)}"`);
  }
  L.saveResults('t4b-texte-long');
  await browser.close();
})();
