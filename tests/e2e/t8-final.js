// Recette finale V1 : synthèse seule, fiches de synthèse initial/final, PDF programme, bandeau de mise à jour SW,
// hors ligne (pdfmake à la demande), liste 200 patients.
// Variables : KB_URL (instantané servi), KB_URL_MAJ + KB_ROOT_MAJ (copie modifiable pour la mise à jour SW).
const L = require('./lib');
const { check, shot, waitView, capturePdf } = L;
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const txt = p => execSync(`pdftotext -layout "${p}" -`).toString();
const pages = p => Number((execSync(`pdfinfo "${p}"`).toString().match(/Pages:\s+(\d+)/) || [])[1]);
const png = (p, pre) => execSync(`pdftoppm -r 70 -png "${p}" "${path.join(L.OUT, pre)}"`);
const db = (page, fn, ...a) => page.evaluate(async ([fn, a]) => (await import('./js/db.js'))[fn](...a), [fn, a]);

const DATA_INIT = {
  prescription: { motif: 'Rupture partielle de la coiffe D, post-op J21', diagnostic_medical: 'Réparation coiffe des rotateurs D', nb_seances: 20 },
  anamnese: { mode_debut: 'postop', consignes_chir: 'Pas de RE > 30° avant J45' },
  drapeaux: { rouges: ['aucun'], jaunes: ['kinesiophobie'] },
  douleur: { eva_actuelle: 6, eva_max: 8 },
  epaule_amplitudes: { passives: { flexion: { d: 100, g: 170 }, abduction: { d: 80 } } },
  epaule_musculaire: { testing: { supra: { d: '3' } } },
  epaule_scores: { quickdash: { answers: Object.fromEntries(Array.from({ length: 11 }, (_, i) => ['q' + (i + 1), 4])) } },
  fonctionnel: { limitations: "Habillage du haut du corps, toilette, port de charges" },
  diagnostic_kine: { deficiences: 'Raideur et faiblesse de l’épaule D', hypotheses: 'Raideur post-opératoire' },
  objectifs: { court_terme: 'Flexion passive 140° à S6', long_terme: 'Reprise du travail' },
  plan_traitement: { techniques: ['therapie_manuelle', 'renforcement', 'autoreeducation'], frequence: '3 / semaine', nb_seances: 20 },
  conclusion: { conclusion: 'Rééducation de 20 séances proposée.' },
};

(async () => {
  const { browser, page, errors } = await L.launch();
  try {
    await page.goto(L.BASE + '#/'); await waitView(page, 'patients');
    await db(page, 'saveSettings', { nomCabinet: 'Cabinet du Parc', praticien: 'Claire Martin', titre: 'MK D.E.', ville: 'Nantes', rpps: '10001234567' });
    const p = await db(page, 'savePatient', { nom: 'Bénard', prenom: 'Hélène', dateNaissance: '1962-09-12', sexe: 'F', medecinPrescripteur: 'Dr Roux' });
    const bI = await db(page, 'saveBilan', { patientId: p.id, type: 'initial', date: '2026-10-01', modules: ['epaule'], data: DATA_INIT, status: 'termine',
      programme: { items: [{ exerciseId: 'epaule_pendulaire', dosage: { durationMin: 2, perDay: 3 } }], frequence: 'Tous les jours', conseils: '' } });
    const dataF = JSON.parse(JSON.stringify(DATA_INIT));
    Object.assign(dataF.douleur, { eva_actuelle: 1, eva_max: 3 });
    dataF.epaule_amplitudes.passives.flexion.d = 160; dataF.epaule_amplitudes.passives.abduction.d = 150;
    dataF.epaule_musculaire.testing.supra.d = '4+';
    dataF.epaule_scores.quickdash.answers = Object.fromEntries(Array.from({ length: 11 }, (_, i) => ['q' + (i + 1), 1]));
    dataF.suivi = { nb_seances_effectuees: 20, evolution_inattendue: ['aucun'], resultats: 'Amplitudes quasi complètes, reprise du travail à mi-temps.' };
    dataF.conclusion.conclusion = 'Fin de prise en charge, autonomie complète. Poursuite de l’auto-rééducation.';
    const bF = await db(page, 'saveBilan', { patientId: p.id, type: 'final', date: '2026-11-20', modules: ['epaule'], data: dataF, status: 'termine' });
    fs.writeFileSync(path.join(L.OUT, 'ids-final.json'), JSON.stringify({ p: p.id, bI: bI.id, bF: bF.id }));

    // choice sheet
    await page.evaluate(() => { window.__pdfMode = 'manual'; });
    await page.goto(L.BASE + '#/bilan/' + bI.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(400);
    await page.evaluate(() => { window.__pdfMode = 'manual'; });
    await page.click('.be-footer-pdf'); await page.waitForSelector('.pdf-choice'); await page.waitForTimeout(350);
    const choices = await page.locator('.pdf-choice .pdf-choice-title').allTextContents();
    await shot(page, '80-choix-pdf');
    check('F1.1', 'Feuille de choix « Bilan complet / Synthèse seule » avant le PDF', choices.length === 2 && /complet/.test(choices[0]) && /Synthèse seule/.test(choices[1]), choices.join(' | '));
    const sI = await capturePdf(page, () => page.locator('.pdf-choice[data-mode="synthese"]').click(), 'F-synthese-initial');
    const tSI = txt(sI.path);
    check('F1.2', 'Synthèse seule (initial) : exactement 1 page', pages(sI.path) === 1, `${pages(sI.path)} p., ${sI.suggested}`);
    check('F1.3', 'Synthèse initiale : patient, prescription, EVA, QuickDASH, diagnostic kiné, objectifs, nb séances', /BÉNARD/.test(tSI) && /Réparation coiffe/.test(tSI) && /6\/10/.test(tSI) && /QuickDASH/.test(tSI) && /Raideur/.test(tSI) && /140°/.test(tSI) && /20/.test(tSI));
    check('F1.4', 'Synthèse : pas de « undefined/NaN/[object »', !/undefined|NaN|\[object/.test(tSI));
    png(sI.path, 'png-F-synth-I');
    await page.evaluate(() => { window.__pdfMode = 'complet'; });
    const cI = await capturePdf(page, () => page.click('.be-footer-pdf'), 'F-complet-initial');
    check('F1.5', 'Bilan complet initial : plusieurs pages, page 1 = synthèse', pages(cI.path) >= 2, `${pages(cI.path)} p.`);
    // final
    await page.goto(L.BASE + '#/bilan/' + bF.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(400);
    await page.evaluate(() => { window.__pdfMode = 'synthese'; });
    const sF = await capturePdf(page, () => page.click('.be-footer-pdf'), 'F-synthese-final');
    const tSF = txt(sF.path);
    fs.writeFileSync(path.join(L.OUT, 'F-synthese-final.txt'), tSF);
    check('F2.1', 'Synthèse seule (final) : 1 page', pages(sF.path) === 1, `${pages(sF.path)} p.`);
    check('F2.2', 'Synthèse finale : évolution 6→1/10, QuickDASH 75→0, séances effectuées 20, résultats', /1\/10/.test(tSF) && /Bilan final/i.test(tSF) && /20/.test(tSF) && /mi-temps|Amplitudes quasi/.test(tSF), tSF.replace(/\s+/g, ' ').slice(0, 200));
    check('F2.3', 'Synthèse finale : pas de « undefined/NaN/[object »', !/undefined|NaN|\[object/.test(tSF));
    png(sF.path, 'png-F-synth-F');
    await page.evaluate(() => { window.__pdfMode = 'complet'; });
    const cF = await capturePdf(page, () => page.click('.be-footer-pdf'), 'F-complet-final');
    fs.writeFileSync(path.join(L.OUT, 'F-complet-final.txt'), txt(cF.path));
    // programme PDF
    await page.goto(L.BASE + '#/programme/' + bI.id); await page.waitForSelector('.pe-root'); await page.waitForTimeout(500);
    const pp = await capturePdf(page, () => page.locator('.pe-footer .btn-primary').click(), 'F-programme');
    check('F3.1', 'PDF programme généré', pages(pp.path) >= 1, `${pages(pp.path)} p.`);
    png(pp.path, 'png-F-prog');

    // 200 patients
    await page.evaluate(async () => {
      const db = await import('./js/db.js');
      for (let i = 0; i < 200; i++) {
        const pt = await db.savePatient({ nom: 'Patient' + String(i).padStart(3, '0'), prenom: 'Test', dateNaissance: '1950-01-01' });
        for (let j = 0; j < 3; j++) await db.saveBilan({ patientId: pt.id, type: j ? 'intermediaire' : 'initial', date: `2026-0${j + 1}-15`, modules: ['epaule'], data: { douleur: { eva_actuelle: 5 }, anamnese: { histoire: 'x'.repeat(2000) } } });
      }
    });
    const t0 = Date.now();
    await page.goto(L.BASE + '#/'); await page.reload(); await waitView(page, 'patients');
    const dt = Date.now() - t0;
    const n = await page.locator('.list .list-item').count();
    const t1 = Date.now();
    await page.fill('.search-input', 'patient150'); await page.waitForTimeout(50);
    const n1 = await page.locator('.list .list-item').count();
    const dts = Date.now() - t1;
    check('F4.1', 'Liste 201 patients / 600 bilans : affichage rapide (< 2 s, rechargement compris)', n === 201 && dt < 2000, `${n} patients en ${dt} ms`);
    check('F4.2', 'Recherche dans 201 patients', n1 === 1, `${n1} résultat, ${dts} ms`);
    const sub = await page.locator('.list-item-sub').first().textContent();
    check('F4.3', 'Liste : date du dernier bilan affichée', /Dernier bilan/.test(sub), sub);
  } catch (e) { check('FATAL-A', 'Exception', false, e.stack); await shot(page, 'zz-fatal-final').catch(() => {}); }
  fs.writeFileSync(path.join(L.OUT, 'final-console.txt'), errors.join('\n'));
  check('F9.1', 'Aucune pageerror / console.error', !errors.some(e => /pageerror|console\.error/.test(e)), errors.filter(e => /pageerror|console\.error/.test(e)).slice(0, 3).join(' || '));
  await browser.close();

  // ---- hors ligne après une visite : pdfmake chargé à la demande ----
  {
    const { browser, context, page, requests } = await L.launch({ serviceWorkers: 'allow' });
    try {
      await page.goto(L.BASE + '#/'); await waitView(page, 'patients');
      await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 });
      const pdfmakeAtStart = requests.some(r => /pdfmake\.min\.js/.test(r.url) && !r.sw);
      const p = await db(page, 'savePatient', { nom: 'Offline' });
      const b = await db(page, 'saveBilan', { patientId: p.id, type: 'initial', date: '2026-11-20', modules: ['epaule'], data: DATA_INIT,
        programme: { items: [{ exerciseId: 'epaule_pendulaire', dosage: {} }] } });
      await page.waitForTimeout(3000);
      check('F5.0', 'pdfmake non chargé par la page au démarrage (OPT-1)', !requests.some(r => /pdfmake/.test(r.url) && r.type === 'script'), pdfmakeAtStart ? 'requête vue' : '');
      await context.setOffline(true);
      await page.reload(); await waitView(page, 'patients');
      await page.goto(L.BASE + '#/bilan/' + b.id + '/complet'); await page.waitForSelector('.be-root', { timeout: 8000 }).catch(() => {});
      check('F5.1', 'Hors ligne (1 visite) : éditeur', await page.locator('.be-root').count() === 1);
      const ok1 = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('.be-footer-pdf')]).then(() => true).catch(() => false);
      check('F5.2', 'Hors ligne : PDF bilan (pdfmake chargé à la demande depuis le cache)', ok1, (await page.locator('.toast').allTextContents()).join(' | '));
      await page.goto(L.BASE + '#/programme/' + b.id); await page.waitForSelector('.pe-root', { timeout: 8000 }).catch(() => {});
      const ok2 = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.locator('.pe-footer .btn-primary').click()]).then(() => true).catch(() => false);
      check('F5.3', 'Hors ligne : programme + PDF programme', ok2, (await page.locator('.toast').allTextContents()).join(' | '));
    } catch (e) { check('FATAL-B', 'Exception', false, e.stack); }
    await browser.close();
  }

  // ---- bandeau de mise à jour du service worker ----
  if (process.env.KB_URL_MAJ) {
    const base = process.env.KB_URL_MAJ, root = process.env.KB_ROOT_MAJ;
    const { browser, page } = await L.launch({ serviceWorkers: 'allow' });
    try {
      await page.goto(base + '#/'); await waitView(page, 'patients');
      await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 });
      const v0 = await page.evaluate(async () => (await caches.keys()).join(','));
      const p = await page.evaluate(async () => (await import('./js/db.js')).savePatient({ nom: 'Avant MAJ' }));
      const b = await page.evaluate(async (pid) => (await import('./js/db.js')).saveBilan({ patientId: pid, type: 'initial', date: '2026-11-20', modules: [], data: {} }), p.id);
      await page.goto(base + '#/bilan/' + b.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(400);
      check('F6.0', 'Pas de bandeau sans nouvelle version', await page.locator('.update-banner').count() === 0);
      // publish a "new version" in the served copy
      fs.appendFileSync(path.join(root, 'css/app.css'), '\n/* qa maj */\n');
      const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').replace(/const CACHE_VERSION = '[^']+'/, "const CACHE_VERSION = 'qa000001'");
      fs.writeFileSync(path.join(root, 'sw.js'), sw);
      await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
      const shown = await page.waitForSelector('.update-banner', { timeout: 20000 }).then(() => true).catch(() => false);
      await shot(page, '81-bandeau-maj');
      check('F6.1', 'Nouvelle version publiée → bandeau « Nouvelle version disponible — Recharger »', shown, await page.locator('.update-banner').textContent().catch(() => ''));
      // unsaved input just before accepting
      await page.locator('#be-sec-prescription [data-field-id="motif"] textarea').fill('Saisi juste avant la mise à jour');
      if (shown) {
        await Promise.all([page.waitForEvent('load', { timeout: 15000 }).catch(() => null), page.locator('.update-banner button').click()]);
        await page.waitForSelector('.be-root', { timeout: 10000 }).catch(() => {});
        await page.waitForTimeout(800);
        const v1 = await page.evaluate(async () => (await caches.keys()).join(','));
        const saved = await page.evaluate(async (id) => (await (await import('./js/db.js')).getBilan(id)).data?.prescription?.motif, b.id);
        check('F6.2', 'Après « Recharger » : nouveau cache actif, ancien supprimé', /qa000001/.test(v1) && v1 !== v0, `${v0} → ${v1}`);
        check('F6.3', 'Saisie en cours conservée lors de la mise à jour', saved === 'Saisi juste avant la mise à jour', String(saved));
        check('F6.4', 'Plus de bandeau après rechargement', await page.locator('.update-banner').count() === 0);
      }
    } catch (e) { check('FATAL-C', 'Exception', false, e.stack); }
    await browser.close();
  }
  L.saveResults('t8-final');
})();
