// Double appui réel (2 clics dans la même tâche) sur les boutons PDF de l'éditeur
const L = require('./lib');
const { check } = L;
(async () => {
  const { browser, page } = await L.launch();
  await L.goto(page, '#/');
  const db = (fn, ...a) => page.evaluate(async ([fn, a]) => (await import('./js/db.js'))[fn](...a), [fn, a]);
  const p = await db('savePatient', { nom: 'Double' });
  const b = await db('saveBilan', { patientId: p.id, type: 'initial', date: '2026-11-19', modules: ['epaule'], data: {} });
  await page.goto(L.BASE + '#/bilan/' + b.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
  let n = 0; page.on('download', () => n++);
  await page.evaluate(() => { const x = document.querySelector('.be-footer-pdf'); x.click(); x.click(); });
  await page.waitForTimeout(4000);
  check('E10.4b', 'Double appui rapide (même tâche) sur « Générer le PDF » : un seul PDF', n === 1, `${n} PDF`);
  n = 0;
  await page.evaluate(() => { document.querySelector('.be-footer-pdf').click(); setTimeout(() => document.querySelector('.be-pdf-btn').click(), 80); });
  await page.waitForTimeout(4000);
  check('E10.4c', 'Deux appuis à 80 ms d’intervalle : un seul PDF', n === 1, `${n} PDF`);
  // double tap réel avec choix manuel (QA-018)
  n = 0;
  await page.evaluate(() => { window.__pdfMode = 'manual'; const x = document.querySelector('.be-footer-pdf'); x.click(); setTimeout(() => x.click(), 120); setTimeout(() => document.querySelector('.be-pdf-btn').click(), 250); });
  await page.waitForTimeout(800);
  const sheets = await page.locator('.pdf-choice[data-mode="complet"]').count();
  await page.evaluate(() => { const c = document.querySelector('.pdf-choice[data-mode="complet"]'); c.click(); setTimeout(() => c.click(), 100); });
  await page.waitForTimeout(5000);
  check('E10.4d', 'Triple appui PDF (choix manuel) : une seule feuille de choix, double appui sur « Bilan complet » : un seul PDF', sheets === 1 && n === 1, `${sheets} feuille(s), ${n} PDF`);
  L.saveResults('t4c-double-pdf');
  await browser.close();
})();
