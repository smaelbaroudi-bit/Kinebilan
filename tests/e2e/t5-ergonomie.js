// Ergonomie : captures clair/sombre, 390/360/768 ; débordements, cibles tactiles < 44 px, textes coupés, contrastes
const L = require('./lib');
const { check, shot, waitView, openSection } = L;
const fs = require('fs');
const path = require('path');

const seed = JSON.parse(fs.readFileSync(path.join(L.OUT, 'state-after-parcours.json'), 'utf8'));
const ids = JSON.parse(fs.readFileSync(path.join(L.OUT, 'ids.json'), 'utf8'));
const report = {};

async function screens(page, tag) {
  const out = {};
  const go = async (hash, route) => { await page.goto(L.BASE + hash); if (route) await waitView(page, route); else { await page.waitForSelector('.be-root'); await page.waitForTimeout(300); } };
  await go('#/', 'patients'); await page.reload(); await waitView(page, 'patients');
  out.liste = await L.audit(page); await shot(page, `50-${tag}-liste`);
  await page.click('.fab'); await page.waitForSelector('.sheet'); await page.waitForTimeout(400);
  out.formPatient = await L.audit(page); await shot(page, `51-${tag}-form-patient`);
  await go('#/patient/' + encodeURIComponent(ids.patientId), 'patient');
  out.fiche = await L.audit(page); await shot(page, `52-${tag}-fiche`);
  await go('#/bilan/' + encodeURIComponent(ids.bilan1Id) + '/complet');
  out.editeurPrescription = await L.audit(page); await shot(page, `53-${tag}-editeur`);
  await openSection(page, 'douleur'); await page.waitForTimeout(400);
  out.editeurDouleur = await L.audit(page); await shot(page, `54-${tag}-douleur`);
  await openSection(page, 'epaule_amplitudes'); await page.waitForTimeout(400);
  out.editeurAmplitudes = await L.audit(page); await shot(page, `55-${tag}-amplitudes`);
  await openSection(page, 'epaule_tests'); await page.waitForTimeout(400);
  out.editeurTests = await L.audit(page); await shot(page, `56-${tag}-tests`);
  await openSection(page, 'epaule_scores'); await page.locator('#be-sec-epaule_scores [data-field-id="quickdash"] .f-q-toggle').click(); await page.waitForTimeout(400);
  out.editeurScores = await L.audit(page); await shot(page, `57-${tag}-scores`);
  await openSection(page, '__modules'); await page.waitForTimeout(400);
  out.editeurModules = await L.audit(page); await shot(page, `58-${tag}-modules`);
  await go('#/reglages', 'settings'); await page.waitForTimeout(400);
  out.reglages = await L.audit(page); await shot(page, `59-${tag}-reglages`, { full: true });
  return out;
}

(async () => {
  const configs = [
    ['390-clair', { width: 390, height: 844 }, 'light'],
    ['390-sombre', { width: 390, height: 844 }, 'dark'],
    ['360-clair', { width: 360, height: 740 }, 'light'],
    ['768-clair', { width: 768, height: 1024 }, 'light'],
    ['320-clair', { width: 320, height: 640 }, 'light'],
  ];
  for (const [tag, viewport, colorScheme] of configs) {
    const { browser, page, errors } = await L.launch({ viewport, colorScheme });
    try {
      await page.goto(L.BASE + '#/'); await waitView(page, 'patients');
      await page.evaluate(async d => (await import('./js/db.js')).importAll(d, { merge: false }), seed);
      report[tag] = await screens(page, tag);
      if (colorScheme === 'dark') {
        // contrast sample: text vs background of common elements
        await page.goto(L.BASE + '#/bilan/' + encodeURIComponent(ids.bilan1Id) + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
        await openSection(page, 'epaule_amplitudes');
        report[tag].contrast = await page.evaluate(() => {
          const lum = c => { const m = c.match(/[\d.]+/g).map(Number); const [r, g, b] = m.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
          const bgOf = el => { while (el) { const b = getComputedStyle(el).backgroundColor; if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b)) return b; el = el.parentElement; } return 'rgb(255,255,255)'; };
          const res = [];
          for (const sel of ['.be-section-title', '.f-label', '.f-input', '.f-rom-norm', '.be-hint', '.f-legend', '.chip', '.be-count', '.f-eva-legend', '.muted', '.bc-side', '.f-q-ref', '.topbar-title', '.list-item-sub']) {
            const el = document.querySelector(sel); if (!el) continue;
            const fg = getComputedStyle(el).color, bg = bgOf(el);
            const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
            res.push({ sel, fg, bg, ratio: Math.round(((a + 0.05) / (b + 0.05)) * 100) / 100 });
          }
          return res;
        });
      }
      report[tag].errors = errors.filter(e => !/Service Worker|Service worker/.test(e));
    } catch (e) { check('FATAL-' + tag, 'Exception', false, e.stack); }
    await browser.close();
  }
  fs.writeFileSync(path.join(L.OUT, 'ergonomie.json'), JSON.stringify(report, null, 1));
  for (const [tag, scr] of Object.entries(report)) {
    for (const [name, a] of Object.entries(scr)) {
      if (!a || a.vw === undefined) continue;
      check(`U.${tag}.${name}.overflow`, `${tag} ${name} : pas de défilement horizontal`, !a.overflow, `scrollWidth ${a.sw} > ${a.vw} ${a.wide.slice(0, 3).join(', ')}`);
    }
  }
  // small targets summary (390 clair)
  const small = new Set();
  for (const [name, a] of Object.entries(report['390-clair'] || {})) if (a && a.small) a.small.forEach(s => small.add(`${name}: ${s}`));
  fs.writeFileSync(path.join(L.OUT, 'cibles-petites-390.txt'), [...small].join('\n'));
  check('U.targets', 'Cibles tactiles ≥ 44 px (390 clair)', small.size === 0, `${small.size} éléments < 44 px (voir out/cibles-petites-390.txt)`);
  const clipped = new Set();
  for (const [name, a] of Object.entries(report['360-clair'] || {})) if (a && a.clipped) a.clipped.forEach(s => clipped.add(`${name}: ${s}`));
  fs.writeFileSync(path.join(L.OUT, 'textes-coupes-360.txt'), [...clipped].join('\n'));
  L.saveResults('t5-ergonomie');
})();
