// Cas limites : bilan vide, patient sans date de naissance, textes très longs, 12 modules, logo corrompu, showIf/évolution...
const L = require('./lib');
const { check, shot, goto, waitView, openSection, fieldIn, idb, capturePdf } = L;
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const pdfText = p => execSync(`pdftotext -layout "${p}" -`).toString();
const pdfPages = p => Number((execSync(`pdfinfo "${p}"`).toString().match(/Pages:\s+(\d+)/) || [])[1]);
const toPng = (p, prefix, first = 1, last = 99) => execSync(`pdftoppm -r 60 -png -f ${first} -l ${last} "${p}" "${path.join(L.OUT, prefix)}"`);

async function dbCall(page, fn, ...args) {
  return page.evaluate(async ([fn, args]) => { const db = await import('./js/db.js'); return db[fn](...args); }, [fn, args]);
}

(async () => {
  const { browser, page, errors, dialogs } = await L.launch();
  try {
    await goto(page, '#/');
    // ---------- E1 : bilan vide, patient minimal, aucun réglage cabinet ----------
    const pMin = await dbCall(page, 'savePatient', { nom: 'Vide' });
    const bEmpty = await dbCall(page, 'saveBilan', { patientId: pMin.id, type: 'initial', date: '2026-11-19', modules: [], data: {} });
    await page.goto(L.BASE + '#/bilan/' + bEmpty.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
    check('E1.0', 'Éditeur : patient sans date de naissance → pas d’âge affiché', !/ans/.test(await page.locator('.be-name').textContent()), await page.locator('.be-name').textContent());
    const e1 = await capturePdf(page, () => page.click('.be-footer-pdf'), 'E1-bilan-vide');
    const t1 = pdfText(e1.path);
    check('E1.1', 'Bilan sans aucune donnée + aucun réglage : PDF généré (1 page)', pdfPages(e1.path) === 1, `${pdfPages(e1.path)} page(s)`);
    check('E1.2', 'Bilan vide : pas de « undefined » / « null » / « NaN » dans le PDF', !/undefined|null|NaN|\[object/.test(t1));
    toPng(e1.path, 'png-E1');

    // ---------- E2 : patient sans date de naissance + gériatrie ----------
    const bGer = await dbCall(page, 'saveBilan', { patientId: pMin.id, type: 'initial', date: '2026-11-19', modules: ['geriatrie'], data: {} });
    await page.goto(L.BASE + '#/bilan/' + bGer.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
    await openSection(page, 'geriatrie_tests');
    await fieldIn(page, 'geriatrie_tests', 'vitesse_marche').locator('input').fill('0,7');
    const gi = await fieldIn(page, 'geriatrie_tests', 'vitesse_marche').locator('.f-interpret').textContent();
    check('E2.1', 'Vitesse de marche sans date de naissance : interprétation sans norme d’âge, sans erreur', /0,8 m\/s/.test(gi) && !/référence/.test(gi), gi);
    // EVA 0 and number 0
    await openSection(page, 'douleur');
    await fieldIn(page, 'douleur', 'eva_actuelle').locator('button.f-eva-btn', { hasText: /^0$/ }).click();
    await openSection(page, 'geriatrie_chutes');
    await fieldIn(page, 'geriatrie_chutes', 'nb_chutes').locator('input').fill('0');
    await page.waitForTimeout(900);
    const e2 = await capturePdf(page, () => page.click('.be-footer-pdf'), 'E2-sans-ddn');
    const t2 = pdfText(e2.path);
    check('E2.2', 'Valeurs nulles (EVA 0, 0 chute) imprimées', /EVA actuelle\s+0\/10/.test(t2) && /Nombre de chutes[\s\S]{0,80}\b0\s+—\s+Aucune chute/.test(t2), t2.match(/Nombre de chutes.*$/m)?.[0]);
    check('E2.3', 'Patient sans date de naissance : pas de ligne « Né(e) le » ni « NaN »', !/Né\(e\) le|NaN|undefined/.test(t2));

    // ---------- E3 : textes très longs ----------
    const longWord = 'https://exemple.org/' + 'tres-long-segment-sans-espace-'.repeat(12);
    const longPara = ('Le patient rapporte une douleur mécanique de l’épaule droite, majorée à l’élévation, avec retentissement sur le sommeil et les activités professionnelles. ').repeat(45);
    const pLong = await dbCall(page, 'savePatient', {
      nom: 'De La Tour d’Auvergne-Lauraguais-Montmorency-Beaufort-Spontin', prenom: 'Marie-Antoinette-Joséphine-Thérèse-Louise',
      dateNaissance: '1940-02-29', profession: longWord, medecinPrescripteur: 'Dr ' + 'Abcdefghijklmnopqrstuvwxyz'.repeat(4), notes: longPara,
    });
    const bLong = await dbCall(page, 'saveBilan', { patientId: pLong.id, type: 'initial', date: '2026-11-19', modules: ['epaule'], data: {} });
    await page.goto(L.BASE + '#/bilan/' + bLong.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
    await fieldIn(page, 'prescription', 'motif').locator('textarea').fill(longPara);
    await fieldIn(page, 'prescription', 'prescripteur').locator('input').fill(longWord);
    await openSection(page, 'anamnese');
    await fieldIn(page, 'anamnese', 'histoire').locator('textarea').fill(longPara + '\n\n' + longWord + '\n' + longPara);
    await page.waitForTimeout(900);
    const au = await L.audit(page);
    await shot(page, '40-editeur-texte-long');
    check('E3.1', 'Éditeur avec textes longs : pas de débordement horizontal', !au.overflow, `scrollWidth=${au.sw} > ${au.vw} ; ${au.wide.slice(0, 5).join(', ')}`);
    const hName = await page.locator('.be-name').boundingBox();
    check('E3.2', 'En-tête éditeur : nom très long contenu dans l’écran', hName.x + hName.width <= 390, JSON.stringify(hName));
    const t0 = Date.now();
    const e3 = await capturePdf(page, () => page.click('.be-footer-pdf'), 'E3-texte-long');
    const t3 = pdfText(e3.path);
    check('E3.3', 'PDF avec textes très longs généré', fs.statSync(e3.path).size > 3000, `${pdfPages(e3.path)} pages en ${Date.now() - t0} ms`);
    const occ = (pdfText(e3.path).replace(/\s+/g, ' ').match(/activités professionnelles\./g) || []).length;
    check('E3.4', 'Texte long intégralement présent dans le PDF', occ >= 135, `${occ} occurrences / 135 attendues (45 motif + 90 histoire)`);
    toPng(e3.path, 'png-E3', 1, 3);
    await page.goto(L.BASE + '#/patient/' + pLong.id); await waitView(page, 'patient');
    const au2 = await L.audit(page);
    await shot(page, '41-fiche-texte-long', { full: true });
    check('E3.5', 'Fiche patient avec textes longs : pas de débordement horizontal', !au2.overflow, `scrollWidth=${au2.sw} ; ${au2.wide.slice(0, 5).join(', ')}`);
    await page.goto(L.BASE + '#/'); await waitView(page, 'patients');
    const au3 = await L.audit(page);
    await shot(page, '42-liste-texte-long');
    check('E3.6', 'Liste avec nom très long : pas de débordement horizontal', !au3.overflow, `scrollWidth=${au3.sw}`);
    // age for 29 Feb birthday
    check('E3.7', 'Âge né le 29/02/1940 au 19/11/2026 = 86 ans', /86 ans/.test(await page.locator('.list-item-sub').allTextContents().then(a => a.join(' '))));

    // ---------- E4 : 12 modules actifs ----------
    const p12 = await dbCall(page, 'savePatient', { nom: 'Douze', prenom: 'Modules', dateNaissance: '1960-06-15', sexe: 'M' });
    const b12 = await dbCall(page, 'saveBilan', { patientId: p12.id, type: 'initial', date: '2026-11-01', modules: [], data: {} });
    await page.goto(L.BASE + '#/bilan/' + b12.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
    await openSection(page, '__modules');
    const chips = page.locator('#be-sec-__modules button.f-chip');
    const nChips = await chips.count();
    const tStart = Date.now();
    for (let i = 0; i < nChips; i++) await chips.nth(i).click();
    const tAll = Date.now() - tStart;
    await page.waitForTimeout(1200); // laisser l'autosave (600 ms) enregistrer les modules
    const cnt = await page.locator('#be-sec-__modules .be-count').textContent();
    const nMod = await page.evaluate(async () => (await import('./js/schema/index.js')).MODULES.length);
    check('E4.1', `${nMod} modules activables via l’interface`, nChips === nMod && new RegExp(`${nMod} actifs`).test(cnt), `${nChips} puces, ${cnt}, ${tAll} ms`);
    const nSec = await page.locator('.be-sections .be-section').count();
    check('E4.2', 'Sections affichées pour 12 modules', nSec > 30, `${nSec} sections`);
    await shot(page, '43-12-modules');
    // fill first value-bearing field of every section programmatically (one value per type)
    const filled = await page.evaluate(async (bid) => {
      const { getSectionsForBilan, SCALES } = await import('./js/schema/index.js');
      const db = await import('./js/db.js');
      const b = await db.getBilan(bid);
      const data = {}; let n = 0;
      for (const s of getSectionsForBilan(b)) {
        data[s.id] = {};
        for (const f of s.fields) {
          let v;
          switch (f.type) {
            case 'text': case 'textarea': v = 'Valeur test ' + f.id; break;
            case 'number': case 'measure': v = typeof f.max === 'number' ? Math.min(f.max, 7) : 7; break;
            case 'eva': v = 4; break;
            case 'bool': v = true; break;
            case 'date': v = '2026-10-01'; break;
            case 'select': case 'radio': v = f.options.find(o => o.value !== '')?.value; break;
            case 'checkboxes': v = [f.options[0].value]; break;
            case 'rom': v = Object.fromEntries(f.movements.map(m => [m.id, f.bilateral ? { g: Math.round((m.norm || 40) * 0.9), d: Math.round((m.norm || 40) * 0.5) } : { v: Math.round((m.norm || 40) * 0.6) }])); break;
            case 'mmt': v = Object.fromEntries(f.muscles.map(m => [m.id, f.bilateral ? { g: '5', d: '4-' } : { v: '3' }])); break;
            case 'tests': v = Object.fromEntries(f.tests.map((t, i) => [t.id, f.bilateral ? { g: 'neg', d: i % 2 ? 'pos' : 'nt' } : { v: 'pos' }])); break;
            case 'questionnaire': { const sc = SCALES[f.scale]; v = { answers: Object.fromEntries(sc.items.map(it => [it.id, it.options[Math.floor(it.options.length / 2)].value])) }; break; }
            case 'bodychart': v = { marks: [{ x: 0.5, y: 0.3, view: 'face', kind: 'douleur', intensity: 5 }, { x: 0.45, y: 0.6, view: 'dos', kind: 'paresthesie' }] }; break;
            default: v = undefined;
          }
          if (v !== undefined) { data[s.id][f.id] = v; n++; }
        }
      }
      await db.saveBilan({ ...b, data });
      return n;
    }, b12.id);
    await page.reload(); await page.waitForSelector('.be-root'); await page.waitForTimeout(400);
    // open every section once (render all field types) and check for errors
    const nErr0 = errors.length;
    const secIds = await page.locator('.be-sections .be-section').evaluateAll(els => els.map(e => e.dataset.sectionId));
    for (const id of secIds) await openSection(page, id);
    const newErrs = errors.slice(nErr0).filter(e => !/Service Worker|Service worker/.test(e));
    check('E4.3', `Rendu de toutes les sections des 12 modules remplies (${filled} champs) sans erreur`, newErrs.length === 0, newErrs.slice(0, 3).join(' || '));
    const unknownType = await page.locator('.f-warning').allTextContents();
    check('E4.4', 'Aucun type de champ / échelle inconnu', unknownType.length === 0, unknownType.join(' | '));
    const tp = Date.now();
    const e4 = await capturePdf(page, () => page.click('.be-footer-pdf'), 'E4-12-modules');
    const t4 = pdfText(e4.path);
    check('E4.5', 'PDF 12 modules entièrement remplis généré', pdfPages(e4.path) > 5, `${pdfPages(e4.path)} pages, ${Math.round(fs.statSync(e4.path).size / 1024)} Ko, ${Date.now() - tp} ms`);
    check('E4.6', 'PDF 12 modules : aucun « undefined » / « [object » / « NaN »', !/undefined|\[object|NaN/.test(t4), (t4.match(/.*(undefined|\[object|NaN).*/) || [''])[0]);
    const scaleTitles = ['Oswestry', 'NDI', 'QuickDASH', 'Constant', 'Lequesne', 'Lysholm', 'CAIT', 'Tinetti', 'Berg', 'FES', 'ICIQ'];
    const missingScales = scaleTitles.filter(s => !t4.includes(s));
    check('E4.7', 'Les 12 échelles apparaissent avec un score dans le PDF', missingScales.length === 0, missingScales.join(','));
    check('E4.8', 'Aucun score « non calculable » alors que tous les items sont remplis', !/non calculable|incomplet/i.test(t4), (t4.match(/.*(non calculable|incomplet).*/i) || [''])[0]);
    fs.writeFileSync(path.join(L.OUT, 'E4-12-modules.txt'), t4);
    toPng(e4.path, 'png-E4');

    // ---------- E5 : logo corrompu ----------
    await dbCall(page, 'saveSettings', { nomCabinet: 'Cabinet logo cassé', logo: 'data:image/png;base64,AAAAAAAA', signature: 'data:image/png;base64,iVBORw0KGgo=' });
    await page.goto(L.BASE + '#/bilan/' + bEmpty.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
    const dlP = page.waitForEvent('download', { timeout: 15000 }).then(d => d).catch(() => null);
    await page.click('.be-footer-pdf');
    const d5 = await dlP;
    const toasts5 = await page.locator('.toast').allTextContents();
    if (d5) await d5.saveAs(path.join(L.OUT, 'E5-logo-corrompu.pdf'));
    check('E5.1', 'Logo/signature corrompus en base : PDF généré quand même (repli sans images) ou erreur explicite', !!d5 || toasts5.some(t => /Erreur/.test(t)), d5 ? 'PDF OK' : `pas de PDF après 15 s ; toasts: ${toasts5.join(' | ')}`);
    // busy flag after failure?
    await dbCall(page, 'saveSettings', { nomCabinet: 'Cabinet OK', logo: '', signature: '' });
    const again = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('.be-footer-pdf')]).then(() => true).catch(() => false);
    check('E5.2', 'Après l’échec, une nouvelle génération de PDF est possible (sans recharger)', again);
    await page.reload(); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);

    // ---------- E6 : champ masqué (showIf) avec données -> PDF et évolution ----------
    const p6 = await dbCall(page, 'savePatient', { nom: 'Masque', prenom: 'Champ' });
    const obsOui = { oedeme: true, perim1_site: 'Genou', perim1_g: 40, perim1_d: 44 };
    await dbCall(page, 'saveBilan', { patientId: p6.id, type: 'initial', date: '2026-10-01', modules: [], data: { observation: obsOui } });
    const b6 = await dbCall(page, 'saveBilan', { patientId: p6.id, type: 'intermediaire', date: '2026-11-01', modules: [], data: { observation: { ...obsOui, oedeme: false, perim1_g: 38 } } });
    await page.goto(L.BASE + '#/bilan/' + b6.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
    const e6 = await capturePdf(page, () => page.click('.be-footer-pdf'), 'E6-showif');
    const t6 = pdfText(e6.path);
    check('E6.1', 'Champs masqués par showIf (œdème = Non) non imprimés dans les sections', !/Périmètre 1 — repère/.test(t6));
    check('E6.2', 'Champs masqués par showIf exclus aussi du tableau d’évolution', !/Genou G/.test(t6), (t6.match(/.*Genou G.*/) || [''])[0].trim());

    // ---------- E7 : date de bilan effacée ----------
    await page.goto(L.BASE + '#/bilan/' + b6.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
    await page.fill('.be-date', '');
    await page.waitForTimeout(900);
    const b7 = await idb(page, 'bilans', b6.id);
    const e7 = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('.be-footer-pdf')]).then(([d]) => d.suggestedFilename()).catch(() => null);
    check('E7.1', 'Date du bilan non effaçable (QA-010) : date conservée, PDF daté', b7.date !== '' && !!e7 && /\d{4}-\d{2}-\d{2}\.pdf$/.test(e7), `date="${b7.date}" pdf=${e7}`);
    await page.goto(L.BASE + '#/patient/' + p6.id); await waitView(page, 'patient');
    const subs = await page.locator('.bilan-item .list-item-sub').allTextContents();
    check('E7.2', 'Bilan sans date : affichage de la liste cohérent (pas de date vide)', subs.every(s => /\d{2}\/\d{2}\/\d{4}/.test(s)), subs.join(' | '));

    // ---------- E8 : sommaire ouvert + retour navigateur ----------
    await page.goto(L.BASE + '#/bilan/' + b6.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
    await page.click('.be-toc-btn'); await page.waitForTimeout(300);
    await shot(page, '44-sommaire');
    await page.goBack(); await page.waitForTimeout(800);
    const leftover = await page.locator('.be-sheet-backdrop').count();
    await shot(page, '45-retour-avec-sommaire');
    check('E8.1', 'Sommaire ouvert puis bouton retour du navigateur : le sommaire est fermé', leftover === 0, `${leftover} overlay(s) restant(s) sur ${await page.evaluate(() => location.hash)}`);
    await page.evaluate(() => document.querySelectorAll('.be-sheet-backdrop').forEach(e => e.remove()));

    // ---------- E9 : saisie puis retour navigateur immédiat ----------
    await page.goto(L.BASE + '#/bilan/' + b6.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
    await fieldIn(page, 'prescription', 'motif').locator('textarea').fill('Saisie juste avant retour');
    await page.goBack(); await page.waitForTimeout(1200);
    const b9 = await idb(page, 'bilans', b6.id);
    check('E9.1', 'Saisie puis retour navigateur (< 600 ms) : valeur sauvegardée', b9.data?.prescription?.motif === 'Saisie juste avant retour');
    // visibilitychange hidden -> flush
    await page.goto(L.BASE + '#/bilan/' + b6.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
    await fieldIn(page, 'prescription', 'motif').locator('textarea').fill('Avant mise en arrière-plan');
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(150);
    const b9b = await idb(page, 'bilans', b6.id);
    check('E9.2', 'Passage en arrière-plan (visibilitychange) : sauvegarde immédiate', b9b.data?.prescription?.motif === 'Avant mise en arrière-plan');

    // ---------- E10 : formulaire patient ----------
    await page.goto(L.BASE + '#/'); await waitView(page, 'patients');
    await page.click('.fab'); await page.waitForSelector('.sheet input[name="nom"]'); await page.waitForTimeout(300);
    await page.click('.sheet button[type="submit"]'); await page.waitForTimeout(300);
    check('E10.1', 'Nom obligatoire : enregistrement refusé avec message', (await page.locator('.toast').allTextContents()).some(t => /nom est obligatoire/.test(t)) && await page.locator('.sheet').count() === 1);
    await page.fill('.sheet input[name="nom"]', '   ');
    await page.click('.sheet button[type="submit"]'); await page.waitForTimeout(300);
    check('E10.2', 'Nom composé d’espaces refusé', await page.locator('.sheet').count() === 1);
    await page.fill('.sheet input[name="nom"]', 'Futur');
    await page.fill('.sheet input[name="dateNaissance"]', '2030-01-01');
    await page.click('.sheet button[type="submit"]'); await page.waitForTimeout(600);
    const futur = await page.locator('#app').textContent();
    check('E10.3', 'Date de naissance future refusée (ou âge non négatif)', !/-\d+ ans/.test(futur), (futur.match(/-?\d+ ans[^·]*/) || [''])[0]);
    // double-tap PDF
    await page.goto(L.BASE + '#/bilan/' + bEmpty.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
    let nd = 0; page.on('download', () => nd++);
    await page.click('.be-footer-pdf'); await page.click('.be-pdf-btn');
    await page.waitForTimeout(4000);
    check('E10.4', 'Double appui sur « PDF » : un seul PDF produit', nd === 1, `${nd} téléchargement(s)`);

    // ---------- E11 : navigator.share disponible ----------
    await page.evaluate(() => {
      window.__shared = null;
      Object.defineProperty(navigator, 'canShare', { value: d => !!(d && d.files), configurable: true });
      Object.defineProperty(navigator, 'share', { value: async d => { window.__shared = { n: d.files.length, name: d.files[0].name, type: d.files[0].type, size: d.files[0].size }; }, configurable: true });
    });
    await page.click('.be-footer-pdf'); await page.waitForTimeout(3000);
    const shared = await page.evaluate(() => window.__shared);
    check('E11.1', 'Partage natif (navigator.share) : fichier PDF transmis', shared && shared.type === 'application/pdf' && shared.size > 1000 && /\.pdf$/.test(shared.name), JSON.stringify(shared));
    await page.evaluate(() => { navigator.share = undefined; Object.defineProperty(navigator, 'share', { value: async () => { throw new DOMException('cancel', 'AbortError'); }, configurable: true }); });
    await page.click('.be-footer-pdf'); await page.waitForTimeout(2500);
    const tt = await page.locator('.toast').allTextContents();
    check('E11.2', 'Partage annulé par l’utilisateur : pas de message d’erreur', !tt.some(t => /Erreur/.test(t)), tt.join(' | '));
  } catch (e) {
    check('FATAL', 'Exception', false, e.stack);
    await shot(page, 'zz-fatal-limites').catch(() => {});
  } finally {
    fs.writeFileSync(path.join(L.OUT, 'limites-console.txt'), errors.join('\n') + '\n--- dialogs\n' + dialogs.join('\n'));
    L.saveResults('t4-cas-limites');
    await browser.close();
  }
})();
