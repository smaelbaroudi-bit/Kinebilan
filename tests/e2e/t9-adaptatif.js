// V1.1 — Éditeur guidé (#/bilan/:id) : orientation Épaule › tendinopathie › D, raccourcis, essentiel,
// changement d'orientation sans perte de données, vue complète, PDF ; compte les touchers / saisies d'un bilan
// épaule-tendinopathie typique ; captures 360×740 de chaque étape dans tests/e2e/captures-v1.1/.
// Usage : node t9-adaptatif.js   (serveur statique sur KB_URL, défaut http://127.0.0.1:8765/ — voir run-all.sh)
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
const fieldOf = (page, sid, fid) => block(page, sid).locator(`[data-field-id="${fid}"]`);
const chipOf = (page, sid, fid, label) => fieldOf(page, sid, fid).locator('button.f-chip').filter({ hasText: exact(label) }).first();
const getBilan = (page, id) => idb(page, 'bilans', id);

async function capture(page, name) {
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(CAP, name + '.png') });
  await page.screenshot({ path: path.join(CAP, name + '-page.png'), fullPage: true });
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
    await type(fieldOf(page, 'prescription', 'motif').locator('textarea'), 'Douleur épaule droite depuis 3 mois');
    await type(fieldOf(page, 'prescription', 'diagnostic_medical').locator('textarea'), 'Tendinopathie du supra-épineux D');
    await type(fieldOf(page, 'prescription', 'nb_seances').locator('input'), '12');
    // focus kept while typing (no re-render of the plan after a value change)
    await fieldOf(page, 'prescription', 'motif').locator('textarea').click();
    await page.keyboard.type(' ; aggravée la nuit', { delay: 10 });
    await page.waitForTimeout(900);
    const focusOk = await page.evaluate(() => document.activeElement?.closest('[data-field-id]')?.dataset.fieldId);
    check('G1.8', 'Saisie : le focus reste dans le champ (pas de reconstruction du plan)', focusOk === 'motif', focusOk);
    const sc = page.locator('.ba-sc[data-shortcut="aucun-drapeau"]');
    check('G1.9', 'Raccourci « Aucun drapeau rouge » visible', await sc.isVisible());
    check('G1.10', 'Liste des drapeaux rouges repliée tant qu’aucun n’est signalé', await fieldOf(page, 'drapeaux', 'rouges').count() === 0);
    await tap(sc);
    await page.waitForTimeout(800);
    b = await getBilan(page, bilanId);
    check('G1.11', '« Aucun drapeau rouge » : option exclusive cochée', JSON.stringify(b.data?.drapeaux?.rouges) === '["aucun"]', JSON.stringify(b.data?.drapeaux));
    await page.evaluate(() => window.scrollTo(0, 0));
    await capture(page, '03-etape1-remplie');
    await stepAudit(page, 'etape1');
    await tap(page.locator('.ba-footer-next'));
    await page.waitForTimeout(400);

    // ---------- step 2: interrogatoire ----------
    phase = '2. Interrogatoire';
    check('G2.1', 'Étape 2 : Interrogatoire', /Interrogatoire/.test(await page.locator('.ba-step-title').textContent()));
    check('G2.2', 'Fil d’Ariane visible à l’étape 2', await page.locator('.ba-crumbs').isVisible());
    await type(fieldOf(page, 'anamnese', 'histoire').locator('textarea'), 'Apparition progressive après des travaux en hauteur.');
    await tap(chipOf(page, 'anamnese', 'mode_debut', 'Progressif / insidieux'));
    await tap(fieldOf(page, 'douleur', 'eva_actuelle').locator('button.f-eva-btn', { hasText: exact('5') }));
    await tap(fieldOf(page, 'douleur', 'eva_max').locator('button.f-eva-btn', { hasText: exact('7') }));
    await tap(fieldOf(page, 'douleur', 'type').locator('button.f-chip').filter({ hasText: /^Mécanique/ }));
    await tap(chipOf(page, 'douleur', 'horaire', 'Nocturne'));
    await type(fieldOf(page, 'fonctionnel', 'limitations').locator('textarea'), 'Difficultés pour se coiffer et travailler bras levés');
    await tap(chipOf(page, 'fonctionnel', 'autonomie', 'Autonome'));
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
    await tap(chipOf(page, 'epaule_amplitudes', 'arc_douloureux', 'Oui'));
    await tap(block(page, 'epaule_musculaire').locator('.ba-sc[data-shortcut="mmt-5"]'));
    await page.waitForTimeout(300);
    await pick(fieldOf(page, 'epaule_musculaire', 'testing').locator('select[aria-label^="Supra"]'), '4');
    const testChip = (fid, test, val) => fieldOf(page, 'epaule_tests', fid).locator('.f-test').filter({ hasText: test }).locator('button.f-chip').filter({ hasText: exact(val) });
    await tap(testChip('conflit', 'Neer', '+'));
    await tap(testChip('conflit', 'Hawkins', '+'));
    await tap(testChip('coiffe', 'Jobe', '+'));
    await tap(testChip('coiffe', 'Patte', '−'));
    await page.waitForTimeout(800);
    b = await getBilan(page, bilanId);
    const mmt = b.data?.epaule_musculaire?.testing || {};
    check('G3.3', '« 5/5 partout » puis Supra-épineux 4 : valeurs D', mmt.supra?.d === '4' && mmt.infra?.d === '5' && mmt.subscap?.d === '5' && !mmt.infra?.g, JSON.stringify(mmt));
    check('G3.4', 'Amplitudes corrigées (150°, 140°) conservées', b.data.epaule_amplitudes.actives.flexion.d === 150 && b.data.epaule_amplitudes.actives.abduction.d === 140);
    check('G3.5', 'Tests : Neer +, Hawkins +, Jobe +, Patte −', JSON.stringify(b.data?.epaule_tests) === JSON.stringify({ conflit: { neer: { d: 'pos' }, hawkins: { d: 'pos' } }, coiffe: { jobe: { d: 'pos' }, patte: { d: 'neg' } } }), JSON.stringify(b.data?.epaule_tests));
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
    const pdf = await capturePdf(page, async () => { await tap(page.locator('.ba-footer .ba-footer-pdf')); count('touchers'); /* « Bilan complet » (feuille de choix) */ }, 't9-bilan-guide');
    const txt = pdfText(pdf.path);
    check('G5.1', 'PDF généré depuis la vue guidée (choix complet / synthèse)', fs.statSync(pdf.path).size > 5000 && /Neer/.test(txt) && /Douleur épaule droite/.test(txt), `${pdf.suggested}, ${txt.length} car.`);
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
    fs.writeFileSync(path.join(L.OUT, 't9-touchers.json'), JSON.stringify({ counts, total: { touchers: T, saisies: S, sansQuestionnaire: T - q11 } }, null, 1));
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
    const motif = await page.locator('#be-sec-prescription [data-field-id="motif"] textarea').inputValue();
    check('G9.3', 'Vue complète : motif présent', /aggravée la nuit/.test(motif), motif);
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
    await page.locator('.ba-step[data-step="orientation"]').click();
    await page.waitForTimeout(300);
    await page.locator('.ba-sc[data-shortcut="aucun-drapeau"]').click(); // uncheck « aucun »
    await page.waitForTimeout(200);
    await page.locator('.ba-sc[data-shortcut="signaler-drapeau"]').click();
    await page.waitForTimeout(200);
    await chipOf(page, 'drapeaux', 'rouges', 'Antécédent de cancer').click();
    await page.waitForTimeout(400);
    check('G9.7', 'Drapeau rouge coché : bannière d’alerte affichée', await page.locator('.be-alert:not([hidden])').count() === 1);
    await capture(page, '11-alerte');

    const errs = errors.filter(e => !/Service Worker registration blocked|willReadFrequently/.test(e));
    check('G10.1', 'Aucune erreur console', errs.length === 0, errs.slice(0, 3).join(' || '));
  } catch (e) {
    console.error(e);
    check('FATAL', 'Exception', false, e.message);
  } finally {
    fs.writeFileSync(path.join(L.OUT, 't9-console.txt'), errors.join('\n') + '\n--- dialogs ---\n' + dialogs.join('\n'));
    L.saveResults('t9-adaptatif');
    await browser.close();
  }
})();
