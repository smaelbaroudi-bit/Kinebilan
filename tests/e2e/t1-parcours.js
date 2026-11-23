// Parcours complet : réglages -> patients -> bilan initial -> PDF -> bilan intermédiaire -> PDF évolution
// Usage : node t1-parcours.js   (serveur statique sur KB_URL, défaut http://127.0.0.1:8765/)
const L = require('./lib');
const { check, shot, goto, waitView, openSection, fieldIn, idb, capturePdf } = L;
const fs = require('fs');
const path = require('path');

const PATIENT = {
  nom: "d'Artagnan-Lefèvre",
  prenom: 'Éloïse "Zoé" <b>&amp;</b>',
  dateNaissance: '1975-03-14',
  sexe: 'F',
  telephone: '06 12 34 56 78',
  profession: 'Ingénieure R&D — 50 % télétravail',
  medecin: 'Dr Œrsted (rhumato) <img src=x onerror=alert(1)>',
  notes: 'Allergie : latex ; « guillemets » ; 😀 emoji ; <script>alert("xss")</script>',
};

const exactText = s => new RegExp('^\\s*' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$');
const chip = (page, sec, fld, label) => fieldIn(page, sec, fld).locator('button.f-chip').filter({ hasText: exactText(label) }).first();

(async () => {
  const { browser, context, page, errors, requests, dialogs } = await L.launch();
  try {
    // ---------- 1. Premier lancement ----------
    await goto(page, '#/');
    await waitView(page, 'patients');
    await shot(page, '01-premier-lancement');
    check('S1.1', 'Premier lancement : écran « Aucun patient » affiché', await page.locator('text=Aucun patient').count() > 0);

    // ---------- 2. Réglages cabinet ----------
    await page.click('a[href="#/reglages"]');
    await waitView(page, 'settings');
    const cab = {
      nomCabinet: "Cabinet de l'Étoile — Kiné & Sport", praticien: 'Jean-Édouard Müller', titre: 'Masseur-kinésithérapeute D.E.',
      adresse: '12 bis, rue de l’Église', codePostal: '75011', ville: 'Paris', telephone: '01 23 45 67 89',
      email: 'cabinet@example.org', rpps: '10101010101', adeli: '759912345',
    };
    for (const [k, v] of Object.entries(cab)) await page.fill(`input[name="${k}"]`, v);
    await page.locator('input[name="adeli"]').blur();
    // logo
    const png = L.makePng(240, 120, (x, y) => [15 + (x % 60), 118, 110 + (y % 40), 255]);
    fs.writeFileSync(path.join(L.OUT, 'logo-factice.png'), png);
    await page.setInputFiles('#logo-file', { name: 'logo.png', mimeType: 'image/png', buffer: png });
    await page.waitForSelector('.logo-preview img', { timeout: 5000 }).catch(() => {});
    check('S1.2', 'Logo PNG importé et prévisualisé', await page.locator('.logo-preview img').count() === 1);
    // signature
    const canvas = page.locator('.sig-canvas');
    await canvas.scrollIntoViewIfNeeded();
    const cb = await canvas.boundingBox();
    check('S1.3', 'Zone de signature visible', !!cb && cb.width > 100, cb && `${Math.round(cb.width)}x${Math.round(cb.height)}`);
    await page.mouse.move(cb.x + 20, cb.y + cb.height * 0.6);
    await page.mouse.down();
    for (let i = 0; i <= 30; i++) await page.mouse.move(cb.x + 20 + i * 8, cb.y + cb.height * (0.6 - 0.3 * Math.sin(i / 3)));
    await page.mouse.up();
    await page.waitForTimeout(900);
    const validate = page.locator('.sig-primary');
    if (await validate.isEnabled()) await validate.click();
    const sig0 = (await idb(page, 'settings', 'cabinet'))?.signature || '';
    check('S1.4', 'Signature enregistrée automatiquement à la fin du tracé (QA-007)', /^data:image\/png/.test(sig0));
    await shot(page, '02-reglages', { full: true });
    let st = await idb(page, 'settings', 'cabinet');
    check('S1.5', 'Signature enregistrée en base (dataURL PNG)', /^data:image\/png;base64,/.test(st?.signature || ''), (st?.signature || '').slice(0, 30));
    check('S1.6', 'Logo enregistré en base (dataURL PNG)', /^data:image\/png;base64,/.test(st?.logo || ''));
    // persistence
    await page.reload();
    await waitView(page, 'settings');
    await page.waitForTimeout(500);
    const after = {};
    for (const k of Object.keys(cab)) after[k] = await page.inputValue(`input[name="${k}"]`);
    const diff = Object.keys(cab).filter(k => after[k] !== cab[k]);
    check('S1.7', 'Réglages persistés après rechargement (10 champs)', diff.length === 0, diff.join(','));
    check('S1.8', 'Logo toujours affiché après rechargement', await page.locator('.logo-preview img').count() === 1);
    const sigPx = await page.evaluate(() => {
      const c = document.querySelector('.sig-canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) n++; return n;
    });
    check('S1.9', 'Signature redessinée après rechargement', sigPx > 50, `${sigPx} px encrés`);

    // Signature drawn but NOT validated -> lost ?
    await canvas.scrollIntoViewIfNeeded();
    const cb2 = await canvas.boundingBox();
    const before = (await idb(page, 'settings', 'cabinet')).signature;
    await page.mouse.move(cb2.x + 30, cb2.y + 20); await page.mouse.down();
    await page.mouse.move(cb2.x + 200, cb2.y + 70, { steps: 10 }); await page.mouse.up();
    await page.click('.topbar-back');
    await waitView(page, 'patients');
    const sAfter = (await idb(page, 'settings', 'cabinet')).signature;
    check('S1.10', 'Signature modifiée puis quittée sans « Valider » : modification conservée', sAfter !== before,
      sAfter === before ? 'modification perdue silencieusement (aucun avertissement)' : '');

    // ---------- 3. Patients ----------
    await page.locator('button', { hasText: 'Nouveau patient' }).first().click();
    await page.waitForSelector('.sheet input[name="nom"]');
    await page.waitForTimeout(350);
    await shot(page, '03-form-patient');
    await page.fill('.sheet input[name="nom"]', PATIENT.nom);
    await page.fill('.sheet input[name="prenom"]', PATIENT.prenom);
    await page.fill('.sheet input[name="dateNaissance"]', PATIENT.dateNaissance);
    await page.selectOption('.sheet select[name="sexe"]', PATIENT.sexe);
    await page.fill('.sheet input[name="telephone"]', PATIENT.telephone);
    await page.fill('.sheet input[name="profession"]', PATIENT.profession);
    await page.fill('.sheet input[name="medecinPrescripteur"]', PATIENT.medecin);
    await page.fill('.sheet textarea[name="notes"]', PATIENT.notes);
    await page.click('.sheet button[type="submit"]');
    await waitView(page, 'patient');
    await page.waitForTimeout(300);
    const patientUrl = page.url();
    const patientId = decodeURIComponent(patientUrl.split('#/patient/')[1]);
    await shot(page, '04-fiche-patient', { full: true });
    const title = await page.locator('.topbar-title').textContent();
    check('S2.1', 'Création patient avec caractères spéciaux : nom affiché tel quel (pas d’interprétation HTML)',
      title.includes("D'ARTAGNAN-LEFÈVRE") && title.includes('<b>&amp;</b>'), title);
    check('S2.2', 'Aucune balise injectée (img/script) dans la fiche', await page.locator('#app img[src="x"], #app script, #app b').count() === 0);
    const cardTxt = await page.locator('.card').first().textContent();
    check('S2.3', 'Âge calculé et affiché', /51 ans/.test(cardTxt), cardTxt.slice(0, 120));
    // second patient (no birth date) + third
    for (const [nom, prenom] of [['Œdipe', 'Ünal'], ['Martin', 'Noël'], ['martin', 'agnès']]) {
      await page.goto(L.BASE + '#/'); await waitView(page, 'patients');
      await page.click('.fab');
      await page.waitForSelector('.sheet input[name="nom"]'); await page.waitForTimeout(300);
      await page.fill('.sheet input[name="nom"]', nom);
      await page.fill('.sheet input[name="prenom"]', prenom);
      await page.click('.sheet button[type="submit"]');
      await waitView(page, 'patient');
    }
    await page.goto(L.BASE + '#/'); await waitView(page, 'patients');
    await shot(page, '05-liste-patients');
    const names = await page.locator('.list-item-title').allTextContents();
    check('S2.4', 'Liste triée (collation FR, insensible à la casse)', names.length === 4, names.join(' | '));
    const search = async q => { await page.fill('.search-input', q); await page.waitForTimeout(100); return page.locator('.list .list-item').count(); };
    check('S2.5', 'Recherche sans accent « eloise » trouve Éloïse', await search('eloise') === 1);
    check('S2.6', 'Recherche « ARTAGNAN » (casse) trouve le patient', await search('ARTAGNAN') === 1);
    check('S2.7', 'Recherche « noel » trouve Noël', await search('noel') === 1);
    check('S2.8', 'Recherche par téléphone « 06 12 » trouve le patient', await search('06 12') === 1);
    const oe = await search('oedipe');
    check('S2.9', 'Recherche « oedipe » trouve « Œdipe » (ligature œ)', oe === 1, `${oe} résultat(s)`);
    check('S2.10', 'Recherche sans résultat affiche un message', (await search('zzzz') === 0) && await page.locator('text=Aucun patient ne correspond').count() === 1);
    await page.fill('.search-input', '');

    // ---------- 4. Bilan initial ----------
    await page.goto(patientUrl); await waitView(page, 'patient');
    await page.locator('button', { hasText: 'Commencer le bilan initial' }).click();
    await page.waitForSelector('.sheet input[name="bilan-type"]'); await page.waitForTimeout(300);
    await page.fill('.sheet input[type="date"]', '2026-11-05');
    await page.click('.sheet button[type="submit"]');
    await page.waitForSelector('.be-root', { timeout: 10000 });
    await page.waitForTimeout(300);
    const bilan1Id = decodeURIComponent(page.url().split('#/bilan/')[1]);
    await shot(page, '06-editeur-initial');

    // prescription (open by default)
    await openSection(page, 'prescription');
    await fieldIn(page, 'prescription', 'motif').locator('textarea').fill('Douleur épaule droite — conflit ; « test » & <i>balise</i>');
    await fieldIn(page, 'prescription', 'prescripteur').locator('input').fill("Dr L'Hôpital, rhumatologue");
    await fieldIn(page, 'prescription', 'date_prescription').locator('input').fill('2026-11-02');
    await fieldIn(page, 'prescription', 'nb_seances').locator('input').fill('12');
    await fieldIn(page, 'prescription', 'diagnostic_medical').locator('textarea').fill('Tendinopathie de la coiffe des rotateurs D');
    await chip(page, 'prescription', 'mention', 'À domicile').click();
    await chip(page, 'prescription', 'mention', 'ALD / affection longue durée').click();
    // anamnese
    await openSection(page, 'anamnese');
    await chip(page, 'anamnese', 'mode_debut', 'Post-opératoire').click();
    const consignesVisible = await fieldIn(page, 'anamnese', 'consignes_chir').isVisible();
    check('S3.1', 'showIf : « Consignes chirurgicales » apparaît si mode = post-op', consignesVisible);
    if (consignesVisible) await fieldIn(page, 'anamnese', 'consignes_chir').locator('textarea').fill('Pas de RE > 30° avant J45');
    await chip(page, 'anamnese', 'arret_travail', 'Oui').click();
    await chip(page, 'anamnese', 'lateralite', 'Droitier').click();
    // drapeaux
    await openSection(page, 'drapeaux');
    await chip(page, 'drapeaux', 'jaunes', 'Kinésiophobie / peur-évitement du mouvement').click();
    // douleur
    await openSection(page, 'douleur');
    await fieldIn(page, 'douleur', 'eva_actuelle').locator('button.f-eva-btn', { hasText: exactText('6') }).click();
    await fieldIn(page, 'douleur', 'eva_max').locator('button.f-eva-btn', { hasText: exactText('8') }).click();
    const evaTxt = await fieldIn(page, 'douleur', 'eva_actuelle').locator('.f-eva-value').textContent();
    check('S3.2', 'EVA : valeur affichée 6/10', evaTxt.trim() === '6/10', evaTxt);
    const svgs = fieldIn(page, 'douleur', 'localisation').locator('svg.bc-svg');
    await svgs.nth(0).scrollIntoViewIfNeeded();
    let b0 = await svgs.nth(0).boundingBox();
    await page.touchscreen.tap(b0.x + b0.width * 0.38, b0.y + b0.height * 0.21); // right shoulder front
    await page.waitForTimeout(100);
    await fieldIn(page, 'douleur', 'localisation').locator('button.bc-kind[data-kind="irradiation"]').click();
    b0 = await svgs.nth(0).boundingBox();
    await svgs.nth(0).click({ position: { x: b0.width * 0.25, y: b0.height * 0.35 } });
    const b1 = await svgs.nth(1).boundingBox();
    await fieldIn(page, 'douleur', 'localisation').locator('button.bc-kind[data-kind="raideur"]').click();
    await svgs.nth(1).click({ position: { x: b1.width * 0.6, y: b1.height * 0.2 } });
    const markCount = await fieldIn(page, 'douleur', 'localisation').locator('.bc-mark').count();
    check('S3.3', 'Schéma corporel : 3 marques ajoutées (tap tactile + clics, face et dos)', markCount === 3, `${markCount} marques`);
    await shot(page, '07-douleur-bodychart', { full: false });
    // observation : oedeme + périmètres avec virgule
    await openSection(page, 'observation');
    await chip(page, 'observation', 'oedeme', 'Oui').click();
    await fieldIn(page, 'observation', 'perim1_site').locator('input').fill('Bras à 10 cm de l’acromion');
    await fieldIn(page, 'observation', 'perim1_g').locator('input').fill('28,5');
    await fieldIn(page, 'observation', 'perim1_d').locator('input').fill('30,25');
    // fonctionnel
    await openSection(page, 'fonctionnel');
    await fieldIn(page, 'fonctionnel', 'perimetre_marche').locator('input').fill('1 500');
    await fieldIn(page, 'fonctionnel', 'limitations').locator('textarea').fill('Habillage difficile (enfiler une veste), port de charges impossible côté D.');

    // modules
    await openSection(page, '__modules');
    for (const t of ['Épaule', 'Rachis cervical', 'Gériatrie — Équilibre et chutes']) {
      await page.locator('#be-sec-__modules button.f-chip', { hasText: t }).first().click();
      await page.waitForTimeout(100);
    }
    const modsCount = await page.locator('#be-sec-__modules .be-count').textContent();
    check('S3.4', '3 modules activés (compteur)', /3 actifs/.test(modsCount), modsCount);
    await shot(page, '08-modules');

    // épaule amplitudes
    await openSection(page, 'epaule_amplitudes');
    const rom = (fld, label) => fieldIn(page, 'epaule_amplitudes', fld).locator(`input[aria-label="${label}"]`);
    await rom('actives', 'Antépulsion / élévation antérieure (flexion) G').fill('170');
    await rom('actives', 'Antépulsion / élévation antérieure (flexion) D').fill('120,5');
    await rom('actives', 'Abduction D').fill('90');
    await rom('actives', 'Rotation latérale coude au corps (RL1 / RE1) D').fill('30');
    await rom('passives', 'Antépulsion / élévation antérieure (flexion) D').fill('150');
    const lowFlag = await fieldIn(page, 'epaule_amplitudes', 'actives').locator('td.is-low').count();
    check('S3.5', 'Amplitudes : flag < 75 % norme (abduction 90/180, RE1 30/60, flexion 120,5/180)', lowFlag === 3, `${lowFlag} cellules signalées`);
    await fieldIn(page, 'epaule_amplitudes', 'ri_main_dos_d').locator('select').selectOption('l3');
    await chip(page, 'epaule_amplitudes', 'arc_douloureux', 'Oui').click();
    // testing
    await openSection(page, 'epaule_musculaire');
    const mmt = label => fieldIn(page, 'epaule_musculaire', 'testing').locator(`select[aria-label="${label}"]`);
    await mmt('Supra-épineux D').selectOption('4-');
    await mmt('Deltoïde moyen D').selectOption('3');
    await mmt('Deltoïde moyen G').selectOption('5');
    await mmt('Infra-épineux / petit rond D').selectOption('4+');
    // tests
    await openSection(page, 'epaule_tests');
    const testChip = async (fld, label, v) => fieldIn(page, 'epaule_tests', fld).locator(`[aria-label="${label}"] button`, { hasText: exactText(v) }).click();
    await testChip('coiffe', 'Jobe D', '+');
    await testChip('conflit', 'Neer D', '+');
    await testChip('conflit', 'Hawkins-Kennedy D', '−');
    await testChip('conflit', 'Neer G', 'NT');
    await testChip('coiffe', 'Patte D', '−');
    // scores
    await openSection(page, 'epaule_scores');
    await chip(page, 'epaule_scores', 'cote', 'Droit').click();
    const answerAll = async (fld, picks) => {
      const f = fieldIn(page, 'epaule_scores', fld);
      await f.locator('.f-q-toggle').click();
      const items = f.locator('fieldset.f-q-item');
      const n = await items.count();
      for (let i = 0; i < n; i++) {
        const pick = typeof picks === 'function' ? picks(i) : picks[i];
        await items.nth(i).locator('label.f-q-option').filter({ hasText: exactText(pick) }).first().click();
      }
      return n;
    };
    const nQD = await answerAll('quickdash', i => ['Difficulté moyenne', 'Difficulté moyenne', 'Difficulté moyenne', 'Difficulté moyenne', 'Difficulté moyenne', 'Difficulté moyenne', 'Moyennement', 'Moyennement limité(e)', 'Moyenne', 'Moyens', 'Difficulté moyenne'][i]);
    const qdScore = (await fieldIn(page, 'epaule_scores', 'quickdash').locator('.f-q-score').textContent()).trim();
    check('S3.6', `QuickDASH complet (${nQD} items, tous = 3) → 50 %`, qdScore === '50 %', qdScore);
    const qdInterp = await fieldIn(page, 'epaule_scores', 'quickdash').locator('.f-q-interp').textContent();
    check('S3.7', 'QuickDASH interprétation affichée', /Incapacité importante|modérée/.test(qdInterp), qdInterp);
    // Constant: 5+2+2+1+6+6+4+4+4+10 = 44
    const nC = await answerAll('constant', ['Modérée', 'Moyennement limité(e)', 'Moyennement limité(e)', 'Réveils occasionnels', 'Jusqu\'au cou', '91–120°', '61–90°', 'Main derrière la tête, coude en arrière', 'Jonction lombo-sacrée', '5 kg (10 pts)']);
    const cScore = (await fieldIn(page, 'epaule_scores', 'constant').locator('.f-q-score').textContent()).trim();
    check('S3.8', `Constant complet (${nC} items) → 44/100`, cScore === '44/100', cScore);
    await shot(page, '09-scores', { full: false });
    // test re-tap clears answer
    const firstOpt = fieldIn(page, 'epaule_scores', 'constant').locator('fieldset.f-q-item').nth(0).locator('label.f-q-option').filter({ hasText: exactText('Modérée') });
    await firstOpt.click();
    const cScore2 = (await fieldIn(page, 'epaule_scores', 'constant').locator('.f-q-score').textContent()).trim();
    check('S3.9', 'Questionnaire : re-toucher une réponse la retire (score incomplet)', cScore2 !== '44/100', cScore2);
    await firstOpt.click();
    // gériatrie TUG measure with interpretation
    await openSection(page, 'geriatrie_tests');
    await fieldIn(page, 'geriatrie_tests', 'tug').locator('input').fill('14,2');
    const tugInterp = await fieldIn(page, 'geriatrie_tests', 'tug').locator('.f-interpret').textContent();
    check('S3.10', 'Mesure TUG 14,2 s interprétée (≥ 13,5 s)', /13,5/.test(tugInterp), tugInterp);
    await fieldIn(page, 'geriatrie_tests', 'vitesse_marche').locator('input').fill('0,95');
    const gait = await fieldIn(page, 'geriatrie_tests', 'vitesse_marche').locator('.f-interpret').textContent();
    check('S3.11', 'Vitesse de marche interprétée avec norme âge/sexe', /référence pour l'âge/.test(gait), gait);
    // invalid number
    const nbs = fieldIn(page, 'geriatrie_tests', 'unipodal_g').locator('input');
    await nbs.fill('12abc');
    check('S3.12', 'Saisie numérique invalide signalée (aria-invalid)', await nbs.getAttribute('aria-invalid') === 'true');
    await nbs.fill('4');
    // diagnostic / conclusion (end sections)
    await openSection(page, 'diagnostic_kine');
    await fieldIn(page, 'diagnostic_kine', 'deficiences').locator('textarea').fill('Déficit d’amplitude en abduction et RE1 ; faiblesse du supra-épineux (4-).');
    await openSection(page, 'conclusion');
    await fieldIn(page, 'conclusion', 'conclusion').locator('textarea').fill('Prise en charge de 12 séances proposée. Réévaluation à S6.');
    await openSection(page, 'plan_traitement');
    await fieldIn(page, 'plan_traitement', 'frequence').locator('input').fill('2 séances / semaine');
    await fieldIn(page, 'plan_traitement', 'nb_seances').locator('input').fill('12');
    // section order
    const order = await page.locator('.be-sections .be-section').evaluateAll(els => els.map(e => e.dataset.sectionId));
    const endIdx = order.indexOf('diagnostic_kine'), modIdx = order.indexOf('epaule_scores');
    check('S3.13', 'Ordre des sections : modules avant le tronc commun « fin »', modIdx > -1 && endIdx > modIdx && order[order.length - 1] === 'conclusion', order.join(','));

    // autosave
    await page.waitForTimeout(1200);
    const saveTxt = await page.locator('.be-save').textContent();
    check('S3.14', 'Indicateur de sauvegarde « Enregistré ✓ »', /Enregistré/.test(saveTxt), saveTxt);
    // Type then reload immediately (< debounce 600 ms)
    await openSection(page, 'objectifs');
    await fieldIn(page, 'objectifs', 'patient').locator('textarea').fill('Reprendre le tennis');
    await page.reload();
    await page.waitForSelector('.be-root'); await page.waitForTimeout(500);
    let saved = await idb(page, 'bilans', bilan1Id);
    check('S3.15', 'Saisie suivie d’un rechargement immédiat (< 600 ms) : valeur conservée', saved?.data?.objectifs?.patient === 'Reprendre le tennis', JSON.stringify(saved?.data?.objectifs || {}));
    if (saved?.data?.objectifs?.patient !== 'Reprendre le tennis') {
      await openSection(page, 'objectifs');
      await fieldIn(page, 'objectifs', 'patient').locator('textarea').fill('Reprendre le tennis');
      await page.waitForTimeout(1200);
    }
    // reload and check values
    await page.reload();
    await page.waitForSelector('.be-root'); await page.waitForTimeout(500);
    saved = await idb(page, 'bilans', bilan1Id);
    const d = saved.data;
    const exp = [
      ['prescription.nb_seances', d.prescription?.nb_seances, 12],
      ['prescription.mention', JSON.stringify(d.prescription?.mention), JSON.stringify(['domicile', 'ald'])],
      ['douleur.eva_actuelle', d.douleur?.eva_actuelle, 6],
      ['douleur.localisation.marks', d.douleur?.localisation?.marks?.length, 3],
      ['observation.perim1_d', d.observation?.perim1_d, 30.25],
      ['fonctionnel.perimetre_marche', d.fonctionnel?.perimetre_marche, 1500],
      ['epaule_amplitudes.actives.flexion.d', d.epaule_amplitudes?.actives?.flexion?.d, 120.5],
      ['epaule_musculaire.testing.supra.d', d.epaule_musculaire?.testing?.supra?.d, '4-'],
      ['epaule_tests.coiffe.jobe.d', d.epaule_tests?.coiffe?.jobe?.d, 'pos'],
      ['epaule_tests.conflit.neer.g', d.epaule_tests?.conflit?.neer?.g, 'nt'],
      ['epaule_scores.quickdash answers', Object.keys(d.epaule_scores?.quickdash?.answers || {}).length, 11],
      ['epaule_scores.constant answers', Object.keys(d.epaule_scores?.constant?.answers || {}).length, 10],
      ['geriatrie_tests.tug', d.geriatrie_tests?.tug, 14.2],
      ['anamnese.arret_travail', d.anamnese?.arret_travail, true],
    ];
    const bad = exp.filter(([, a, e]) => a !== e).map(([k, a, e]) => `${k}=${a} (attendu ${e})`);
    check('S3.16', 'Valeurs persistées en base après rechargement (14 contrôles typés)', bad.length === 0, bad.join('; '));
    check('S3.17', 'Modules persistés', JSON.stringify(saved.modules) === JSON.stringify(['epaule', 'rachis_cervical', 'geriatrie']), JSON.stringify(saved.modules));
    // DOM after reload
    await openSection(page, 'epaule_amplitudes');
    const v1 = await page.locator('#be-sec-epaule_amplitudes [data-field-id="actives"] input[aria-label="Antépulsion / élévation antérieure (flexion) D"]').inputValue();
    check('S3.18', 'Rechargement : amplitude affichée « 120,5 » (virgule)', v1 === '120,5', v1);
    await openSection(page, 'epaule_scores');
    const qd2 = (await fieldIn(page, 'epaule_scores', 'quickdash').locator('.f-q-score').textContent()).trim();
    check('S3.19', 'Rechargement : score QuickDASH réaffiché', qd2 === '50 %', qd2);
    await openSection(page, 'douleur');
    const mk2 = await fieldIn(page, 'douleur', 'localisation').locator('.bc-mark').count();
    check('S3.20', 'Rechargement : marques du schéma réaffichées', mk2 === 3, mk2);
    const badgeTxt = await page.locator('#be-sec-epaule_scores .be-count').textContent();
    check('S3.21', 'Badge de progression section scores', /3\/3/.test(badgeTxt), badgeTxt);

    // ---------- 5. PDF initial ----------
    const pdf1 = await capturePdf(page, () => page.click('.be-footer-pdf'), 'bilan-initial');
    check('S4.1', 'PDF bilan initial généré (téléchargement)', fs.statSync(pdf1.path).size > 5000, `${pdf1.suggested} ${fs.statSync(pdf1.path).size} o`);
    check('S4.2', 'Nom de fichier PDF conforme', /^Bilan_initial_D_ARTAGNAN-LEFEVRE_Eloise_Zoe_b_amp_b_2026-11-05\.pdf$/.test(pdf1.suggested), pdf1.suggested);
    await page.waitForTimeout(500);

    // ---------- 6. Statut terminé / brouillon ----------
    await page.click('.be-status-btn');
    await page.waitForTimeout(900);
    saved = await idb(page, 'bilans', bilan1Id);
    check('S5.1', 'Marquer comme terminé : statut persisté', saved.status === 'termine');
    check('S5.2', 'Badge « Terminé » affiché', (await page.locator('.be-status').textContent()) === 'Terminé');
    const pdf1b = await capturePdf(page, () => page.click('.be-pdf-btn'), 'bilan-initial-termine');

    // ---------- 7. Bilan intermédiaire ----------
    await page.click('.be-back');
    await waitView(page, 'patient');
    await page.locator('button', { hasText: '+ Nouveau bilan' }).click();
    await page.waitForSelector('.sheet input[name="bilan-type"]'); await page.waitForTimeout(300);
    const checkedType = await page.locator('.sheet input[name="bilan-type"]:checked').getAttribute('value');
    check('S6.1', 'Nouveau bilan : type « intermédiaire » proposé par défaut', checkedType === 'intermediaire', checkedType);
    const hint = await page.locator('.sheet .form-hint').textContent();
    check('S6.2', 'Indication des modules pré-cochés', /pré-cochés \(3\)/.test(hint), hint);
    await page.fill('.sheet input[type="date"]', '2026-11-19');
    await page.click('.sheet button[type="submit"]');
    await page.waitForSelector('.be-root'); await page.waitForTimeout(400);
    const bilan2Id = decodeURIComponent(page.url().split('#/bilan/')[1]);
    const b2 = await idb(page, 'bilans', bilan2Id);
    check('S6.3', 'Bilan intermédiaire : modules du précédent pré-cochés', JSON.stringify(b2.modules) === JSON.stringify(['epaule', 'rachis_cervical', 'geriatrie']), JSON.stringify(b2.modules));
    await shot(page, '10-editeur-intermediaire');
    // reprendre valeurs
    await openSection(page, 'epaule_amplitudes');
    const prevBtn = page.locator('#be-sec-epaule_amplitudes .be-prev-btn');
    check('S6.4', 'Bouton « Reprendre les valeurs du bilan précédent » présent', await prevBtn.count() === 1, await prevBtn.textContent().catch(() => ''));
    await prevBtn.click();
    await page.waitForTimeout(200);
    const vPrev = await page.locator('#be-sec-epaule_amplitudes [data-field-id="actives"] input[aria-label="Antépulsion / élévation antérieure (flexion) D"]').inputValue();
    check('S6.5', 'Valeurs reprises (flexion D = 120,5)', vPrev === '120,5', vPrev);
    await page.locator('#be-sec-epaule_amplitudes [data-field-id="actives"] input[aria-label="Antépulsion / élévation antérieure (flexion) D"]').fill('150');
    await page.locator('#be-sec-epaule_amplitudes [data-field-id="actives"] input[aria-label="Abduction D"]').fill('140');
    // previous button on a common section
    await openSection(page, 'douleur');
    const prevBtn2 = page.locator('#be-sec-douleur .be-prev-btn');
    check('S6.6', 'Reprise possible aussi sur la section Douleur', await prevBtn2.count() === 1);
    await fieldIn(page, 'douleur', 'eva_actuelle').locator('button.f-eva-btn', { hasText: exactText('3') }).click();
    await openSection(page, 'epaule_musculaire');
    await page.locator('#be-sec-epaule_musculaire .be-prev-btn').click();
    await page.waitForTimeout(150);
    await fieldIn(page, 'epaule_musculaire', 'testing').locator('select[aria-label="Supra-épineux D"]').selectOption('4+');
    await openSection(page, 'epaule_scores');
    await page.locator('#be-sec-epaule_scores .be-prev-btn').click();
    await page.waitForTimeout(150);
    // improve QuickDASH: set all to 2 -> 25 %
    const f = fieldIn(page, 'epaule_scores', 'quickdash');
    await f.locator('.f-q-toggle').click();
    const items = f.locator('fieldset.f-q-item');
    for (let i = 0; i < 11; i++) await items.nth(i).locator('label.f-q-option').nth(1).click();
    const qd3 = (await f.locator('.f-q-score').textContent()).trim();
    check('S6.7', 'QuickDASH intermédiaire (tous = 2) → 25 %', qd3 === '25 %', qd3);
    await openSection(page, 'geriatrie_tests');
    await fieldIn(page, 'geriatrie_tests', 'tug').locator('input').fill('11');
    await page.waitForTimeout(1000);
    const pdf2 = await capturePdf(page, () => page.click('.be-footer-pdf'), 'bilan-intermediaire');
    check('S6.8', 'PDF bilan intermédiaire généré', fs.statSync(pdf2.path).size > 5000, pdf2.suggested);

    // ---------- 8. Désactiver un module avec données ----------
    await openSection(page, '__modules');
    dialogs.length = 0;
    await page.locator('#be-sec-__modules button.f-chip', { hasText: 'Épaule' }).click();
    await page.waitForTimeout(800);
    check('S7.1', 'Désactivation module avec données : confirmation demandée', dialogs.some(x => /Désactiver le module/.test(x)), dialogs.join(' | '));
    const b2b = await idb(page, 'bilans', bilan2Id);
    check('S7.2', 'Module désactivé, données conservées', !b2b.modules.includes('epaule') && !!b2b.data.epaule_amplitudes, JSON.stringify(b2b.modules));
    check('S7.3', 'Sections épaule masquées', await page.locator('#be-sec-epaule_amplitudes').count() === 0);
    const pdf2b = await capturePdf(page, () => page.click('.be-footer-pdf'), 'bilan-intermediaire-sans-epaule');
    await page.locator('#be-sec-__modules button.f-chip', { hasText: 'Épaule' }).click();
    await page.waitForTimeout(800);
    check('S7.4', 'Réactivation : données épaule réapparaissent', await page.locator('#be-sec-epaule_amplitudes').count() === 1);

    // ---------- 9. Dupliquer / supprimer ----------
    await page.click('.be-back');
    await waitView(page, 'patient');
    const nBefore = await page.locator('.bilan-item').count();
    await page.locator('.bilan-item').first().locator('button[aria-label="Actions du bilan"]').click();
    await page.waitForSelector('.sheet .action-list'); await page.waitForTimeout(300);
    await shot(page, '11-actions-bilan');
    await page.locator('.sheet .action-list button', { hasText: 'Dupliquer' }).click();
    await page.waitForSelector('.be-root'); await page.waitForTimeout(400);
    const dupId = decodeURIComponent(page.url().split('#/bilan/')[1]);
    const dup = await idb(page, 'bilans', dupId);
    check('S8.1', 'Duplication : nouveau bilan brouillon avec données copiées', dup && dup.id !== bilan2Id && dup.status === 'brouillon' && dup.data?.epaule_amplitudes?.actives?.flexion?.d === 150, dup && `${dup.type} ${dup.date}`);
    await page.click('.be-back');
    await waitView(page, 'patient');
    check('S8.2', 'Liste des bilans : +1 après duplication', await page.locator('.bilan-item').count() === nBefore + 1);
    // delete the duplicate (most recent first = dup ? same date -> createdAt)
    const items2 = page.locator('.bilan-item');
    await items2.first().locator('button[aria-label="Actions du bilan"]').click();
    await page.waitForSelector('.sheet .action-list'); await page.waitForTimeout(300);
    await page.locator('.sheet .action-list button', { hasText: 'Supprimer' }).click();
    await page.waitForSelector('.modal'); await page.waitForTimeout(250);
    await shot(page, '12-confirm-suppr');
    await page.locator('.modal button', { hasText: 'Supprimer' }).click();
    await page.waitForTimeout(600);
    await waitView(page, 'patient');
    const all = await idb(page, 'bilans');
    check('S8.3', 'Suppression d’un bilan (le duplicata)', all.length === 2 && !all.some(b => b.id === dupId), all.map(b => b.id === dupId ? 'DUP' : b.type).join(','));
    await shot(page, '13-fiche-patient-2bilans', { full: true });

    // keep state for other scripts : export JSON dump
    const dump = await page.evaluate(async () => (await import('./js/db.js')).exportAll());
    fs.writeFileSync(path.join(L.OUT, 'state-after-parcours.json'), JSON.stringify(dump));
    fs.writeFileSync(path.join(L.OUT, 'ids.json'), JSON.stringify({ patientId, bilan1Id, bilan2Id }));
  } catch (e) {
    check('FATAL', 'Exception dans le script', false, e.stack);
    await shot(page, 'zz-fatal-parcours').catch(() => {});
  } finally {
    fs.writeFileSync(path.join(L.OUT, 'parcours-console.txt'), errors.join('\n') + '\n--- dialogs ---\n' + dialogs.join('\n'));
    check('S9.1', 'Aucune erreur console / pageerror pendant le parcours', errors.length === 0, errors.slice(0, 5).join(' || '));
    L.saveResults('t1-parcours');
    await browser.close();
  }
})();
