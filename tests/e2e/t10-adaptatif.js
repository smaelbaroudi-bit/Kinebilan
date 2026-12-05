// V1.1 — Éditeur guidé (#/bilan/:id) : orientation Épaule › tendinopathie › D, raccourcis, essentiel,
// changement d'orientation sans perte de données, vue complète, PDF ; compte les touchers / saisies d'un bilan
// épaule-tendinopathie typique ; captures 360×740 de chaque étape dans tests/e2e/captures-v1.1/.
// Usage : node t10-adaptatif.js   (serveur statique sur KB_URL, défaut http://127.0.0.1:8765/ — voir run-all.sh)
const L = require('./lib');
const { check, goto, waitView, idb, capturePdf, audit } = L;
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const CAP = path.join(__dirname, 'captures-v1.1');
fs.mkdirSync(CAP, { recursive: true });
const exact = s => new RegExp('^\\s*' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$');
const pdfText = p => { try { return execSync(`pdftotext -layout "${p}" -`).toString(); } catch { return ''; } };

// ---------- touch counter ----------
let phase = 'hors bilan';
const counts = {};
const count = (kind) => { counts[phase] = counts[phase] || { touchers: 0, saisies: 0 }; counts[phase][kind]++; };
async function tap(loc) { await loc.scrollIntoViewIfNeeded(); await loc.click(); count('touchers'); }
async function type(loc, text) { await loc.scrollIntoViewIfNeeded(); await loc.click(); count('touchers'); await loc.fill(text); count('saisies'); }
async function pick(loc, value) { await loc.scrollIntoViewIfNeeded(); await loc.selectOption(value); count('touchers'); count('touchers'); }

const block = (page, sid) => page.locator(`.ba-block[data-section-id="${sid}"]`);
const blockId = (page, bid) => page.locator(`.ba-block[data-block-id="${bid}"]`);
const fieldOf = (page, sid, fid) => block(page, sid).locator(`[data-field-id="${fid}"]`);
const chipOf = (page, sid, fid, label) => fieldOf(page, sid, fid).locator('button.f-chip').filter({ hasText: exact(label) }).first();
const getBilan = (page, id) => idb(page, 'bilans', id);

async function capture(page, name) {
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(CAP, name + '.png') });
  await page.screenshot({ path: path.join(L.OUT, 't10-' + name + '-page.png'), fullPage: true });
}
async function stepAudit(page, label) {
  const a = await audit(page);
  check(`A9.${label}`, `Étape « ${label} » à 360 px : pas de défilement horizontal`, !a.overflow && !a.wide.length, a.wide.slice(0, 5).join(', '));
  const small = a.small.filter(s => !/f-help-btn|be-alert-link|be-count/.test(s));
  check(`A9.${label}.t`, `Étape « ${label} » : cibles tactiles ≥ 44 px`, small.length === 0, small.slice(0, 6).join(' | '));
}

(async () => {
  const { browser, page, errors, dialogs } = await L.launch({ viewport: { width: 360, height: 740 } });
  let bilanId;
  try {
    // ---------- patient ----------
    await goto(page, '#/');
    await waitView(page, 'patients');
    await page.evaluate(async () => (await import('./js/db.js')).saveSettings({ nomCabinet: 'Cabinet Test', praticien: 'J. Kiné', ville: 'Lyon' }));
    await page.locator('button', { hasText: 'Nouveau patient' }).first().click();
    await page.waitForSelector('.sheet input[name="nom"]'); await page.waitForTimeout(300);
    await page.fill('.sheet input[name="nom"]', 'Bernard');
    await page.fill('.sheet input[name="prenom"]', 'Hélène');
    await page.fill('.sheet input[name="dateNaissance"]', '1968-06-21');
    await page.fill('.sheet input[name="profession"]', 'Peintre en bâtiment');
    await page.fill('.sheet input[name="medecinPrescripteur"]', 'Dr Lemoine');
    await page.click('.sheet button[type="submit"]');
    await waitView(page, 'patient');

    // ---------- bilan (counting starts) ----------
    phase = '0. Création du bilan';
    await tap(page.locator('button', { hasText: 'Commencer le bilan initial' }));
    await page.waitForSelector('.sheet input[name="bilan-type"]'); await page.waitForTimeout(300);
    await tap(page.locator('.sheet button[type="submit"]'));
    await page.waitForSelector('.ba-root', { timeout: 10000 }); await page.waitForTimeout(400);
    bilanId = decodeURIComponent(page.url().split('#/bilan/')[1].split('/')[0]);
    check('G1.1', 'Nouveau bilan : ouverture dans la vue guidée (#/bilan/:id)', await page.locator('.ba-root .ba-stepper .ba-step').count() === 4);
    check('G1.2', 'Étape 1 affichée avec le choix de la zone', await page.locator('.ba-pick[data-level="zone"]').count() === 1);
    await capture(page, '01-etape1-zone');
    await stepAudit(page, 'zone');

    // ---------- step 1: orientation ----------
    phase = '1. Motif et orientation';
    for (const [lvl, v] of [['zone', 'membre_sup'], ['articulation', 'epaule'], ['profil', 'epaule_tendinopathie'], ['cote', 'd']]) {
      const c = page.locator(`.ba-pick[data-level="${lvl}"] .ba-choice[data-value="${v}"]`);
      await c.waitFor({ timeout: 5000 });
      if (lvl === 'profil') { await capture(page, '02-etape1-profil'); check('G1.3', 'Profil : « Je ne sais pas encore » proposé', await page.locator('.ba-choice[data-value="inconnu"]').count() === 1); }
      await tap(c);
      await page.waitForTimeout(200);
    }
    check('G1.4', 'Orientation complète : sélecteur refermé', await page.locator('.ba-pick').count() === 0);
    const crumbs = (await page.locator('.ba-crumbs').first().innerText()).replace(/\s+/g, ' ');
    check('G1.5', 'Fil d’Ariane « Membre supérieur › Épaule › Tendinopathie… (D) ✎ »', /Membre supérieur › Épaule › Tendinopathie.*\(D\).*✎/.test(crumbs), crumbs);
    await page.waitForTimeout(800);
    let b = await getBilan(page, bilanId);
    check('G1.6', 'Orientation enregistrée et module Épaule activé', b.orientation?.articulation === 'epaule' && b.orientation?.profil === 'epaule_tendinopathie' && b.orientation?.cote === 'd' && JSON.stringify(b.modules) === '["epaule"]', JSON.stringify({ o: b.orientation, m: b.modules }));
    check('G1.7', 'Pré-remplissage : prescripteur et profession depuis la fiche patient', b.data?.prescription?.prescripteur === 'Dr Lemoine' && b.data?.anamnese?.profession === 'Peintre en bâtiment', JSON.stringify([b.data?.prescription, b.data?.anamnese]));
    check('G1.6b', 'Bloc « Prescription » : motifs en puces, pas de texte libre par défaut', await fieldOf(page, 'prescription', 'motifs').count() === 1 && await fieldOf(page, 'prescription', 'motif').count() === 0);
    await tap(chipOf(page, 'prescription', 'motifs', 'Douleur'));
    await type(fieldOf(page, 'prescription', 'diagnostic_medical').locator('textarea'), 'Tendinopathie du supra-épineux D');
    await type(fieldOf(page, 'prescription', 'nb_seances').locator('input'), '12');
    // focus kept while typing (no re-render of the plan after a value change)
    await fieldOf(page, 'prescription', 'diagnostic_medical').locator('textarea').click();
    await page.keyboard.type(' (échographie)', { delay: 10 });
    await page.waitForTimeout(900);
    const focusOk = await page.evaluate(() => document.activeElement?.closest('[data-field-id]')?.dataset.fieldId);
    check('G1.8', 'Saisie : le focus reste dans le champ (pas de reconstruction du plan)', focusOk === 'diagnostic_medical', focusOk);
    await tap(chipOf(page, 'anamnese', 'mode_debut', 'Progressif / insidieux'));
    await tap(fieldOf(page, 'anamnese', 'anciennete').locator('button.f-chip').filter({ hasText: /^Plus de 3 mois/ }));
    const nEss = await page.evaluate(async (id) => {
      const A = await import('./js/schema/adaptive.js');
      const b = await (await import('./js/db.js')).getBilan(id);
      const vide = { ...b, data: {} };
      return { vide: A.countEssential(A.buildStepPlan(vide, {}), vide), actuel: A.countEssential(A.buildStepPlan(b, {}), b) };
    }, bilanId);
    check('G1.9', `Éléments essentiels (countEssential) : ${nEss.vide.total} sur un bilan vide, ${nEss.actuel.total} affichés ici (champs pré-remplis visibles)`, nEss.vide.total === 43, JSON.stringify(nEss));
    await page.evaluate(() => window.scrollTo(0, 0));
    await capture(page, '03-etape1-remplie');
    await stepAudit(page, 'etape1');
    await tap(page.locator('.ba-footer-next'));
    await page.waitForTimeout(400);

    // ---------- step 2: interrogatoire ----------
    phase = '2. Interrogatoire';
    check('G2.1', 'Étape 2 : Interrogatoire', /Interrogatoire/.test(await page.locator('.ba-step-title').textContent()));
    check('G2.2', 'Fil d’Ariane visible à l’étape 2', await page.locator('.ba-crumbs').isVisible());
    const sc = blockId(page, 'drapeaux_rouges').locator('.ba-sc[data-shortcut="aucun-drapeau"]');
    check('G2.3', 'Raccourci « Aucun drapeau rouge » visible (bloc Drapeaux rouges, étape 2)', await sc.isVisible());
    check('G2.4', 'Liste des drapeaux rouges repliée tant qu’aucun n’est signalé', await fieldOf(page, 'drapeaux', 'rouges').count() === 0);
    await tap(sc);
    await page.waitForTimeout(800);
    b = await getBilan(page, bilanId);
    check('G2.5', '« Aucun drapeau rouge » : option exclusive cochée', JSON.stringify(b.data?.drapeaux?.rouges) === '["aucun"]', JSON.stringify(b.data?.drapeaux));
    await tap(fieldOf(page, 'douleur', 'eva_actuelle').locator('button.f-eva-btn', { hasText: exact('5') }));
    await tap(fieldOf(page, 'douleur', 'eva_max').locator('button.f-eva-btn', { hasText: exact('7') }));
    await tap(fieldOf(page, 'douleur', 'type').locator('button.f-chip').filter({ hasText: /^Mécanique/ }));
    await tap(chipOf(page, 'douleur', 'horaire', 'Nocturne'));
    await tap(chipOf(page, 'anamnese', 'antecedents', 'Aucun antécédent notable'));
    await tap(chipOf(page, 'epaule_interrogatoire', 'nuit', 'Réveils nocturnes fréquents'));
    await tap(chipOf(page, 'epaule_interrogatoire', 'bras_leves', 'Oui'));
    await tap(chipOf(page, 'epaule_interrogatoire', 'infiltrations', 'Aucune'));
    for (const a of [/^Se coiffer/, /^Attraper en hauteur/, /^Mettre la main dans le dos/]) {
      await tap(fieldOf(page, 'fonctionnel', 'activites_limitees').locator('button.f-chip').filter({ hasText: a }));
    }
    await tap(chipOf(page, 'anamnese', 'lateralite', 'Droitier'));
    await tap(chipOf(page, 'drapeaux', 'jaunes', 'Aucun drapeau jaune retrouvé'));
    await page.waitForTimeout(800);
    b = await getBilan(page, bilanId);
    check('G2.6', 'Interrogatoire enregistré (activités limitées, questions épaule, antécédents « aucun »)',
      (b.data?.fonctionnel?.activites_limitees || []).length === 3 && b.data?.epaule_interrogatoire?.nuit === 'reveils' && JSON.stringify(b.data?.anamnese?.antecedents) === '["aucun"]',
      JSON.stringify([b.data?.fonctionnel, b.data?.epaule_interrogatoire, b.data?.anamnese?.antecedents]));
    await page.evaluate(() => window.scrollTo(0, 0));
    await capture(page, '04-etape2');
    await stepAudit(page, 'etape2');
    await tap(page.locator('.ba-footer-next'));
    await page.waitForTimeout(400);

    // ---------- step 3: examen ----------
    phase = '3. Examen';
    const romHead = async () => (await fieldOf(page, 'epaule_amplitudes', 'actives').locator('thead th').allTextContents()).map(t => t.trim());
    let head = await romHead();
    check('G3.1', 'Côté unique : seule la colonne D est affichée (onlySides)', JSON.stringify(head) === '["Mouvement","D","Norme"]', JSON.stringify(head));
    await capture(page, '05-etape3');
    await stepAudit(page, 'etape3');
    await tap(block(page, 'epaule_amplitudes').locator('.ba-sc[data-shortcut="rom-normal"]'));
    await page.waitForTimeout(800);
    b = await getBilan(page, bilanId);
    const act = b.data?.epaule_amplitudes?.actives || {};
    check('G3.2', '« Amplitudes normales » : cases vides affichées = norme, côté D seulement', act.flexion?.d === 180 && act.abduction?.d === 180 && act.re1?.d === 60 && act.flexion?.g === undefined, JSON.stringify(act));
    const flexD = fieldOf(page, 'epaule_amplitudes', 'actives').locator('input[aria-label^="Antépulsion"]');
    await type(flexD, '150');
    await type(fieldOf(page, 'epaule_amplitudes', 'actives').locator('input[aria-label^="Abduction"]'), '140');
    await pick(fieldOf(page, 'epaule_amplitudes', 'ri_main_dos_d').locator('select'), 'l3');
    await tap(chipOf(page, 'epaule_amplitudes', 'arc_douloureux', 'Oui'));
    await tap(block(page, 'epaule_musculaire').locator('.ba-sc[data-shortcut="mmt-5"]'));
    await page.waitForTimeout(300);
    await pick(fieldOf(page, 'epaule_musculaire', 'testing').locator('select[aria-label^="Supra"]'), '4');
    const testChip = (fid, test, val) => fieldOf(page, 'epaule_tests', fid).locator('.f-test').filter({ has: page.locator('.f-test-label', { hasText: new RegExp('^' + test) }) }).locator('button.f-chip').filter({ hasText: exact(val) });
    await tap(testChip('conflit', 'Neer', '+'));
    await tap(testChip('conflit', 'Hawkins', '+'));
    await tap(testChip('coiffe', 'Jobe', '+'));
    await tap(testChip('coiffe', 'Patte', '−'));
    await tap(testChip('coiffe', 'Belly press', '−'));
    await page.waitForTimeout(800);
    b = await getBilan(page, bilanId);
    const mmt = b.data?.epaule_musculaire?.testing || {};
    check('G3.3', '« 5/5 partout » puis Supra-épineux 4 : valeurs D', mmt.supra?.d === '4' && mmt.infra?.d === '5' && mmt.subscap?.d === '5' && !mmt.infra?.g, JSON.stringify(mmt));
    check('G3.4', 'Amplitudes corrigées (150°, 140°) conservées', b.data.epaule_amplitudes.actives.flexion.d === 150 && b.data.epaule_amplitudes.actives.abduction.d === 140);
    check('G3.5', 'Tests : Neer +, Hawkins +, Jobe +, Patte −, Belly press −', JSON.stringify(b.data?.epaule_tests) === JSON.stringify({ conflit: { neer: { d: 'pos' }, hawkins: { d: 'pos' } }, coiffe: { jobe: { d: 'pos' }, patte: { d: 'neg' }, belly_press: { d: 'neg' } } }), JSON.stringify(b.data?.epaule_tests));
    // « Plus d'éléments » : full field replaces the essential one (never rendered twice)
    const moreBtn = block(page, 'epaule_amplitudes').locator('.ba-more');
    await moreBtn.click();
    await page.waitForTimeout(300);
    const nActives = await fieldOf(page, 'epaule_amplitudes', 'actives').count();
    const nMov = await fieldOf(page, 'epaule_amplitudes', 'actives').locator('tbody tr').count();
    check('G3.6', '« + Plus d’éléments » : champ complet affiché une seule fois (6 mouvements)', nActives === 1 && nMov === 6, `${nActives} champ(s), ${nMov} mouvements`);
    check('G3.7', '« − Moins » proposé', /Moins/.test(await block(page, 'epaule_amplitudes').locator('.ba-more').textContent()));
    await block(page, 'epaule_amplitudes').locator('.ba-more').click();
    await page.waitForTimeout(300);
    // compare with the healthy side
    await page.locator('.ba-switch').click();
    await page.waitForTimeout(400);
    head = await romHead();
    check('G3.8', '« Comparer au côté sain » : colonnes G et D', JSON.stringify(head) === '["Mouvement","G","D","Norme"]', JSON.stringify(head));
    await page.locator('.ba-switch').click();
    await page.waitForTimeout(300);
    b = await getBilan(page, bilanId);
    check('G3.9', 'orientation.comparer enregistré puis désactivé', b.orientation?.comparer === false);
    // Questionnaire QuickDASH (counted apart)
    phase = '3b. QuickDASH (11 items)';
    const q = fieldOf(page, 'epaule_scores', 'quickdash');
    await tap(q.locator('.f-q-toggle'));
    const items = q.locator('.f-q-item');
    const nItems = await items.count();
    for (let i = 0; i < nItems; i++) await tap(items.nth(i).locator('.f-q-option').nth(1));
    await page.waitForTimeout(600);
    b = await getBilan(page, bilanId);
    check('G3.10', `QuickDASH : ${nItems} réponses enregistrées`, Object.keys(b.data?.epaule_scores?.quickdash?.answers || {}).length === nItems && nItems > 0);
    phase = '3. Examen';
    await page.evaluate(() => window.scrollTo(0, 0));
    await capture(page, '06-etape3-remplie');
    await tap(page.locator('.ba-footer-next'));
    await page.waitForTimeout(800);

    // ---------- step 4: synthèse ----------
    phase = '4. Synthèse et plan';
    b = await getBilan(page, bilanId);
    check('G4.1', 'Diagnostic : brouillon automatique à l’ouverture de l’étape 4 (champs vides)', String(b.data?.diagnostic_kine?.deficiences || '').trim().length > 0, String(b.data?.diagnostic_kine?.deficiences || '').slice(0, 80));
    check('G4.2', 'Brouillon marqué « à relire »', await page.locator('.ba-block[data-section-id="diagnostic_kine"] .be-draft-tag').count() > 0);
    check('G4.3', 'Pré-remplissage : séances envisagées = séances prescrites (12)', b.data?.plan_traitement?.nb_seances === 12, String(b.data?.plan_traitement?.nb_seances));
    await capture(page, '07-etape4');
    await stepAudit(page, 'etape4');
    const sugg = page.locator('.ba-sugg');
    check('G4.4', 'Objectifs suggérés proposés en puces', await sugg.count() >= 4, String(await sugg.count()));
    const s0 = (await sugg.nth(0).textContent()).trim();
    const s1 = (await sugg.nth(1).textContent()).trim();
    await tap(sugg.nth(0));
    await tap(sugg.nth(1));
    await tap(sugg.nth(2));
    await tap(sugg.nth(2)); // re-tap removes
    await page.waitForTimeout(800);
    b = await getBilan(page, bilanId);
    const ct = b.data?.objectifs?.court_terme || '';
    check('G4.5', 'Objectifs : un toucher ajoute la ligne « • … », un second la retire', ct === `• ${s0}\n• ${s1}`, JSON.stringify(ct));
    await tap(page.locator('.ba-sc[data-shortcut="techniques"]'));
    await page.waitForTimeout(800);
    b = await getBilan(page, bilanId);
    check('G4.6', '« Cocher les techniques suggérées »', (b.data?.plan_traitement?.techniques || []).length >= 3, JSON.stringify(b.data?.plan_traitement?.techniques));
    check('G4.7', 'Techniques suggérées mises en évidence', await page.locator('[data-field-id="techniques"] .ba-suggested').count() >= 3);
    await type(fieldOf(page, 'plan_traitement', 'frequence').locator('input'), '2 séances / semaine');
    await capture(page, '08-etape4-remplie');

    // ---------- PDF ----------
    phase = '5. PDF';
    const pdf = await capturePdf(page, async () => { await tap(page.locator('.ba-footer .ba-footer-pdf')); count('touchers'); /* « Bilan complet » (feuille de choix) */ }, 't10-bilan-guide');
    const txt = pdfText(pdf.path);
    check('G5.1', 'PDF généré depuis la vue guidée (choix complet / synthèse)', fs.statSync(pdf.path).size > 5000 && /Neer/.test(txt) && /Tendinopathie du supra/.test(txt), `${pdf.suggested}, ${txt.length} car.`);
    phase = 'hors bilan';

    // ---------- touches report ----------
    let T = 0, S = 0;
    console.log('\n=== Touchers / saisies — bilan épaule-tendinopathie typique (vue guidée) ===');
    for (const [k, v] of Object.entries(counts)) {
      if (k === 'hors bilan') continue;
      console.log(`  ${k.padEnd(28)} ${String(v.touchers).padStart(3)} touchers, ${v.saisies} saisies clavier`);
      T += v.touchers; S += v.saisies;
    }
    const q11 = counts['3b. QuickDASH (11 items)']?.touchers || 0;
    console.log(`  TOTAL                        ${T} touchers (dont ${q11} pour le QuickDASH), ${S} saisies clavier ; sans questionnaire : ${T - q11} touchers`);
    fs.writeFileSync(path.join(L.OUT, 't10-touchers.json'), JSON.stringify({ counts, total: { touchers: T, saisies: S, sansQuestionnaire: T - q11 } }, null, 1));
    check('G6.0', `Comptage : ${T} touchers dont ${S} saisies clavier (${T - q11} sans le QuickDASH)`, T > 0);

    // ---------- change orientation -> Genou, then back ----------
    const before = JSON.stringify((await getBilan(page, bilanId)).data);
    await page.locator('.ba-crumb[data-level="zone"]').first().click();
    await page.waitForSelector('.ba-pick[data-level="zone"]');
    check('G7.1', 'Fil d’Ariane : le toucher rouvre le choix au bon niveau (zone) et revient à l’étape 1', await page.locator('.ba-step.is-current[data-step="orientation"]').count() === 1);
    await capture(page, '09-reorientation');
    for (const [lvl, v] of [['zone', 'membre_inf'], ['articulation', 'genou'], ['profil', 'genou_gonarthrose'], ['cote', 'g']]) {
      await page.locator(`.ba-pick[data-level="${lvl}"] .ba-choice[data-value="${v}"]`).click();
      await page.waitForTimeout(200);
    }
    const toastTxt = (await page.locator('.toast').allTextContents()).join(' | ');
    check('G7.2', 'Toast « données conservées »', /données conservées/i.test(toastTxt), toastTxt);
    await page.waitForTimeout(800);
    b = await getBilan(page, bilanId);
    check('G7.3', 'Genou : modules = genou + épaule (données conservées)', b.modules.includes('genou') && b.modules.includes('epaule'), JSON.stringify(b.modules));
    check('G7.4', 'Aucune donnée effacée après passage au genou', JSON.stringify(b.data) === before);
    await page.locator('.ba-step[data-step="examen"]').click();
    await page.waitForTimeout(400);
    const titles = await page.locator('.ba-block-title').allTextContents();
    check('G7.5', 'Examen genou + éléments épaule déjà saisis toujours visibles', titles.some(t => /Genou/.test(t)) && titles.some(t => /Épaule/.test(t)), titles.join(' | '));
    const kinds = await page.locator('.ba-block[data-kind]').evaluateAll(els => els.map(e => e.dataset.kind + ':' + e.dataset.blockId));
    check('G7.5b', 'Blocs hors orientation signalés (« déjà saisi » / « module ajouté »)', kinds.some(k => /^deja-saisi:deja_epaule_amplitudes/.test(k)) && await page.locator('.ba-block[data-kind] .ba-kind').count() === kinds.length, kinds.join(', '));
    await capture(page, '10-genou-examen');
    // back to the shoulder, via the articulation level
    await page.locator('.ba-crumb[data-level="zone"]').first().click();
    await page.waitForSelector('.ba-pick[data-level="zone"]');
    for (const [lvl, v] of [['zone', 'membre_sup'], ['articulation', 'epaule'], ['profil', 'epaule_tendinopathie'], ['cote', 'd']]) {
      await page.locator(`.ba-pick[data-level="${lvl}"] .ba-choice[data-value="${v}"]`).click();
      await page.waitForTimeout(200);
    }
    await page.waitForTimeout(800);
    b = await getBilan(page, bilanId);
    check('G7.6', 'Retour à l’épaule : toutes les données identiques', JSON.stringify(b.data) === before);
    check('G7.7', 'Retour à l’épaule : module genou (vide) retiré, épaule conservé', JSON.stringify(b.modules) === '["epaule"]', JSON.stringify(b.modules));
    // profile level reopened directly
    await page.locator('.ba-crumb[data-level="profil"]').first().click();
    check('G7.8', 'Toucher « Tendinopathie » : choix rouvert au niveau profil', await page.locator('.ba-pick[data-level="profil"]').count() === 1);
    await page.locator('.ba-pick .ba-choice[data-value="epaule_tendinopathie"]').click();
    await page.waitForTimeout(300);

    // ---------- reload: persistence ----------
    await page.reload();
    await page.waitForSelector('.ba-root'); await page.waitForTimeout(500);
    check('G8.1', 'Rechargement : orientation conservée', /Tendinopathie/.test(await page.locator('.ba-crumbs').first().textContent()));

    // ---------- full view ----------
    await page.locator('.ba-view-btn').click();
    await page.waitForSelector('.be-root', { timeout: 10000 }); await page.waitForTimeout(400);
    check('G9.1', '« Vue complète » : éditeur V1 sur #/bilan/:id/complet', /\/complet$/.test(page.url()));
    await L.openSection(page, 'epaule_amplitudes');
    const v150 = await page.locator('#be-sec-epaule_amplitudes [data-field-id="actives"] input[aria-label^="Antépulsion"][aria-label$="D"]').inputValue();
    const v180g = await page.locator('#be-sec-epaule_amplitudes [data-field-id="actives"] input[aria-label^="Antépulsion"][aria-label$="G"]').inputValue();
    check('G9.2', 'Vue complète : valeurs saisies dans la vue guidée présentes (flexion D 150, G vide)', v150 === '150' && v180g === '', `${v150} / ${v180g}`);
    await L.openSection(page, 'prescription');
    const motif = await page.locator('#be-sec-prescription [data-field-id="diagnostic_medical"] textarea').inputValue();
    const motifOn = await page.locator('#be-sec-prescription [data-field-id="motifs"] button.f-chip[aria-pressed="true"]').allTextContents();
    check('G9.3', 'Vue complète : diagnostic médical et motif « Douleur » présents', /\(échographie\)/.test(motif) && motifOn.map(t => t.trim()).includes('Douleur'), motif + ' / ' + motifOn.join(','));
    await page.locator('.be-viewbar .be-view-btn').click();
    await page.waitForSelector('.ba-root', { timeout: 10000 });
    check('G9.4', '« Vue guidée » : retour à l’éditeur guidé', !/\/complet$/.test(page.url()));

    // ---------- programme + back ----------
    await page.locator('.ba-footer .be-prog-btn').click();
    await waitView(page, 'programme');
    await page.locator('.topbar-back, .be-back').first().click();
    await page.waitForSelector('.ba-root', { timeout: 10000 });
    check('G9.5', 'Programme d’exercices puis Retour : revient à la vue guidée', !/\/complet$/.test(page.url()));

    // ---------- status ----------
    await page.locator('.ba-step[data-step="synthese"]').click();
    await page.waitForTimeout(400);
    await page.locator('.ba-footer .be-status-btn').click();
    await page.waitForTimeout(900);
    b = await getBilan(page, bilanId);
    check('G9.6', '« ✓ Terminer » depuis la vue guidée', b.status === 'termine');

    // ---------- red flag banner ----------
    await page.locator('.ba-step[data-step="interrogatoire"]').click();
    await page.waitForTimeout(300);
    await page.locator('.ba-sc[data-shortcut="aucun-drapeau"]').click(); // uncheck « aucun »
    await page.waitForTimeout(200);
    await page.locator('.ba-sc[data-shortcut="signaler-drapeau"]').click();
    await page.waitForTimeout(200);
    await chipOf(page, 'drapeaux', 'rouges', 'Antécédent de cancer').click();
    await page.waitForTimeout(400);
    check('G9.7', 'Drapeau rouge coché : bannière d’alerte affichée', await page.locator('.be-alert:not([hidden])').count() === 1);
    await page.evaluate(() => window.scrollTo(0, 0));
    await capture(page, '11-alerte');

    // ---------- intermediate bilan: previous values per block, « suivi » in step 1 ----------
    const prevB = await getBilan(page, bilanId);
    const inter = await page.evaluate(async ([pid, o]) => (await import('./js/db.js')).saveBilan({
      patientId: pid, type: 'intermediaire', date: '2026-12-20', modules: ['epaule'], orientation: o, data: {}, status: 'brouillon' }),
    [prevB.patientId, prevB.orientation]);
    await page.goto(L.BASE + '#/bilan/' + inter.id);
    await page.waitForSelector('.ba-root'); await page.waitForTimeout(400);
    check('G11.1', 'Bilan intermédiaire : section « Traitement effectué et évolution » à l’étape 1', await block(page, 'suivi').count() === 1);
    await page.locator('.ba-step[data-step="examen"]').click();
    await page.waitForTimeout(400);
    const prevBtn = block(page, 'epaule_amplitudes').locator('.ba-prev-btn');
    check('G11.2', 'Bloc « Épaule — Amplitudes » : « ↺ Reprendre (bilan précédent) » proposé', await prevBtn.count() === 1, await prevBtn.textContent().catch(() => ''));
    await prevBtn.click();
    await page.locator('.modal .btn-primary').click();
    await page.waitForTimeout(900);
    const ib = await getBilan(page, inter.id);
    check('G11.3', 'Reprise des valeurs du bloc (flexion D 150)', ib.data?.epaule_amplitudes?.actives?.flexion?.d === 150, JSON.stringify(ib.data?.epaule_amplitudes || {}).slice(0, 120));
    await capture(page, '12-intermediaire-reprise');

    // dark theme
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.locator('.ba-step[data-step="examen"]').click();
    await page.waitForTimeout(300);
    await capture(page, '13-sombre-examen');
    await page.locator('.ba-step[data-step="orientation"]').click();
    await capture(page, '14-sombre-etape1');
    await page.emulateMedia({ colorScheme: 'light' });

    // ---------- comparison: the same bilan in the full view (V1 editor), same counting rules ----------
    phase = 'V1';
    const v1 = await page.evaluate(async (pid) => (await import('./js/db.js')).saveBilan({
      patientId: pid, type: 'initial', date: '2026-12-06', modules: [], data: {}, status: 'brouillon' }), prevB.patientId);
    await page.goto(L.BASE + '#/bilan/' + v1.id + '/complet');
    await page.waitForSelector('.be-root'); await page.waitForTimeout(400);
    const sec = sid => page.locator(`#be-sec-${sid}`);
    const f1 = (sid, fid) => sec(sid).locator(`[data-field-id="${fid}"]`);
    const c1 = (sid, fid, label) => f1(sid, fid).locator('button.f-chip').filter({ hasText: typeof label === 'string' ? exact(label) : label }).first();
    const open1 = async sid => { await tap(sec(sid).locator('> .be-section-head')); await page.waitForTimeout(150); };
    await open1('__modules');
    await tap(sec('__modules').locator('button.f-chip', { hasText: 'Épaule' }));
    await open1('prescription');
    await tap(c1('prescription', 'motifs', 'Douleur'));
    await type(f1('prescription', 'prescripteur').locator('input'), 'Dr Lemoine');
    await type(f1('prescription', 'diagnostic_medical').locator('textarea'), 'Tendinopathie du supra-épineux D (échographie)');
    await type(f1('prescription', 'nb_seances').locator('input'), '12');
    await open1('anamnese');
    await tap(c1('anamnese', 'mode_debut', 'Progressif / insidieux'));
    await tap(c1('anamnese', 'anciennete', /^Plus de 3 mois/));
    await tap(c1('anamnese', 'antecedents', 'Aucun antécédent notable'));
    await type(f1('anamnese', 'profession').locator('input'), 'Peintre en bâtiment');
    await tap(c1('anamnese', 'lateralite', 'Droitier'));
    await open1('drapeaux');
    await tap(c1('drapeaux', 'rouges', 'Aucun drapeau rouge retrouvé'));
    await tap(c1('drapeaux', 'jaunes', 'Aucun drapeau jaune retrouvé'));
    await open1('douleur');
    await tap(f1('douleur', 'eva_actuelle').locator('button.f-eva-btn', { hasText: exact('5') }));
    await tap(f1('douleur', 'eva_max').locator('button.f-eva-btn', { hasText: exact('7') }));
    await tap(c1('douleur', 'type', /^Mécanique/));
    await tap(c1('douleur', 'horaire', 'Nocturne'));
    await open1('fonctionnel');
    for (const a of [/^Se coiffer/, /^Attraper en hauteur/, /^Mettre la main dans le dos/]) await tap(c1('fonctionnel', 'activites_limitees', a));
    await open1('epaule_interrogatoire');
    await tap(c1('epaule_interrogatoire', 'nuit', 'Réveils nocturnes fréquents'));
    await tap(c1('epaule_interrogatoire', 'bras_leves', 'Oui'));
    await tap(c1('epaule_interrogatoire', 'infiltrations', 'Aucune'));
    await open1('epaule_amplitudes');
    for (const [mv, v] of [['Antépulsion', '150'], ['Abduction', '140'], ['Rotation latérale coude', '60']]) {
      await type(f1('epaule_amplitudes', 'actives').locator(`input[aria-label^="${mv}"][aria-label$="D"]`), v);
    }
    await pick(f1('epaule_amplitudes', 'ri_main_dos_d').locator('select'), 'l3');
    await tap(c1('epaule_amplitudes', 'arc_douloureux', 'Oui'));
    await open1('epaule_musculaire');
    for (const [mu, v] of [['Supra', '4'], ['Infra', '5'], ['Subscap', '5']]) {
      await pick(f1('epaule_musculaire', 'testing').locator(`select[aria-label^="${mu}"][aria-label$="D"]`), v);
    }
    await open1('epaule_tests');
    const t1v = (fid, test, val) => f1('epaule_tests', fid).locator('.f-test').filter({ has: page.locator('.f-test-label', { hasText: new RegExp('^' + test) }) }).locator('.f-test-side').filter({ hasText: /^D/ }).locator('button.f-chip').filter({ hasText: exact(val) });
    await tap(t1v('conflit', 'Neer', '+')); await tap(t1v('conflit', 'Hawkins', '+'));
    await tap(t1v('coiffe', 'Jobe', '+')); await tap(t1v('coiffe', 'Patte', '−')); await tap(t1v('coiffe', 'Belly press', '−'));
    await open1('diagnostic_kine');
    await tap(sec('diagnostic_kine').locator('.be-draft-btn'));
    await page.waitForTimeout(300);
    await open1('objectifs');
    await type(f1('objectifs', 'court_terme').locator('textarea'), '• Diminuer la douleur\n• Récupérer une élévation complète');
    await open1('plan_traitement');
    for (const t of ['Éducation thérapeutique / conseils', 'Thérapie manuelle / mobilisations', 'Renforcement musculaire', 'Programme d\'auto-rééducation']) {
      await tap(c1('plan_traitement', 'techniques', t));
    }
    await type(f1('plan_traitement', 'frequence').locator('input'), '2 séances / semaine');
    await type(f1('plan_traitement', 'nb_seances').locator('input'), '12');
    await capturePdf(page, async () => { await tap(page.locator('.be-footer-pdf')); count('touchers'); }, 't10-bilan-v1-comparaison');
    phase = 'hors bilan';
    const v1c = counts.V1;
    const g = JSON.parse(fs.readFileSync(path.join(L.OUT, 't10-touchers.json'), 'utf8')).total;
    console.log(`\n=== Comparaison (même bilan, sans QuickDASH) : vue guidée ${g.sansQuestionnaire} touchers / ${g.saisies} saisies — vue complète V1 ${v1c.touchers} touchers / ${v1c.saisies} saisies ===`);
    fs.writeFileSync(path.join(L.OUT, 't10-touchers.json'), JSON.stringify({ counts, total: g, v1: v1c }, null, 1));
    check('G12.1', `Vue guidée plus économe que la vue complète (${g.sansQuestionnaire} contre ${v1c.touchers} touchers sans questionnaire ; création du bilan incluse côté guidé)`, g.sansQuestionnaire < v1c.touchers);

    const errs = errors.filter(e => !/Service Worker registration blocked|willReadFrequently/.test(e));
    check('G10.1', 'Aucune erreur console', errs.length === 0, errs.slice(0, 3).join(' || '));
  } catch (e) {
    console.error(e);
    check('FATAL', 'Exception', false, e.message);
  } finally {
    fs.writeFileSync(path.join(L.OUT, 't10-console.txt'), errors.join('\n') + '\n--- dialogs ---\n' + dialogs.join('\n'));
    L.saveResults('t10-adaptatif');
    await browser.close();
  }
})();
