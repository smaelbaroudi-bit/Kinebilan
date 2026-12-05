// Sécurité rapide : sinks HTML dans le code, eval, ressources externes, CSP, injection via champs utilisateur
const L = require('./lib');
const { check } = L;
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(process.env.KB_ROOT || path.join(__dirname, '..', '..'));

const files = [];
const walk = d => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(js|html)$/.test(e.name)) files.push(p); } };
walk('js'); files.push('index.html', 'sw.js');

const SINKS = /\.(innerHTML|outerHTML)\s*=|insertAdjacentHTML|document\.write|\beval\s*\(|new Function\s*\(|setTimeout\s*\(\s*['"`]|DOMParser|createContextualFragment/;
const hits = [];
for (const f of files) {
  fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').forEach((line, i) => { if (SINKS.test(line)) hits.push(`${f}:${i + 1}: ${line.trim().slice(0, 140)}`); });
}
fs.writeFileSync(path.join(L.OUT, 'securite-sinks.txt'), hits.join('\n'));
check('X1.1', 'Aucun sink HTML (innerHTML/insertAdjacentHTML/document.write/eval/new Function) dans js/, index.html, sw.js', hits.length === 0, hits.join(' || '));

const ext = [];
for (const f of [...files, ...fs.readdirSync(path.join(ROOT, 'css')).map(c => 'css/' + c)]) {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const m of src.matchAll(/(https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s'"`)]*/gi)) {
    if (/w3\.org\/(2000|1999)/.test(m[0])) continue; // SVG/XLink namespaces
    ext.push(`${f}: ${m[0]}`);
  }
}
fs.writeFileSync(path.join(L.OUT, 'securite-urls.txt'), ext.join('\n'));
const loaded = ext.filter(e => !/^js\/schema|^js\/exercises|\/\/\s/.test(e));
check('X1.2', 'Aucune URL externe chargée (fetch/import/src) dans le code applicatif', loaded.length === 0, loaded.slice(0, 8).join(' || '));
const idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
check('X1.3', 'Content-Security-Policy présente (meta)', /Content-Security-Policy/.test(idx), (idx.match(/Content-Security-Policy" content="([^"]+)/) || [])[1]);

(async () => {
  const { browser, page, errors, requests, dialogs } = await L.launch();
  try {
    await page.goto(L.BASE + '#/'); await page.waitForSelector('#app .view');
    // injection payloads in every free-text place (patient, settings, bilan text, select values via DB)
    const payload = `"><img src=x onerror="window.__xss=1"><svg onload="window.__xss=2"><script>window.__xss=3</script>`;
    await page.evaluate(async (pl) => {
      const db = await import('./js/db.js');
      await db.saveSettings({ nomCabinet: pl, praticien: pl, ville: pl, logo: 'javascript:window.__xss=4', signature: 'data:text/html,<script>window.__xss=5</script>' });
      const p = await db.savePatient({ id: 'xss"><b>', nom: pl, prenom: pl, telephone: 'javascript:window.__xss=6', notes: pl, profession: pl, medecinPrescripteur: pl });
      await db.saveBilan({ id: 'b"><img src=x onerror=window.__xss=7>', patientId: p.id, type: 'initial', date: '2026-11-19', modules: ['epaule', pl],
        data: { prescription: { motif: pl, mention: [pl, 'domicile'] }, anamnese: { mode_debut: pl }, epaule_amplitudes: { actives: { [pl]: { g: pl } } },
          douleur: { localisation: { marks: [{ x: 0.5, y: 0.5, view: 'face', kind: pl, intensity: pl }] } } } });
    }, payload);
    for (const hash of ['#/', '#/patient/' + encodeURIComponent('xss"><b>'), '#/bilan/' + encodeURIComponent('b"><img src=x onerror=window.__xss=7>') + '/complet', '#/bilan/' + encodeURIComponent('b"><img src=x onerror=window.__xss=7>'), '#/reglages']) {
      await page.goto(L.BASE + hash); await page.waitForTimeout(1200);
      await page.evaluate(() => { document.querySelectorAll('.be-section-head').forEach(b => b.click()); });
      await page.waitForTimeout(500);
    }
    const xss = await page.evaluate(() => window.__xss);
    check('X2.1', 'Charges XSS dans patients/réglages/bilan (y compris ids, modules, valeurs inattendues) : aucune exécution', xss === undefined, `__xss=${xss}`);
    const tel = await page.goto(L.BASE + '#/patient/' + encodeURIComponent('xss"><b>')).then(() => page.waitForTimeout(800)).then(() => page.locator('a[href^="tel:"]').getAttribute('href').catch(() => null));
    check('X2.2', 'Lien téléphone : schéma tel: forcé', !tel || tel.startsWith('tel:'), tel);
    // PDF with payloads
    await page.goto(L.BASE + '#/bilan/' + encodeURIComponent('b"><img src=x onerror=window.__xss=7>') + '/complet'); await page.waitForSelector('.be-root');
    const got = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('.be-footer-pdf')]).then(() => true).catch(() => false);
    check('X2.3', 'PDF généré avec charges hostiles (logo javascript:, signature data:text/html, kind inconnu)', got, (await page.locator('.toast').allTextContents()).join(' | '));
    const extReq = requests.filter(r => !r.url.startsWith(L.BASE) && !/^(blob|data):/.test(r.url));
    check('X2.4', 'Aucune requête réseau hors origine', extReq.length === 0, extReq.map(r => r.url).slice(0, 5).join(', '));
    const csp = errors.filter(e => /Content Security Policy|Refused to/.test(e));
    check('X2.5', 'Aucune violation CSP pendant le scénario', csp.length === 0, csp.slice(0, 3).join(' || '));
    fs.writeFileSync(path.join(L.OUT, 'securite-console.txt'), errors.join('\n'));
  } catch (e) { check('FATAL', 'Exception', false, e.stack); }
  L.saveResults('t6-securite');
  await browser.close();
})();
