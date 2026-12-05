// QA-018 : double appui réel (tap tactile) sur « Bilan complet » dans la feuille de choix
const L = require('./lib');
(async () => {
  const { browser, page } = await L.launch();
  await L.goto(page, '#/');
  const db = (fn, ...a) => page.evaluate(async ([fn, a]) => (await import('./js/db.js'))[fn](...a), [fn, a]);
  const p = await db('savePatient', { nom: 'Double' });
  const b = await db('saveBilan', { patientId: p.id, type: 'initial', date: '2026-11-19', modules: ['epaule'], data: { douleur: { eva_actuelle: 3 } } });
  await page.goto(L.BASE + '#/bilan/' + b.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
  await page.evaluate(() => { window.__pdfMode = 'manual'; });
  let n = 0; page.on('download', () => n++);
  for (const gap of [60, 150, 300]) {
    n = 0;
    await page.locator('.be-footer-pdf').tap(); await page.waitForSelector('.pdf-choice'); await page.waitForTimeout(400);
    const bb = await page.locator('.pdf-choice[data-mode="complet"]').boundingBox();
    const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
    await page.touchscreen.tap(x, y); await page.waitForTimeout(gap); await page.touchscreen.tap(x, y);
    await page.waitForTimeout(5000);
    L.check('E10.4e-' + gap, `Double tap tactile (${gap} ms) sur « Bilan complet » : un seul PDF`, n === 1, `${n} PDF`);
    await page.evaluate(() => document.querySelectorAll('.backdrop').forEach(e => e.remove()));
  }
  // double tap on PDF button itself (manual choice)
  n = 0;
  await page.locator('.be-footer-pdf').tap(); await page.waitForTimeout(120); await page.locator('.be-footer-pdf').tap({ force: true }).catch(() => {});
  await page.waitForTimeout(600);
  L.check('E10.4f', 'Double tap sur « Générer le PDF » : une seule feuille de choix', await page.locator('.pdf-choice[data-mode="complet"]').count() === 1);
  L.saveResults('t4d-double-choix');
  await browser.close();
})();
