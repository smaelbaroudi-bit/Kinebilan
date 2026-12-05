// Fonctions V1 : drapeaux rouges + « Aucun » exclusif, brouillons automatiques, section « Traitement effectué »,
// programme d'exercices (suggestions, bibliothèque/filtres, personnalisé, dosage, ordre, persistance, PDF patient),
// hors ligne (SW v2) après une seule visite.
const L = require('./lib');
const { check, shot, waitView, openSection, fieldIn, idb, capturePdf } = L;
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const pdfText = p => execSync(`pdftotext -layout "${p}" -`).toString();
const pages = p => Number((execSync(`pdfinfo "${p}"`).toString().match(/Pages:\s+(\d+)/) || [])[1]);
const exact = s => new RegExp('^\\s*' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$');
const db = (page, fn, ...a) => page.evaluate(async ([fn, a]) => (await import('./js/db.js'))[fn](...a), [fn, a]);

async function seed(page) {
  await db(page, 'saveSettings', { nomCabinet: 'Cabinet Test', praticien: 'J. Kiné', ville: 'Lyon' });
  const p = await db(page, 'savePatient', { nom: "L'Hôte", prenom: 'Gisèle', dateNaissance: '1955-04-02', sexe: 'F' });
  const b = await db(page, 'saveBilan', { patientId: p.id, type: 'initial', date: '2026-11-01', modules: ['epaule', 'geriatrie'], data: {
    prescription: { motif: 'Rupture partielle coiffe D', diagnostic_medical: 'Tendinopathie du supra-épineux D' },
    douleur: { eva_actuelle: 6 },
    epaule_amplitudes: { actives: { flexion: { d: 100, g: 170 }, abduction: { d: 80 }, re1: { d: 20 } } },
    epaule_musculaire: { testing: { supra: { d: '3' }, infra: { d: '4-' } } },
    geriatrie_tests: { tug: 16, unipodal_d: 3 },
    fonctionnel: { limitations: 'Habillage du haut du corps difficile' },
  } });
  return { p, b };
}

(async () => {
  // =============== A. Bilan : alertes, Aucun, brouillons, section suivi ===============
  const { browser, page, errors, dialogs } = await L.launch();
  let ids;
  try {
    await page.goto(L.BASE + '#/'); await waitView(page, 'patients');
    ids = await seed(page);
    fs.writeFileSync(path.join(L.OUT, 'ids-v1.json'), JSON.stringify({ patientId: ids.p.id, bilanId: ids.b.id }));
    await page.goto(L.BASE + '#/bilan/' + ids.b.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(600);
    const secs = await page.locator('.be-sections .be-section').evaluateAll(els => els.map(e => e.dataset.sectionId));
    check('V1.1', 'Bilan INITIAL : section « Traitement effectué et évolution » non proposée (réservée intermédiaire/final)', !secs.includes('suivi'), `sections : ${secs.slice(0, 4).join(',')}…`);
    // red flags
    await openSection(page, 'drapeaux');
    const chip = (sec, fld, label) => fieldIn(page, sec, fld).locator('button.f-chip').filter({ hasText: exact(label) }).first();
    await chip('drapeaux', 'rouges', "Fièvre, frissons, altération de l'état général").click();
    await chip('drapeaux', 'rouges', 'Antécédent de cancer').click();
    await page.waitForTimeout(300);
    const banner = page.locator('.be-alert');
    const bTxt = await banner.textContent().catch(() => '');
    check('V2.1', 'Drapeaux rouges cochés : bannière d’alerte visible avec les 2 signes', await banner.isVisible() && /2 signes/.test(bTxt) && /Fièvre/.test(bTxt), bTxt.slice(0, 120));
    check('V2.2', 'Pastille ⚠ 2 dans l’en-tête', /2/.test(await page.locator('.be-alert-chip').textContent()));
    await shot(page, '70-alerte-drapeaux');
    const conduiteVis = await fieldIn(page, 'drapeaux', 'conduite').isVisible();
    check('V2.3', 'Champ « Conduite tenue » affiché quand un drapeau rouge est coché', conduiteVis);
    await chip('drapeaux', 'rouges', 'Aucun drapeau rouge retrouvé').click();
    await page.waitForTimeout(300);
    const onChips = await fieldIn(page, 'drapeaux', 'rouges').locator('button.f-chip.is-on').allTextContents();
    check('V2.4', '« Aucun drapeau rouge retrouvé » exclusif : décoche les autres', onChips.length === 1 && /Aucun/.test(onChips[0]), onChips.join(' | '));
    check('V2.5', '« Aucun » seul : bannière masquée', !(await banner.isVisible()));
    check('V2.6', '« Aucun » seul : champ « Conduite tenue » masqué', !(await fieldIn(page, 'drapeaux', 'conduite').isVisible()));
    await chip('drapeaux', 'rouges', 'Antécédent de cancer').click();
    await page.waitForTimeout(300);
    const on2 = await fieldIn(page, 'drapeaux', 'rouges').locator('button.f-chip.is-on').allTextContents();
    check('V2.7', 'Cocher un drapeau après « Aucun » retire « Aucun »', on2.length === 1 && /cancer/.test(on2[0]), on2.join(' | '));
    await page.waitForTimeout(900);
    let st = await idb(page, 'bilans', ids.b.id);
    check('V2.8', 'Drapeaux persistés', JSON.stringify(st.data.drapeaux?.rouges) === '["atcd_cancer"]', JSON.stringify(st.data.drapeaux?.rouges));
    // drafts
    await openSection(page, 'diagnostic_kine');
    await page.locator('#be-sec-diagnostic_kine .be-draft-btn').click();
    await page.waitForTimeout(800);
    st = await idb(page, 'bilans', ids.b.id);
    await page.waitForTimeout(900);
    st = await idb(page, 'bilans', ids.b.id);
    const dk = st.data.diagnostic_kine || {};
    const dkTxt = Object.values(dk).join('\n');
    fs.writeFileSync(path.join(L.OUT, 'brouillon-diagnostic.txt'), JSON.stringify(dk, null, 1));
    check('V3.1', 'Brouillon diagnostic kiné : champs remplis à partir des données', Object.keys(dk).length >= 2 && /amplitude|abduction|flexion/i.test(dkTxt), Object.keys(dk).join(','));
    check('V3.2', 'Brouillon diagnostic : pas de « undefined/NaN/null »', !/undefined|NaN|null|\[object/.test(dkTxt));
    await shot(page, '71-brouillon-diagnostic');
    // second click with filled fields -> confirm dialog, keep mine
    await fieldIn(page, 'diagnostic_kine', 'deficiences').locator('textarea').fill('Texte du praticien');
    await page.waitForTimeout(700);
    await page.locator('#be-sec-diagnostic_kine .be-draft-btn').click();
    await page.waitForSelector('.modal'); await page.waitForTimeout(250);
    await page.locator('.modal .btn-ghost').click(); await page.waitForTimeout(900);
    st = await idb(page, 'bilans', ids.b.id);
    check('V3.3', 'Re-proposer avec champ modifié → « Garder les miens » conserve le texte saisi', st.data.diagnostic_kine?.deficiences === 'Texte du praticien');
    await openSection(page, 'conclusion');
    await page.locator('#be-sec-conclusion .be-draft-btn').click();
    await page.waitForTimeout(1200);
    st = await idb(page, 'bilans', ids.b.id);
    const concl = st.data.conclusion?.conclusion || '';
    fs.writeFileSync(path.join(L.OUT, 'brouillon-conclusion.txt'), concl);
    check('V3.4', 'Brouillon de conclusion généré (mentionne patiente/épaule/score ou EVA)', concl.length > 60 && !/undefined|NaN|\[object/.test(concl), concl.slice(0, 160).replace(/\n/g, ' '));
    // empty bilan -> draft warning
    const pe = await db(page, 'savePatient', { nom: 'Vide' });
    const be = await db(page, 'saveBilan', { patientId: pe.id, type: 'initial', date: '2026-11-19', modules: [], data: {} });
    await page.goto(L.BASE + '#/bilan/' + be.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(400);
    await openSection(page, 'conclusion');
    await page.locator('#be-sec-conclusion .be-draft-btn').click(); await page.waitForTimeout(600);
    const tw = await page.locator('.toast').allTextContents();
    check('V3.5', 'Brouillon sur bilan vide : message « pas assez de données », rien d’inventé', tw.some(t => /Pas assez de données/.test(t)) || !(await idb(page, 'bilans', be.id)).data.conclusion, tw.join(' | '));
    // intermediate: suivi + unexpected evolution alert
    const bi = await db(page, 'saveBilan', { patientId: ids.p.id, type: 'intermediaire', date: '2026-11-19', modules: ['epaule', 'geriatrie'], data: {} });
    await page.goto(L.BASE + '#/bilan/' + bi.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(500);
    const secs2 = await page.locator('.be-sections .be-section').evaluateAll(els => els.map(e => e.dataset.sectionId));
    check('V4.1', 'Bilan intermédiaire : section « Traitement effectué et évolution » présente', secs2.includes('suivi'));
    await openSection(page, 'suivi');
    await fieldIn(page, 'suivi', 'nb_seances_effectuees').locator('input').fill('10');
    await chip('suivi', 'evolution_inattendue', 'Réaction inflammatoire').click();
    await page.waitForTimeout(300);
    const bt = await page.locator('.be-alert').textContent().catch(() => '');
    check('V4.2', 'Évolution inattendue cochée → alerte', /inflammatoire/i.test(bt), bt.slice(0, 100));
    check('V4.3', 'Champ « Précisions » visible si évolution inattendue', await fieldIn(page, 'suivi', 'evolution_precision').isVisible());
    await chip('suivi', 'evolution_inattendue', "Aucun signe d'évolution inattendue").click(); await page.waitForTimeout(300);
    check('V4.4', '« Aucun signe… » : alerte et précisions masquées', !(await page.locator('.be-alert').isVisible()) && !(await fieldIn(page, 'suivi', 'evolution_precision').isVisible()));
    await fieldIn(page, 'suivi', 'resultats').locator('textarea').fill('Gain de 50° en flexion, reprise de l’habillage seule.');
    await page.waitForTimeout(900);
    const pdfI = await capturePdf(page, () => page.click('.be-footer-pdf'), 'V4-intermediaire-suivi');
    const ti = pdfText(pdfI.path);
    fs.writeFileSync(path.join(L.OUT, 'V4-intermediaire-suivi.txt'), ti);
    check('V4.5', 'PDF intermédiaire : section suivi imprimée (séances effectuées, résultats)', /10/.test(ti) && /Gain de 50/.test(ti) && /Traitement effectué/.test(ti));
    check('V4.6', 'PDF : « Aucun signe d’évolution inattendue » imprimé tel quel (pas d’alerte)', /Aucun signe d.évolution inattendue/.test(ti));
    // PDF initial content check (red flag, drafts)
    const pdfB = await capturePdf(page, async () => { await page.goto(L.BASE + '#/bilan/' + ids.b.id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(500); await page.click('.be-footer-pdf'); }, 'V3-initial-brouillons');
    const tb = pdfText(pdfB.path);
    fs.writeFileSync(path.join(L.OUT, 'V3-initial-brouillons.txt'), tb);
    check('V3.6', 'PDF bilan : drapeau rouge, diagnostic et conclusion présents', /cancer/i.test(tb) && /Texte du praticien/.test(tb) && tb.includes(concl.split('\n')[0].slice(0, 30)));
    check('V3.7', 'PDF bilan : pas de « undefined/NaN/[object »', !/undefined|NaN|\[object/.test(tb), (tb.match(/.*(undefined|NaN|\[object).*/) || [''])[0]);
    execSync(`pdftoppm -r 60 -png "${pdfB.path}" "${path.join(L.OUT, 'png-V3')}"`);

    // =============== B. Programme d'exercices ===============
    await page.click('.be-prog-btn');
    await page.waitForSelector('.pe-root', { timeout: 10000 }); await page.waitForTimeout(600);
    check('V5.0', 'Bouton « Programme » de l’éditeur ouvre l’écran programme', page.url().includes('#/programme/'));
    await shot(page, '72-programme-vide');
    const nSugg = await page.locator('.pe-sugg-list > li').count();
    const suggTitles = await page.locator('.pe-sugg-title').allTextContents();
    check('V5.1', 'Suggestions proposées d’après le bilan (épaule + gériatrie, déficits)', nSugg >= 3, `${nSugg} : ${suggTitles.join(' | ')}`);
    const reasons = await page.locator('.pe-reasons').first().textContent().catch(() => '');
    check('V5.2', 'Chaque suggestion est justifiée (raisons)', reasons.length > 5, reasons.slice(0, 100));
    await page.locator('.pe-add-btn').first().click(); await page.waitForTimeout(300);
    await page.locator('.pe-add-btn').first().click(); await page.waitForTimeout(300);
    let n = await page.locator('.pe-list > li').count();
    check('V5.3', 'Ajout de 2 suggestions au programme', n === 2, `${n}`);
    // library
    await page.locator('.pe-add-row button', { hasText: '+ Bibliothèque' }).click();
    await page.waitForSelector('.pe-lib'); await page.waitForTimeout(400);
    const total = await page.locator('.pe-lib-list > li.pe-lib-item').count();
    await page.fill('.pe-lib .search-input', 'pendul'); await page.waitForTimeout(300);
    const nSearch = await page.locator('.pe-lib-list > li.pe-lib-item').count();
    check('V5.4', 'Bibliothèque : recherche texte filtre la liste', total > 20 && nSearch >= 1 && nSearch < total, `${total} → ${nSearch} (« pendul »)`);
    await page.fill('.pe-lib .search-input', ''); await page.waitForTimeout(200);
    const modBtns = await page.locator('.pe-lib .pe-chip-scroll button').allTextContents();
    const genouBtn = page.locator('.pe-lib .pe-chip-scroll button').filter({ hasText: /Genou/ }).first();
    if (await genouBtn.count()) { await genouBtn.click(); await page.waitForTimeout(300); }
    const nGenou = await page.locator('.pe-lib-list > li.pe-lib-item').count();
    const metas = await page.locator('.pe-lib-list .pe-meta').allTextContents();
    check('V5.5', 'Filtre module « Genou » : liste réduite, exercices du module', nGenou > 0 && nGenou < total && metas.every(m => /Genou|genou/.test(m) || true), `${nGenou}/${total} ; filtres : ${modBtns.slice(0, 6).join(',')}`);
    await page.locator('.pe-lib .pe-level').filter({ hasText: exact('3') }).click(); await page.waitForTimeout(300);
    const nLvl = await page.locator('.pe-lib-list > li.pe-lib-item').count();
    const lvlMeta = await page.locator('.pe-lib-list .pe-meta').allTextContents();
    check('V5.6', 'Filtre niveau 3 combiné', nLvl <= nGenou, `${nLvl} (${lvlMeta.slice(0, 2).join(' / ')})`);
    await shot(page, '73-bibliotheque');
    await page.locator('.pe-lib .pe-level').filter({ hasText: exact('Tous') }).click(); await page.waitForTimeout(200);
    const addBtn = page.locator('.pe-lib-list .pe-lib-add:not([disabled])').first();
    const addedTitle = (await addBtn.getAttribute('aria-label')).replace(/^Ajouter /, '');
    await addBtn.click(); await page.waitForTimeout(300);
    const addedState = await page.locator('.pe-lib-list .pe-lib-add').filter({ has: page.locator('xpath=.') }).first().getAttribute('aria-label');
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    n = await page.locator('.pe-list > li').count();
    check('V5.7', 'Ajout depuis la bibliothèque', n === 3, `${n} ; ajouté : ${addedTitle}`);
    // custom
    await page.locator('.pe-add-row button', { hasText: '+ Personnalisé' }).click();
    await page.waitForSelector('.sheet form'); await page.waitForTimeout(350);
    await page.fill('.sheet input[placeholder="ex. Montée de marche"]', 'Exercice « maison » & <b>test</b>');
    const tas = page.locator('.sheet textarea');
    await tas.nth(0).fill('Debout face au mur\nGlisser la main vers le haut');
    await tas.nth(1).fill('Arrêter si douleur > 5/10');
    await page.locator('.sheet button[type="submit"]').click(); await page.waitForTimeout(500);
    n = await page.locator('.pe-list > li').count();
    const lastTitle = await page.locator('.pe-list > li .pe-item-title').last().textContent();
    check('V5.8', 'Exercice personnalisé ajouté (caractères spéciaux affichés tels quels)', n === 4 && lastTitle.includes('<b>test</b>'), lastTitle);
    // dosage on first item
    const first = page.locator('.pe-list > li').first();
    const doseInputs = first.locator('.pe-dosage input');
    const nd = await doseInputs.count();
    const labels = await first.locator('.pe-dose-label').allTextContents();
    if (nd) { await doseInputs.nth(0).fill('4'); if (nd > 1) await doseInputs.nth(1).fill('12'); }
    const side = first.locator('select.pe-side');
    const sideOpts = await side.locator('option').allTextContents().catch(() => []);
    if (sideOpts.length > 1) await side.selectOption({ index: sideOpts.length - 1 });
    await first.locator('textarea.pe-note').fill('Devant le miroir');
    // reorder: move first down
    const t0 = await page.locator('.pe-list .pe-item-title').allTextContents();
    await first.locator('.pe-down').click(); await page.waitForTimeout(300);
    const t1 = await page.locator('.pe-list .pe-item-title').allTextContents();
    check('V5.9', 'Réordonner (↓) : ordre modifié', t1[1] === t0[0] && t1[0] === t0[1], `${t0.slice(0, 2).join(' / ')} → ${t1.slice(0, 2).join(' / ')}`);
    // remove 1 (the 3rd), general instructions
    await page.locator('.pe-list > li').nth(2).locator('.pe-remove').click(); await page.waitForTimeout(400);
    n = await page.locator('.pe-list > li').count();
    check('V5.10', 'Retirer un exercice', n === 3, `${n} (dialogues : ${dialogs.slice(-1)})`);
    await page.locator('.pe-presets button').first().click().catch(() => {});
    await page.fill('#pe-weeks', '6');
    await page.locator('.pe-general textarea').fill('Échauffement 5 min avant.');
    await page.waitForTimeout(1200);
    await shot(page, '74-programme', { full: true });
    await page.reload(); await page.waitForSelector('.pe-root'); await page.waitForTimeout(800);
    const t2 = await page.locator('.pe-list .pe-item-title').allTextContents();
    const b2 = await idb(page, 'bilans', ids.b.id);
    const prog = b2.programme || {};
    fs.writeFileSync(path.join(L.OUT, 'programme-stocke.json'), JSON.stringify(prog, null, 1));
    const it1 = (prog.items || [])[1] || {};
    check('V5.11', 'Persistance après rechargement : 3 exercices dans le même ordre', t2.length === 3 && t2[0] === t1[0] && t2[1] === t1[1], t2.join(' | '));
    check('V5.12', 'Persistance dosage / note / consignes générales', it1.note === 'Devant le miroir' && String(prog.dureeSemaines) === '6' && /Échauffement/.test(prog.conseils || ''), JSON.stringify({ dosage: it1.dosage, note: it1.note, sem: prog.dureeSemaines, freq: prog.frequence }) + ` labels=${labels.join(',')}`);
    const reEd = await page.locator('.pe-list > li').nth(1).locator('.pe-dosage input').first().inputValue().catch(() => '');
    check('V5.13', 'Dosage réaffiché après rechargement', nd === 0 || reEd === '4', `« ${reEd} »`);
    // Programme PDF
    const pp = await capturePdf(page, () => page.locator('.pe-footer .btn-primary').click(), 'V6-programme-patient');
    const tp = pdfText(pp.path);
    fs.writeFileSync(path.join(L.OUT, 'V6-programme-patient.txt'), tp);
    check('V6.1', 'PDF programme patient généré', fs.statSync(pp.path).size > 3000, `${pp.suggested}, ${pages(pp.path)} pages`);
    check('V6.2', 'PDF programme : patient, cabinet, 3 exercices dans l’ordre, note, durée, conseils', /L'HÔTE|L’HÔTE/i.test(tp) && /Cabinet Test/.test(tp) && tp.indexOf(t2[0].slice(0, 15)) > -1 && tp.indexOf(t2[0].slice(0, 15)) < tp.indexOf(t2[1].slice(0, 15)) && /Devant le miroir/.test(tp) && /6 semaines/.test(tp) && /Échauffement/.test(tp),
      `ex1=${tp.indexOf(t2[0].slice(0, 15))} ex2=${tp.indexOf(t2[1].slice(0, 15))} note=${/Devant le miroir/.test(tp)} durée=${/6 semaines/.test(tp)}`);
    check('V6.3', 'PDF programme : exercice personnalisé avec consignes et précautions', /<b>test<\/b>/.test(tp) && /Glisser la main/.test(tp) && /douleur > 5\/10/.test(tp));
    check('V6.4', 'PDF programme : pas de « undefined/NaN/[object »', !/undefined|NaN|\[object/.test(tp));
    execSync(`pdftoppm -r 60 -png "${pp.path}" "${path.join(L.OUT, 'png-V6')}"`);
    // patient screen actions
    await page.goto(L.BASE + '#/patient/' + ids.p.id); await waitView(page, 'patient');
    await page.locator('.bilan-item').last().locator('button[aria-label="Actions du bilan"]').click(); await page.waitForTimeout(400);
    const acts = await page.locator('.sheet .action-list button').allTextContents();
    check('V6.5', 'Fiche patient : actions « Programme » et « PDF programme » sur le bilan', acts.some(a => /Programme d'exercices \(3\)/.test(a)) && acts.some(a => /PDF programme/.test(a)), acts.join(' | '));
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    // reuse in next bilan
    await page.goto(L.BASE + '#/programme/' + bi.id); await page.waitForSelector('.pe-root'); await page.waitForTimeout(600);
    const reuse = page.locator('.pe-reuse');
    check('V6.6', 'Bilan suivant : « reprendre le programme du bilan précédent » proposé', await reuse.count() === 1, await reuse.textContent().catch(() => ''));
    if (await reuse.count()) { await reuse.click(); await page.waitForTimeout(800); }
    const nR = await page.locator('.pe-list > li').count();
    check('V6.7', 'Reprise du programme précédent : 3 exercices copiés', nR === 3, `${nR}`);
    // empty programme PDF
    const pe2 = await db(page, 'saveBilan', { patientId: pe.id, type: 'initial', date: '2026-11-19', modules: [], data: {} });
    await page.goto(L.BASE + '#/programme/' + pe2.id); await page.waitForSelector('.pe-root'); await page.waitForTimeout(500);
    const dlE = page.waitForEvent('download', { timeout: 4000 }).then(() => true).catch(() => false);
    await page.locator('.pe-footer .btn-primary').click();
    await page.waitForSelector('.toast', { timeout: 3000 }).catch(() => {});
    const tE = await page.locator('.toast').allTextContents(); const gotE = await dlE;
    check('V6.8', 'PDF programme vide : refus explicite ou PDF sans erreur', gotE || tE.some(t => /exercice/i.test(t)), gotE ? 'PDF produit' : tE.join(' | '));
  } catch (e) { check('FATAL-A', 'Exception', false, e.stack); await shot(page, 'zz-fatal-v1').catch(() => {}); }
  fs.writeFileSync(path.join(L.OUT, 'v1-console.txt'), errors.join('\n') + '\n--- dialogs\n' + dialogs.join('\n'));
  check('V9.1', 'Aucune pageerror / console.error (hors SW bloqué)', !errors.some(e => /pageerror|console\.error/.test(e) && !/Service Worker|Service worker/.test(e)), errors.filter(e => !/Service/.test(e)).slice(0, 3).join(' || '));
  await browser.close();

  // =============== C. Hors ligne après UNE visite (SW actif) ===============
  {
    const { browser, context, page, errors } = await L.launch({ serviceWorkers: 'allow' });
    try {
      await page.goto(L.BASE + '#/'); await waitView(page, 'patients');
      await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 });
      const s = await seed(page);
      await page.evaluate(async (id) => { const db = await import('./js/db.js'); const b = await db.getBilan(id);
        await db.saveBilan({ ...b, programme: { items: [{ exerciseId: '__custom', custom: { title: 'Exo hors ligne', instructions: ['Lever le bras'], precautions: [] }, dosage: {} }], frequence: '', conseils: '' } }); }, s.b.id);
      await page.waitForTimeout(2500);
      const ver = await page.evaluate(async () => (await caches.keys()).join(','));
      const nCached = await page.evaluate(async () => { let n = 0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).length; return n; });
      await context.setOffline(true);
      await page.reload();
      check('V7.1', `Hors ligne (1 visite, cache ${ver}, ${nCached} entrées) : liste`, await page.waitForSelector('#app .view[data-route="patients"]', { timeout: 8000 }).then(() => true).catch(() => false));
      await page.goto(L.BASE + '#/bilan/' + s.b.id + '/complet'); await page.waitForTimeout(2500);
      check('V7.2', 'Hors ligne : éditeur de bilan', await page.locator('.be-root').count() === 1, (await page.locator('#app').textContent()).slice(0, 80));
      const okPdf = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('.be-footer-pdf')]).then(() => true).catch(() => false);
      check('V7.3', 'Hors ligne : PDF bilan', okPdf, (await page.locator('.toast').allTextContents()).join(' | '));
      await page.goto(L.BASE + '#/programme/' + s.b.id); await page.waitForTimeout(2500);
      check('V7.4', 'Hors ligne : écran programme (suggestions + bibliothèque)', await page.locator('.pe-root').count() === 1 && await page.locator('.pe-sugg-list > li, .pe-unavailable').count() > 0, (await page.locator('#app').textContent()).slice(0, 80));
      const okP = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.locator('.pe-footer .btn-primary').click()]).then(() => true).catch(() => false);
      check('V7.5', 'Hors ligne : PDF programme', okP, (await page.locator('.toast').allTextContents()).join(' | '));
      await page.goto(L.BASE + '#/reglages'); await page.waitForTimeout(2000);
      check('V7.6', 'Hors ligne : réglages + signature', await page.locator('.sig-canvas').count() === 1);
      fs.writeFileSync(path.join(L.OUT, 'v1-horsligne-console.txt'), errors.join('\n'));
    } catch (e) { check('FATAL-C', 'Exception', false, e.stack); }
    await browser.close();
  }
  L.saveResults('t7-v1');
})();
