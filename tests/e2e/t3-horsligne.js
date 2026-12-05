// Hors ligne / service worker : couverture PRECACHE vs fichiers chargés ; scénarios hors ligne
const L = require('./lib');
const { check, shot, waitView } = L;
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(process.env.KB_ROOT || path.join(__dirname, '..', '..'));
const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const PRECACHE = [...swSrc.match(/const PRECACHE = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1].replace(/^\.\//, ''));
const seed = JSON.parse(fs.readFileSync(path.join(L.OUT, 'state-after-parcours.json'), 'utf8'));
const ids = JSON.parse(fs.readFileSync(path.join(L.OUT, 'ids.json'), 'utf8'));

async function swReady(page) {
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 });
}
async function cachedUrls(page) {
  return page.evaluate(async () => {
    const out = [];
    for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) out.push(new URL(r.url).pathname.replace(/^\//, ''));
    return out.sort();
  });
}

(async () => {
  // ---------- A. couverture : parcourir tous les écrans en ligne et relever les requêtes ----------
  {
    const { browser, context, page, requests, errors } = await L.launch({ serviceWorkers: 'allow' });
    try {
      await page.goto(L.BASE + '#/');
      await waitView(page, 'patients');
      await page.evaluate(async d => (await import('./js/db.js')).importAll(d, { merge: false }), seed);
      await page.goto(L.BASE + '#/reglages'); await waitView(page, 'settings'); await page.waitForTimeout(500);
      await page.goto(L.BASE + '#/patient/' + encodeURIComponent(ids.patientId)); await waitView(page, 'patient');
      await page.goto(L.BASE + '#/bilan/' + encodeURIComponent(ids.bilan2Id) + '/complet'); await page.waitForSelector('.be-root');
      await page.waitForTimeout(300);
      await Promise.all([page.waitForEvent('download'), page.click('.be-footer-pdf')]);
      const sameOrigin = requests.filter(r => r.url.startsWith(L.BASE));
      const files = [...new Set(sameOrigin.map(r => new URL(r.url).pathname.replace(/^\//, '')))].filter(Boolean).sort();
      fs.writeFileSync(path.join(L.OUT, 'requetes-observees.txt'), files.join('\n'));
      const notPrecached = files.filter(f => !PRECACHE.includes(f) && f !== 'sw.js');
      check('O1.1', 'Tous les fichiers chargés par l’application figurent dans PRECACHE (sw.js)', notPrecached.length === 0, `${notPrecached.length} absents : ${notPrecached.join(', ')}`);
      const allRepoJs = [];
      const walk = d => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(js|css)$/.test(e.name)) allRepoJs.push(p.replace(/\\/g, '/')); } };
      walk('js'); walk('css'); walk('vendor');
      const missingRepo = allRepoJs.filter(f => !PRECACHE.includes(f));
      fs.writeFileSync(path.join(L.OUT, 'precache-manquants.txt'), missingRepo.join('\n'));
      const extOrigin = requests.filter(r => !r.url.startsWith(L.BASE) && !r.url.startsWith('blob:') && !r.url.startsWith('data:'));
      check('O1.2', 'Aucune requête vers une autre origine', extOrigin.length === 0, extOrigin.map(r => r.url).join(', '));
      const missingPrecached = PRECACHE.filter(f => f && !fs.existsSync(path.join(ROOT, f)));
      check('O1.3', 'Toutes les entrées de PRECACHE existent', missingPrecached.length === 0, missingPrecached.join(','));
      console.log('fichiers js/css du dépôt absents de PRECACHE :', missingRepo.length, missingRepo.join(' '));
    } catch (e) { check('FATAL-A', 'Exception', false, e.stack); }
    await browser.close();
  }

  // ---------- B. 1re visite (accueil seul) puis hors ligne ----------
  {
    const { browser, context, page, errors } = await L.launch({ serviceWorkers: 'allow' });
    try {
      await page.goto(L.BASE + '#/');
      await waitView(page, 'patients');
      await swReady(page);
      await page.evaluate(async d => (await import('./js/db.js')).importAll(d, { merge: false }), seed);
      await page.waitForTimeout(1000);
      const cached = await cachedUrls(page);
      fs.writeFileSync(path.join(L.OUT, 'cache-apres-1re-visite.txt'), cached.join('\n'));
      await context.setOffline(true);
      await page.reload();
      const okList = await page.waitForSelector('#app .view[data-route="patients"]', { timeout: 8000 }).then(() => true).catch(() => false);
      await shot(page, '30-horsligne-liste');
      check('O2.1', 'Hors ligne après 1re visite : la liste des patients s’affiche', okList);
      await page.goto(L.BASE + '#/patient/' + encodeURIComponent(ids.patientId));
      const okPat = await page.waitForSelector('#app .view[data-route="patient"] .card', { timeout: 8000 }).then(() => true).catch(() => false);
      check('O2.2', 'Hors ligne après 1re visite : fiche patient', okPat);
      await page.goto(L.BASE + '#/bilan/' + encodeURIComponent(ids.bilan1Id) + '/complet');
      await page.waitForTimeout(3000);
      const okEd = await page.locator('.be-root').count();
      const txt = await page.locator('#app').textContent();
      await shot(page, '31-horsligne-editeur');
      check('O2.3', 'Hors ligne après 1re visite : ouverture de l’éditeur de bilan', okEd === 1, okEd ? '' : txt.slice(0, 120));
      await page.goto(L.BASE + '#/reglages');
      await page.waitForTimeout(2000);
      const sig = await page.locator('.sig-canvas').count();
      check('O2.4', 'Hors ligne après 1re visite : pavé de signature des réglages', sig === 1, sig ? '' : (await page.locator('.signature-host').textContent()));
      await page.goto(L.BASE + '#/patient/' + encodeURIComponent(ids.patientId)); await page.waitForTimeout(800);
      await page.locator('.bilan-item').first().locator('button[aria-label="Actions du bilan"]').click();
      await page.waitForTimeout(400);
      const dlP = page.waitForEvent('download', { timeout: 15000 }).then(() => true).catch(() => false);
      await page.locator('.sheet .action-list button', { hasText: 'Générer le PDF' }).click();
      const gotPdf = await dlP;
      const toasts = await page.locator('.toast').allTextContents();
      check('O2.5', 'Hors ligne après 1re visite : génération du PDF', gotPdf, toasts.join(' | '));
      await shot(page, '32-horsligne-pdf');
      fs.writeFileSync(path.join(L.OUT, 'horsligne-B-console.txt'), errors.join('\n'));
    } catch (e) { check('FATAL-B', 'Exception', false, e.stack); }
    await browser.close();
  }

  // ---------- C. Visite complète en ligne (SW actif) puis hors ligne ----------
  {
    const { browser, context, page, errors } = await L.launch({ serviceWorkers: 'allow' });
    try {
      await page.goto(L.BASE + '#/');
      await waitView(page, 'patients');
      await swReady(page);
      await page.evaluate(async d => (await import('./js/db.js')).importAll(d, { merge: false }), seed);
      await page.reload(); await waitView(page, 'patients');
      await page.goto(L.BASE + '#/reglages'); await waitView(page, 'settings'); await page.waitForTimeout(500);
      await page.goto(L.BASE + '#/bilan/' + encodeURIComponent(ids.bilan2Id) + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
      await Promise.all([page.waitForEvent('download'), page.click('.be-footer-pdf')]);
      await page.waitForTimeout(800);
      await context.setOffline(true);
      await page.reload();
      await page.waitForSelector('.be-root', { timeout: 8000 }).catch(() => {});
      check('O3.1', 'Hors ligne après visite complète : éditeur rechargé', await page.locator('.be-root').count() === 1);
      const dl = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('.be-footer-pdf')]).then(() => true).catch(() => false);
      check('O3.2', 'Hors ligne après visite complète : PDF généré', dl);
      // new patient offline
      await page.goto(L.BASE + '#/'); await waitView(page, 'patients');
      await page.click('.fab'); await page.waitForSelector('.sheet input[name="nom"]'); await page.waitForTimeout(300);
      await page.fill('.sheet input[name="nom"]', 'Horsligne'); await page.click('.sheet button[type="submit"]');
      check('O3.3', 'Hors ligne : création patient', await page.waitForSelector('#app .view[data-route="patient"]', { timeout: 5000 }).then(() => true).catch(() => false));
      fs.writeFileSync(path.join(L.OUT, 'horsligne-C-console.txt'), errors.join('\n'));
    } catch (e) { check('FATAL-C', 'Exception', false, e.stack); }
    await browser.close();
  }
  L.saveResults('t3-horsligne');
})();
