// Recette QA V1.1 (bilan adaptatif) — docs/rapports/recette-qa-v1.1.md.
// Parcours par profil (10 profils), « Je ne sais pas encore », réorientations multiples sans perte, bilan V1 ouvert
// en vue guidée (créé par la vue complète et, si KB_ROOT_V10 est fourni, par la vraie V1.0), bilans intermédiaire /
// final, côté unique / côté sain, raccourcis (cases vides seulement), drapeau rouge, pré-remplissages, programme,
// sauvegarde chiffrée, hors ligne (service worker), console, débordement 320 / 360 px, accessibilité de base,
// mesure des touchers / saisies de 3 bilans courants (vue guidée et vue complète, même contenu).
// Usage : servir le dépôt sur KB_URL (défaut http://127.0.0.1:8765/) puis `node t11-recette-v1.1.js`.
//   SECTIONS=A,B,... limite les parties exécutées. KB_ROOT_V10=<instantané de b93521f> active la partie D2.
// Données fictives uniquement.
const L = require('./lib');
const { check, goto, waitView, idb, capturePdf, audit } = L;
const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync } = require('child_process');

const ONLY = (process.env.SECTIONS || '').split(',').filter(Boolean);
const run = s => !ONLY.length || ONLY.includes(s);
const exact = s => new RegExp('^\\s*' + String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$');
const pdfText = p => { try { return execSync(`pdftotext -layout "${p}" -`).toString(); } catch { return ''; } };
const pagesOf = file => (fs.readFileSync(file).toString('latin1').match(/\/Type \/Page\b/g) || []).length;
const IGNORED = /Service Worker registration blocked|willReadFrequently/;
const realErrors = errs => errs.filter(e => !IGNORED.test(e));
const block = (page, sid) => page.locator(`.ba-block[data-section-id="${sid}"]`);
const fieldOf = (page, sid, fid) => block(page, sid).locator(`[data-field-id="${fid}"]`);
const chipOf = (page, sid, fid, label) => fieldOf(page, sid, fid).locator('button.f-chip').filter({ hasText: exact(label) }).first();
const getB = (page, id) => idb(page, 'bilans', id);
const db = (page, fn, ...args) => page.evaluate(async ([fn, args]) => (await import('./js/db.js'))[fn](...args), [fn, args]);
const shot = async (page, name, full = false) => page.screenshot({ path: path.join(L.OUT, `t11-${name}.png`), fullPage: full });

/** Valeurs « feuilles » renseignées d'un bilan : { 'section.champ.sous.côté': valeur }. */
function leaves(data, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(data || {})) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
    if (Array.isArray(v)) out[p] = JSON.stringify(v);
    else if (typeof v === 'object') leaves(v, p, out);
    else out[p] = v;
  }
  return out;
}
/** Feuilles de `before` absentes ou modifiées dans `after`. */
function lost(before, after) {
  const a = leaves(after), b = leaves(before);
  return Object.entries(b).filter(([k, v]) => a[k] !== v).map(([k, v]) => `${k}=${v}→${a[k]}`);
}

// Ajouts autorisés à l'ouverture d'un bilan en brouillon : pré-remplissages et brouillon automatique du diagnostic (étape 4).
const PREFILL = /^(anamnese\.profession|prescription\.prescripteur|plan_traitement\.nb_seances|diagnostic_kine\.(deficiences|limitations|restrictions|hypotheses))$/;
const onlyPrefill = (before, after) => lost(after, before).every(x => PREFILL.test(x.split('=')[0]));

async function newPatient(page, extra = {}) {
  return db(page, 'savePatient', { nom: 'Fictif', prenom: 'Test', dateNaissance: '1960-03-15', sexe: 'F', profession: 'Comptable', medecinPrescripteur: 'Dr Exemple', ...extra });
}
async function newBilan(page, pid, extra = {}) {
  return db(page, 'saveBilan', { patientId: pid, type: 'initial', date: '2026-12-01', modules: [], data: {}, status: 'brouillon', ...extra });
}
async function openGuided(page, id) {
  await page.goto(L.BASE + '#/bilan/' + encodeURIComponent(id));
  await page.waitForSelector('.ba-root', { timeout: 10000 });
  await page.waitForTimeout(300);
}
async function orient(page, chain) {
  for (const [lvl, v] of chain) {
    const c = page.locator(`.ba-pick[data-level="${lvl}"] .ba-choice[data-value="${v}"]`);
    await c.waitFor({ timeout: 5000 });
    await c.click();
    await page.waitForTimeout(150);
  }
}
async function goStep(page, id) {
  await page.locator(`.ba-step[data-step="${id}"]`).click();
  await page.waitForTimeout(350);
}
/** Champs affichés à l'étape courante : ['section.champ', …]. */
const shownFields = page => page.$$eval('.ba-block', bs => bs.flatMap(b => [...b.querySelectorAll('.ba-fields > [data-field-id]')]
  .filter(f => !f.hidden).map(f => `${b.dataset.sectionId}.${f.dataset.fieldId}`)));

/**
 * Remplit l'étape courante de façon générique (première option, EVA 3, nombres, textes, raccourcis) :
 * simule un praticien qui renseigne chaque élément essentiel affiché. Renvoie les champs touchés.
 */
async function fillStep(page, tag) {
  const touched = [];
  for (const sc of ['aucun-drapeau', 'rom-normal', 'mmt-5']) {
    const btns = page.locator(`.ba-sc[data-shortcut="${sc}"]:not([disabled])`);
    for (let i = 0; i < await btns.count(); i++) {
      const b = btns.nth(i);
      if (sc === 'aucun-drapeau' && (await b.getAttribute('aria-pressed')) === 'true') continue;
      await b.click(); await page.waitForTimeout(120);
    }
  }
  const ids = await shownFields(page);
  for (const key of ids) {
    const [sid, fid] = key.split('.');
    const el = fieldOf(page, sid, fid).first();
    if (!(await el.count()) || !(await el.isVisible())) continue;
    const cls = await el.getAttribute('class') || '';
    const type = (cls.match(/f-type-(\w+)/) || [])[1];
    try {
      if (['radio', 'checkboxes', 'bool'].includes(type)) {
        if (await el.locator('button.f-chip.is-on').count()) continue;
        await el.locator('button.f-chip').first().click();
      } else if (type === 'eva') {
        if (await el.locator('button.f-eva-btn.is-on, button.f-eva-btn[aria-checked="true"]').count()) continue;
        await el.locator('button.f-eva-btn', { hasText: exact('3') }).click();
      } else if (type === 'number' || type === 'measure') {
        const inp = el.locator('input').first();
        if (await inp.inputValue()) continue;
        await inp.fill('2');
      } else if (type === 'text' || type === 'textarea') {
        const inp = el.locator('input, textarea').first();
        if (await inp.inputValue()) continue;
        await inp.fill(`Texte fictif ${tag}`);
      } else if (type === 'date') {
        const inp = el.locator('input').first();
        if (await inp.inputValue()) continue;
        await inp.fill('2026-11-02');
      } else if (type === 'select') {
        const sel = el.locator('select').first();
        if (await sel.inputValue()) continue;
        const v = await sel.locator('option').nth(1).getAttribute('value');
        await sel.selectOption(v);
      } else if (type === 'tests') {
        const c = el.locator('.f-test').first().locator('button.f-chip').first();
        if ((await c.getAttribute('aria-checked')) === 'true') continue;
        await c.click();
      } else if (type === 'rom') {
        const inp = el.locator('input').first();
        if (await inp.inputValue()) continue;
        await inp.fill('20');
      } else if (type === 'mmt') {
        const sel = el.locator('select').first();
        if (await sel.inputValue()) continue;
        await sel.selectOption('4');
      } else continue; // questionnaire, schéma corporel, info : non remplis ici
      touched.push(key);
      await page.waitForTimeout(60);
    } catch (e) { touched.push(key + ' (ERREUR ' + e.message.split('\n')[0] + ')'); }
  }
  await page.waitForTimeout(800);
  return touched;
}

// Profils de la recette : orientation, champs attendus à l'étape 3 (examen) et libellé PDF.
const PARCOURS = [
  { id: 'epaule_capsulite', zone: 'membre_sup', art: 'epaule', cote: 'd', mod: 'epaule', expect: ['epaule_amplitudes.actives', 'epaule_amplitudes.passives', 'epaule_amplitudes.ri_main_dos_d'], pdf: /Capsulite/ },
  { id: 'genou_lca', zone: 'membre_inf', art: 'genou', cote: 'g', mod: 'genou', expect: ['genou_tests.ligaments', 'genou_amplitudes.amplitudes', 'genou_musculaire.testing'], pdf: /LCA|croisé/i },
  { id: 'lombaire_radiculalgie', zone: 'rachis', art: 'lombaire', mod: 'rachis_lombaire', expect: ['lombaire_neuro.tests', 'lombaire_neuro.reflexes'], pdf: /Radicul|sciatique/i },
  { id: 'main_canal_carpien', zone: 'membre_sup', art: 'poignet_main', cote: 'd', mod: 'coude_poignet_main', expect: ['cpm_tests.poignet_main', 'cpm_musculaire.pince_d'], pdf: /canal carpien/i },
  { id: 'geriatrie_chuteur', zone: 'autres', art: 'geriatrie', mod: 'geriatrie', expect: ['geriatrie_tests.tug', 'geriatrie_tests.vitesse_marche'], pdf: /chut/i },
  { id: 'neuro_avc', zone: 'autres', art: 'neuro', cote: 'g', mod: 'neuro', expect: ['neuro_motricite.testing', 'neuro_marche.fac'], pdf: /AVC|hémipl/i },
  { id: 'respi_bpco', zone: 'autres', art: 'respiratoire', mod: 'respiratoire', expect: ['respiratoire_constantes.spo2_repos', 'respiratoire_6mwt.distance'], pdf: /BPCO/ },
  { id: 'perineo_iue', zone: 'autres', art: 'perineologie', mod: 'perineologie', expect: ['perineo_testing.force', 'perineo_testing.consentement'], pdf: /effort/i },
  { id: 'atm_myogene', zone: 'autres', art: 'atm', mod: 'atm', expect: ['atm_mobilite.ouverture', 'atm_examen.palpation'], pdf: /myog|ATM|manducat/i },
  { id: 'dorsal_commune', zone: 'rachis', art: 'dorsal', mod: 'rachis_dorsal', expect: ['dorsal_mobilite.sagittal', 'dorsal_examen.tests'], pdf: /Dorsal/i },
];

// ---------- serveur statique à racine commutable (partie D2 : même origine pour V1.0 puis V1.1) ----------
function switchableServer(port) {
  const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css', '.json': 'application/json',
    '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
  let root = null;
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, path.normalize(p));
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(f).pipe(res);
  });
  return { listen: () => new Promise(r => srv.listen(port, '127.0.0.1', r)), setRoot: r => { root = path.resolve(r); }, close: () => srv.close() };
}

(async () => {
  const allErrors = [];
  const metrics = {};

  // =====================================================================================================
  // A. Parcours par profil (10 profils) + B. « Je ne sais pas encore »
  // =====================================================================================================
  if (run('A')) {
    const { browser, page, errors } = await L.launch({ viewport: { width: 360, height: 740 } });
    try {
      await goto(page, '#/'); await waitView(page, 'patients');
      const pat = await newPatient(page);
      metrics.profils = {};
      for (const P of PARCOURS) {
        const tag = P.id;
        const b0 = await newBilan(page, pat.id);
        await openGuided(page, b0.id);
        const chain = [['zone', P.zone], ['articulation', P.art], ['profil', P.id]];
        if (P.cote) chain.push(['cote', P.cote]);
        await orient(page, chain);
        const crumbs = (await page.locator('.ba-crumbs').first().innerText()).replace(/\s+/g, ' ');
        check(`A.${tag}.1`, `${tag} : orientation complète, sélecteur refermé, fil d’Ariane`, await page.locator('.ba-pick').count() === 0 && crumbs.includes('›'), crumbs);
        const m = { etapes: {} };
        const fieldsByStep = {};
        for (const st of ['orientation', 'interrogatoire', 'examen', 'synthese']) {
          await goStep(page, st);
          fieldsByStep[st] = await shownFields(page);
          if (P.id === 'neuro_avc' || P.id === 'epaule_capsulite') await shot(page, `A-${tag}-${st}`, true);
          const touched = await fillStep(page, tag);
          m.etapes[st] = { affiches: fieldsByStep[st].length, remplis: touched.length };
          const errsT = touched.filter(t => /ERREUR/.test(t));
          if (errsT.length) check(`A.${tag}.${st}.fill`, `${tag} / ${st} : remplissage sans erreur`, false, errsT.join(' | '));
        }
        const b = await getB(page, b0.id);
        const all = Object.values(fieldsByStep).flat();
        const foreign = all.filter(k => {
          const sid = k.split('.')[0];
          return !/^(prescription|anamnese|douleur|drapeaux|fonctionnel|observation|diagnostic_kine|objectifs|plan_traitement|conclusion|suivi|bilan_final|signature)$/.test(sid)
            && !(b.modules || []).includes(P.mod) ? true : false;
        });
        check(`A.${tag}.2`, `${tag} : module « ${P.mod} » activé (et seulement lui)`, JSON.stringify(b.modules) === JSON.stringify([P.mod]), JSON.stringify(b.modules));
        const missing = P.expect.filter(k => !fieldsByStep.examen.includes(k) && !fieldsByStep.interrogatoire.includes(k));
        check(`A.${tag}.3`, `${tag} : éléments clés du profil affichés (${P.expect.join(', ')})`, !missing.length, 'manquants : ' + missing.join(', '));
        // aucune section d'un autre module
        const { MODSEC } = await page.evaluate(async () => {
          const S = await import('./js/schema/index.js');
          return { MODSEC: Object.fromEntries(S.MODULES.map(mo => [mo.id, mo.sections.map(s => s.id)])) };
        });
        const otherSecs = new Set(Object.entries(MODSEC).filter(([k]) => k !== P.mod).flatMap(([, v]) => v));
        const leaked = all.filter(k => otherSecs.has(k.split('.')[0]));
        check(`A.${tag}.4`, `${tag} : seulement des éléments pertinents (aucune section d’un autre module)`, !leaked.length && !foreign.length, leaked.slice(0, 5).join(', '));
        // touched fields are stored
        const lv = leaves(b.data);
        const nStored = Object.keys(lv).length;
        check(`A.${tag}.5`, `${tag} : valeurs enregistrées (${nStored} valeurs, ${all.length} champs affichés par défaut)`, nStored >= 15, JSON.stringify(m.etapes));
        m.champsAffiches = all.length; m.valeurs = nStored;
        // count of essentials (resolver) for an empty bilan with this orientation
        m.countEssential = await page.evaluate(async (o) => {
          const A = await import('./js/schema/adaptive.js');
          const bb = { type: 'initial', modules: [], data: {}, orientation: o };
          return A.countEssential(A.buildStepPlan(bb, {}), bb);
        }, b.orientation);
        // PDF
        const pdf = await capturePdf(page, () => page.locator('.ba-footer .ba-footer-pdf').click(), `t11-A-${tag}`);
        const txt = pdfText(pdf.path);
        check(`A.${tag}.6`, `${tag} : PDF généré, ligne « Orientation » imprimée`, /Orientation/.test(txt) && P.pdf.test(txt.replace(/\s+/g, ' ')), (txt.match(/Orientation.*$/m) || [''])[0].trim());
        metrics.profils[tag] = m;
        await page.waitForTimeout(1600); // verrou anti double appui du PDF
      }

      // ---- B. « Je ne sais pas encore » ----
      const bU = await newBilan(page, pat.id);
      await openGuided(page, bU.id);
      await orient(page, [['zone', 'membre_inf'], ['articulation', 'hanche']]);
      await shot(page, 'B-profil');
      await orient(page, [['profil', 'inconnu'], ['cote', 'd']]);
      const crumbU = (await page.locator('.ba-crumbs').first().innerText()).replace(/\s+/g, ' ');
      check('B.1', '« Je ne sais pas encore » : fil d’Ariane « … › Je ne sais pas encore »', /Je ne sais pas encore/.test(crumbU), crumbU);
      await goStep(page, 'examen');
      const exU = await shownFields(page);
      const scr = await page.evaluate(async () => (await import('./js/schema/profiles/index.js')).ARTICULATIONS.hanche.screening);
      const scrFields = scr.map(r => r.split(/[:|]/)[0]).map(r => r.endsWith('_*') ? r.replace('_*', '_d') : r);
      const miss = scrFields.filter(k => !exU.includes(k));
      check('B.2', `« Je ne sais pas encore » : examen de dépistage de la hanche affiché (${scrFields.length} éléments)`, !miss.length, 'manquants : ' + miss.join(', '));
      await shot(page, 'B-depistage', true);
      await fillStep(page, 'depistage');
      // puis précision du profil : aucune perte
      const before = (await getB(page, bU.id)).data;
      await page.locator('.ba-crumb[data-level="profil"]').first().click();
      await orient(page, [['profil', 'hanche_coxarthrose']]);
      await page.waitForTimeout(800);
      const after = await getB(page, bU.id);
      check('B.3', 'Profil précisé après le dépistage : aucune donnée perdue', !lost(before, after.data).length && after.orientation.profil === 'hanche_coxarthrose', lost(before, after.data).join(', '));
      await goStep(page, 'examen');
      const exC = await shownFields(page);
      const filledKeys = [...new Set(Object.keys(leaves(after.data)).map(k => k.split('.').slice(0, 2).join('.')))].filter(k => k.startsWith('hanche'));
      const hidden = filledKeys.filter(k => !exC.includes(k) && !(k.split('.')[1] in {}));
      check('B.4', 'Valeurs du dépistage toujours affichées (rempli ⇒ essentiel)', !hidden.length, hidden.join(', '));
    } catch (e) { check('A.FATAL', 'Exception parcours par profil', false, e.stack); }
    allErrors.push(...realErrors(errors));
    await browser.close();
  }

  // =====================================================================================================
  // C. Réorientations multiples épaule → genou → lombaire → épaule, sans perte (écran + PDF)
  // =====================================================================================================
  if (run('C')) {
    const { browser, page, errors } = await L.launch({ viewport: { width: 360, height: 740 } });
    try {
      await goto(page, '#/'); await waitView(page, 'patients');
      const pat = await newPatient(page, { nom: 'Reorient' });
      const b0 = await newBilan(page, pat.id);
      await openGuided(page, b0.id);
      // épaule : flexion D 150 + Neer +, question « nuit »
      await orient(page, [['zone', 'membre_sup'], ['articulation', 'epaule'], ['profil', 'epaule_tendinopathie'], ['cote', 'd']]);
      await goStep(page, 'interrogatoire');
      await chipOf(page, 'epaule_interrogatoire', 'nuit', 'Réveils nocturnes fréquents').click();
      await goStep(page, 'examen');
      await fieldOf(page, 'epaule_amplitudes', 'actives').locator('input[aria-label^="Antépulsion"]').fill('150');
      await fieldOf(page, 'epaule_tests', 'conflit').locator('.f-test').filter({ hasText: /^Neer/ }).locator('button.f-chip').filter({ hasText: exact('+') }).click();
      await page.waitForTimeout(800);
      const snap1 = (await getB(page, b0.id)).data;
      // → genou : Lachman +, flexion G 120
      await page.locator('.ba-crumb[data-level="zone"]').first().click();
      await orient(page, [['zone', 'membre_inf'], ['articulation', 'genou'], ['profil', 'genou_lca'], ['cote', 'g']]);
      await page.waitForTimeout(700);
      let b = await getB(page, b0.id);
      check('C.1', 'Épaule → genou : aucune valeur perdue', !lost(snap1, b.data).length, lost(snap1, b.data).join(', '));
      await goStep(page, 'examen');
      await fieldOf(page, 'genou_tests', 'ligaments').locator('.f-test').filter({ hasText: /^Lachman/ }).locator('button.f-chip').filter({ hasText: exact('+') }).click();
      await fieldOf(page, 'genou_amplitudes', 'amplitudes').locator('input[aria-label^="Flexion"]').first().fill('120');
      check('C.2', 'Genou : bloc « Éléments déjà saisis — Épaule… » visible avec la valeur 150', await page.locator('.ba-block[data-kind="deja-saisi"] input[aria-label^="Antépulsion"]').evaluateAll(els => els.some(e => e.value === '150')));
      await page.waitForTimeout(800);
      const snap2 = (await getB(page, b0.id)).data;
      // → lombaire : Lasègue + G
      await page.locator('.ba-crumb[data-level="zone"]').first().click();
      await orient(page, [['zone', 'rachis'], ['articulation', 'lombaire'], ['profil', 'lombaire_radiculalgie']]);
      await page.waitForTimeout(700);
      b = await getB(page, b0.id);
      check('C.3', 'Genou → lombaire : aucune valeur perdue', !lost(snap2, b.data).length, lost(snap2, b.data).join(', '));
      check('C.4', 'Modules = épaule + genou + lombaire (données conservées)', ['epaule', 'genou', 'rachis_lombaire'].every(x => b.modules.includes(x)), JSON.stringify(b.modules));
      await goStep(page, 'examen');
      await fieldOf(page, 'lombaire_neuro', 'tests').locator('.f-test').filter({ hasText: /^Lasègue/ }).first().locator('.f-test-side').first().locator('button.f-chip').filter({ hasText: exact('+') }).click();
      await page.waitForTimeout(800);
      const deja = await page.locator('.ba-block[data-kind="deja-saisi"]').evaluateAll(els => els.map(e => e.dataset.sectionId));
      check('C.5', 'Lombaire : éléments déjà saisis de l’épaule ET du genou visibles (amplitudes, tests, interrogatoire)',
        ['epaule_amplitudes', 'epaule_tests', 'epaule_interrogatoire', 'genou_tests', 'genou_amplitudes'].every(s => deja.includes(s)), deja.join(', '));
      const lach = await page.locator('.ba-block[data-section-id="genou_tests"] .f-test').filter({ hasText: /^Lachman/ }).locator('button.f-chip[aria-checked="true"]').count();
      check('C.6', '« Déjà saisis » : Lachman + toujours coché à l’écran', lach === 1);
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot(page, 'C-lombaire-deja-saisis', true);
      const snap3 = (await getB(page, b0.id)).data;
      // → retour épaule
      await page.locator('.ba-crumb[data-level="zone"]').first().click();
      await orient(page, [['zone', 'membre_sup'], ['articulation', 'epaule'], ['profil', 'epaule_tendinopathie'], ['cote', 'd']]);
      await page.waitForTimeout(800);
      b = await getB(page, b0.id);
      check('C.7', 'Lombaire → épaule : toutes les valeurs (épaule, genou, lombaire) conservées', !lost(snap3, b.data).length, lost(snap3, b.data).join(', '));
      check('C.8', 'Retour épaule : modules genou et lombaire conservés (ils contiennent des données)', ['epaule', 'genou', 'rachis_lombaire'].every(x => b.modules.includes(x)), JSON.stringify(b.modules));
      // navigation arrière via « Niveau précédent »
      await page.locator('.ba-crumb[data-level="cote"]').first().click();
      await page.locator('.ba-pick-foot button', { hasText: 'Niveau précédent' }).click();
      check('C.9', '« ‹ Niveau précédent » : retour au choix du profil', await page.locator('.ba-pick[data-level="profil"]').count() === 1);
      await page.locator('.ba-pick-foot button', { hasText: 'Fermer' }).click().catch(() => {});
      const pdf = await capturePdf(page, () => page.locator('.ba-footer .ba-footer-pdf').click(), 't11-C-reorientations');
      const txt = pdfText(pdf.path).replace(/\s+/g, ' ');
      check('C.10', 'PDF : valeurs des 3 orientations imprimées (150, Neer, Lachman, Lasègue, réveils nocturnes)',
        /150/.test(txt) && /Neer/.test(txt) && /Lachman/.test(txt) && /Lasègue/.test(txt) && /[Rr]éveils nocturnes/.test(txt), txt.slice(0, 0));
    } catch (e) { check('C.FATAL', 'Exception réorientations', false, e.stack); }
    allErrors.push(...realErrors(errors));
    await browser.close();
  }

  // =====================================================================================================
  // D. Bilan V1 (sans orientation) ouvert dans la vue guidée
  // =====================================================================================================
  if (run('D')) {
    const { browser, page, errors } = await L.launch({ viewport: { width: 360, height: 740 } });
    try {
      await goto(page, '#/'); await waitView(page, 'patients');
      const pat = await newPatient(page, { nom: 'Ancien', profession: '', medecinPrescripteur: '' });
      const b0 = await newBilan(page, pat.id, { modules: [] });
      await page.goto(L.BASE + '#/bilan/' + b0.id + '/complet'); await page.waitForSelector('.be-root');
      // modules épaule + genou, saisie dans la vue complète (V1)
      await L.openSection(page, '__modules');
      await page.locator('#be-sec-__modules button.f-chip', { hasText: 'Épaule' }).click();
      await page.locator('#be-sec-__modules button.f-chip', { hasText: 'Genou' }).click();
      await L.openSection(page, 'prescription');
      await L.fieldIn(page, 'prescription', 'motif').locator('textarea').fill('Douleurs épaule et genou (texte libre V1)');
      await L.openSection(page, 'anamnese');
      await L.fieldIn(page, 'anamnese', 'histoire').locator('textarea').fill('Histoire saisie dans la vue complète');
      await L.fieldIn(page, 'anamnese', 'aides_techniques').locator('textarea, input').first().fill('Canne (champ redondant V1)').catch(() => {});
      await L.openSection(page, 'douleur');
      await L.fieldIn(page, 'douleur', 'eva_actuelle').locator('button.f-eva-btn', { hasText: exact('4') }).click();
      await L.openSection(page, 'epaule_amplitudes');
      await L.fieldIn(page, 'epaule_amplitudes', 'actives').locator('input[aria-label^="Antépulsion"][aria-label$=" G"]').fill('170').catch(async () => {
        await L.fieldIn(page, 'epaule_amplitudes', 'actives').locator('input').first().fill('170'); });
      await L.fieldIn(page, 'epaule_amplitudes', 'actives').locator('input[aria-label^="Rotation médiale"]').last().fill('40').catch(() => {});
      await L.openSection(page, 'genou_tests');
      await L.fieldIn(page, 'genou_tests', 'menisques').locator('.f-test').filter({ hasText: /^McMurray/ }).locator('button.f-chip').filter({ hasText: exact('+') }).first().click();
      await L.openSection(page, 'conclusion');
      await L.fieldIn(page, 'conclusion', 'conclusion').locator('textarea').fill('Conclusion V1');
      await page.waitForTimeout(900);
      const v1 = await getB(page, b0.id);
      check('D.0', 'Bilan V1 créé par la vue complète : aucune orientation', !v1.orientation && v1.modules.length === 2, JSON.stringify(v1.modules));
      await openGuided(page, b0.id);
      const crumb = await page.locator('.ba-crumbs').first().innerText();
      check('D.1', 'Vue guidée : « Orientation à préciser », choix de la zone proposé', /Orientation à préciser/.test(crumb) && await page.locator('.ba-pick[data-level="zone"]').count() === 1, crumb);
      // chaque valeur saisie est visible quelque part dans la vue guidée
      const shown = new Set();
      for (const st of ['orientation', 'interrogatoire', 'examen', 'synthese']) { await goStep(page, st); (await shownFields(page)).forEach(k => shown.add(k)); if (st === 'examen') await shot(page, 'D-v1-examen', true); }
      const filled = [...new Set(Object.keys(leaves(v1.data)).map(k => k.split('.').slice(0, 2).join('.')))];
      const notShown = filled.filter(k => !shown.has(k));
      check('D.2', `Toutes les valeurs V1 sont visibles dans la vue guidée sans rien ouvrir (${filled.length} champs)`, !notShown.length, 'non affichés : ' + notShown.join(', '));
      await page.waitForTimeout(800);
      const v1b = await getB(page, b0.id);
      check('D.3', 'Ouverture en vue guidée : aucune donnée perdue ni modifiée (ajouts limités aux pré-remplissages / brouillon du diagnostic, QA-101)', !lost(v1.data, v1b.data).length && onlyPrefill(v1.data, v1b.data),
        `perdu : ${lost(v1.data, v1b.data).join(', ')} ; ajouté : ${lost(v1b.data, v1.data).join(', ')} ; modules ${JSON.stringify(v1.modules)} → ${JSON.stringify(v1b.modules)}`);
      // orienter ensuite vers l'épaule : genou conservé en « déjà saisis »
      await goStep(page, 'orientation');
      await orient(page, [['zone', 'membre_sup'], ['articulation', 'epaule'], ['profil', 'epaule_tendinopathie'], ['cote', 'g']]);
      await page.waitForTimeout(800);
      const v1c = await getB(page, b0.id);
      check('D.4', 'Bilan V1 orienté ensuite (épaule) : aucune perte, genou conservé', !lost(v1.data, v1c.data).length && v1c.modules.includes('genou'), JSON.stringify(v1c.modules));
      await goStep(page, 'examen');
      const ex = await shownFields(page);
      check('D.5', 'Après orientation : McMurray (genou) visible en « Éléments déjà saisis »', ex.includes('genou_tests.menisques') && await page.locator('.ba-block[data-kind="deja-saisi"][data-section-id="genou_tests"]').count() === 1);
      check('D.6', 'Valeur G 170 visible (côté G choisi) ', await fieldOf(page, 'epaule_amplitudes', 'actives').locator('input').evaluateAll(els => els.some(e => e.value === '170')));
    } catch (e) { check('D.FATAL', 'Exception bilan V1', false, e.stack); }
    allErrors.push(...realErrors(errors));
    await browser.close();
  }

  // D2. Bilan réellement créé par la V1.0 (b93521f), puis mise à jour de l'application (même origine) vers la V1.1.
  if (run('D') && process.env.KB_ROOT_V10) {
    const port = 8799;
    const srv = switchableServer(port);
    srv.setRoot(process.env.KB_ROOT_V10);
    await srv.listen();
    const base = `http://127.0.0.1:${port}/`;
    const { browser, page, errors } = await L.launch({ viewport: { width: 360, height: 740 } });
    try {
      await page.goto(base + '#/'); await page.waitForSelector('#app .view[data-route="patients"]');
      const pat = await newPatient(page, { nom: 'Version-Un' });
      const b0 = await newBilan(page, pat.id);
      await page.goto(base + '#/bilan/' + b0.id); await page.waitForSelector('.be-root', { timeout: 10000 });
      check('D2.0', 'V1.0 (b93521f) : #/bilan/:id ouvre l’éditeur V1', await page.locator('.ba-root').count() === 0);
      await L.openSection(page, '__modules');
      await page.locator('#be-sec-__modules button.f-chip', { hasText: 'Genou' }).click();
      await L.openSection(page, 'prescription');
      await L.fieldIn(page, 'prescription', 'motif').locator('textarea').fill('Gonalgie (bilan V1.0)');
      await L.openSection(page, 'douleur');
      await L.fieldIn(page, 'douleur', 'eva_actuelle').locator('button.f-eva-btn', { hasText: exact('6') }).click();
      await L.openSection(page, 'genou_amplitudes');
      await L.fieldIn(page, 'genou_amplitudes', 'amplitudes').locator('input').first().fill('115');
      await L.openSection(page, 'drapeaux');
      await L.fieldIn(page, 'drapeaux', 'rouges').locator('button.f-chip').first().click();
      await page.waitForTimeout(1000);
      const v10 = await idb(page, 'bilans', b0.id);
      // « publication » de la V1.1 sur la même origine
      srv.setRoot(L.BASE && process.env.KB_ROOT ? process.env.KB_ROOT : path.join(__dirname, '..', '..'));
      await page.goto(base + '#/'); await page.reload(); await page.waitForSelector('#app .view[data-route="patients"]');
      await page.goto(base + '#/bilan/' + b0.id); await page.waitForSelector('.ba-root', { timeout: 10000 }); await page.waitForTimeout(400);
      check('D2.1', 'Après mise à jour V1.1 : le bilan V1.0 s’ouvre dans la vue guidée', await page.locator('.ba-root').count() === 1);
      const shown = new Set();
      for (const st of ['orientation', 'interrogatoire', 'examen', 'synthese']) { await page.locator(`.ba-step[data-step="${st}"]`).click(); await page.waitForTimeout(300); (await shownFields(page)).forEach(k => shown.add(k)); }
      // « Aucun drapeau rouge » seul est représenté par le raccourci coché (liste repliée) : vérifié à part.
      const filled = [...new Set(Object.keys(leaves(v10.data)).map(k => k.split('.').slice(0, 2).join('.')))].filter(k => k !== 'drapeaux.rouges');
      await page.locator('.ba-step[data-step="interrogatoire"]').click(); await page.waitForTimeout(300);
      const aucunOn = await page.locator('.ba-sc[data-shortcut="aucun-drapeau"]').getAttribute('aria-pressed');
      check('D2.2', `Bilan V1.0 : toutes les valeurs visibles en vue guidée (${filled.length} champs + « Aucun drapeau rouge » coché)`, filled.every(k => shown.has(k)) && aucunOn === 'true', filled.filter(k => !shown.has(k)).join(', ') + ' aucun=' + aucunOn);
      await page.waitForTimeout(800);
      const v11 = await idb(page, 'bilans', b0.id);
      check('D2.3', 'Bilan V1.0 : aucune donnée perdue ni modifiée à l’ouverture (ajouts limités aux pré-remplissages / brouillon du diagnostic, QA-101)', !lost(v10.data, v11.data).length && onlyPrefill(v10.data, v11.data),
        `perdu : ${lost(v10.data, v11.data).join(', ')} ; ajouté : ${lost(v11.data, v10.data).join(', ')}`);
    } catch (e) { check('D2.FATAL', 'Exception bilan V1.0 réel', false, e.stack); }
    allErrors.push(...realErrors(errors));
    await browser.close();
    srv.close();
  }

  // =====================================================================================================
  // E. Bilans intermédiaire et final (création par l'interface), F. côté, G. raccourcis, H. alerte, I. pré-remplissages,
  // J. programme
  // =====================================================================================================
  if (run('E')) {
    const { browser, page, errors } = await L.launch({ viewport: { width: 360, height: 740 } });
    try {
      await goto(page, '#/'); await waitView(page, 'patients');
      const pat = await newPatient(page, { nom: 'Suivi', profession: 'Maçon', medecinPrescripteur: 'Dr Fictif' });
      // initial par l'interface
      await page.goto(L.BASE + '#/patient/' + pat.id); await waitView(page, 'patient');
      await page.locator('button', { hasText: 'Commencer le bilan initial' }).click();
      await page.waitForSelector('.sheet input[name="bilan-type"]'); await page.waitForTimeout(300);
      await page.locator('.sheet input[type="date"]').fill('2026-11-02');
      await page.locator('.sheet button[type="submit"]').click();
      await page.waitForSelector('.ba-root'); await page.waitForTimeout(300);
      const idI = decodeURIComponent(page.url().split('#/bilan/')[1].split('/')[0]);
      // I. pré-remplissages
      await page.waitForTimeout(800);
      let b = await getB(page, idI);
      check('I.1', 'Pré-remplissage : profession et prescripteur depuis la fiche patient', b.data?.anamnese?.profession === 'Maçon' && b.data?.prescription?.prescripteur === 'Dr Fictif', JSON.stringify([b.data?.anamnese, b.data?.prescription]));
      await orient(page, [['zone', 'membre_sup'], ['articulation', 'epaule'], ['profil', 'epaule_tendinopathie'], ['cote', 'd']]);
      await fieldOf(page, 'prescription', 'nb_seances').locator('input').fill('15');
      // F. côté unique / côté sain
      await goStep(page, 'examen');
      const head = async () => (await fieldOf(page, 'epaule_amplitudes', 'actives').locator('thead th').allTextContents()).map(t => t.trim()).join(',');
      check('F.1', 'Côté D : seule la colonne D', await head() === 'Mouvement,D,Norme', await head());
      check('F.1b', 'Côté D : MMT et tests sur le côté D seulement', await fieldOf(page, 'epaule_musculaire', 'testing').locator('thead th').allTextContents().then(t => t.join(',')) === 'Muscle,D'
        && await fieldOf(page, 'epaule_tests', 'conflit').locator('.f-side-label').allTextContents().then(t => t.every(x => x.trim() === 'D')));
      // G. raccourcis : seulement les cases vides
      await fieldOf(page, 'epaule_amplitudes', 'actives').locator('input[aria-label^="Antépulsion"]').fill('150');
      await fieldOf(page, 'epaule_musculaire', 'testing').locator('select[aria-label^="Supra"]').selectOption('3');
      await page.waitForTimeout(700);
      await block(page, 'epaule_amplitudes').locator('.ba-sc[data-shortcut="rom-normal"]').click();
      await block(page, 'epaule_musculaire').locator('.ba-sc[data-shortcut="mmt-5"]').click();
      await page.waitForTimeout(800);
      b = await getB(page, idI);
      const act = b.data.epaule_amplitudes.actives, mmt = b.data.epaule_musculaire.testing;
      check('G.1', '« Amplitudes normales » : 150 conservé, cases vides = norme, rien côté G', act.flexion.d === 150 && act.abduction.d === 180 && act.re1.d === 60 && !act.flexion.g, JSON.stringify(act));
      check('G.2', '« 5/5 partout » : Supra 3 conservé, autres 5, rien côté G', mmt.supra.d === '3' && mmt.infra.d === '5' && !mmt.infra.g, JSON.stringify(mmt));
      await block(page, 'epaule_amplitudes').locator('.ba-sc[data-shortcut="rom-normal"]').click();
      await page.waitForTimeout(400);
      const toastNone = (await page.locator('.toast').allTextContents()).join(' | ');
      check('G.3', 'Raccourci relancé : « Aucune case vide à remplir », rien d’écrasé', /Aucune case vide/.test(toastNone) && (await getB(page, idI)).data.epaule_amplitudes.actives.flexion.d === 150, toastNone);
      // côté sain
      await page.locator('.ba-switch').click(); await page.waitForTimeout(300);
      check('F.2', '« Comparer au côté sain (G) » : colonnes G et D', await head() === 'Mouvement,G,D,Norme', await head());
      await fieldOf(page, 'epaule_amplitudes', 'actives').locator('input[aria-label^="Antépulsion"][aria-label$=" G"]').fill('180');
      await page.locator('.ba-switch').click(); await page.waitForTimeout(500);
      check('F.3', 'Comparaison désactivée après saisie du côté sain : la colonne G reste affichée (valeur visible)', await head() === 'Mouvement,G,D,Norme', await head());
      // H. drapeau rouge
      await goStep(page, 'interrogatoire');
      await page.locator('.ba-sc[data-shortcut="aucun-drapeau"]').click(); await page.waitForTimeout(200);
      check('H.0', '« Aucun drapeau rouge » : pas de bannière', await page.locator('.be-alert:not([hidden])').count() === 0);
      await page.locator('.ba-sc[data-shortcut="aucun-drapeau"]').click(); await page.waitForTimeout(200);
      await page.locator('.ba-sc[data-shortcut="signaler-drapeau"]').click(); await page.waitForTimeout(200);
      await chipOf(page, 'drapeaux', 'rouges', 'Fièvre, frissons, altération de l\'état général').click().catch(async () => {
        await fieldOf(page, 'drapeaux', 'rouges').locator('button.f-chip').nth(1).click(); });
      await page.waitForTimeout(400);
      check('H.1', 'Drapeau rouge coché : bannière d’alerte + pastille ⚠ dans l’en-tête', await page.locator('.be-alert:not([hidden])').count() === 1 && await page.locator('.be-alert-chip:not([hidden])').count() === 1);
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot(page, 'H-alerte');
      await page.locator('.be-alert-link').first().click(); await page.waitForTimeout(400);
      check('H.2', 'Lien de la bannière : reste sur l’étape des drapeaux rouges', await page.locator('.ba-step.is-current[data-step="interrogatoire"]').count() === 1);
      // décocher le drapeau (bilan de suivi plus lisible)
      await fieldOf(page, 'drapeaux', 'rouges').locator('button.f-chip.is-on').first().click(); await page.waitForTimeout(200);
      // I. nb_seances
      await goStep(page, 'synthese');
      await page.waitForTimeout(700);
      b = await getB(page, idI);
      check('I.2', 'Pré-remplissage : séances envisagées = séances prescrites (15)', b.data?.plan_traitement?.nb_seances === 15, String(b.data?.plan_traitement?.nb_seances));
      // J. programme depuis la vue guidée
      await page.locator('.ba-footer .be-prog-btn').click();
      await waitView(page, 'programme');
      const nSugg = await page.locator('.pe-sugg-list > li').count();
      check('J.1', `Programme d’exercices ouvert depuis la vue guidée (${nSugg} suggestions)`, nSugg > 0);
      const addAll = page.locator('button', { hasText: /Tout ajouter|Ajouter les suggestions|Ajouter tout/ }).first();
      if (await addAll.count()) await addAll.click(); else await page.locator('.pe-sugg-list > li button').first().click();
      await page.waitForTimeout(800);
      const progPdf = await capturePdf(page, () => page.locator('.pe-footer .btn-primary').click(), 't11-J-programme');
      check('J.2', 'PDF programme patient généré depuis le parcours guidé', fs.statSync(progPdf.path).size > 3000, progPdf.suggested);
      await page.locator('.topbar-back, .be-back').first().click();
      await page.waitForSelector('.ba-root', { timeout: 10000 });
      check('J.3', 'Retour du programme : vue guidée', !/\/complet$/.test(page.url()));
      const nProg = (await getB(page, idI)).programme?.items?.length || 0;
      check('J.4', 'Programme enregistré dans le bilan, compteur du pied de page', nProg > 0 && (await page.locator('.ba-footer .be-count').textContent()).trim() === String(nProg), String(nProg));

      // E. bilan intermédiaire créé par l'interface (fiche patient > + Nouveau bilan)
      await page.goto(L.BASE + '#/patient/' + pat.id); await waitView(page, 'patient');
      await page.locator('button', { hasText: '+ Nouveau bilan' }).click();
      await page.waitForSelector('.sheet input[name="bilan-type"]'); await page.waitForTimeout(300);
      await page.locator('.sheet input[name="bilan-type"][value="intermediaire"]').check();
      await page.locator('.sheet input[type="date"]').fill('2026-12-01');
      await page.locator('.sheet button[type="submit"]').click();
      await page.waitForSelector('.ba-root'); await page.waitForTimeout(500);
      const idM = decodeURIComponent(page.url().split('#/bilan/')[1].split('/')[0]);
      let bm = await getB(page, idM);
      check('E.1', 'Bilan intermédiaire créé par l’interface : orientation du bilan précédent reprise', bm.orientation?.profil === 'epaule_tendinopathie' && bm.orientation?.cote === 'd', JSON.stringify(bm.orientation));
      check('E.2', 'Intermédiaire : bloc « Traitement effectué et évolution » (suivi) à l’étape 1', await block(page, 'suivi').count() === 1);
      await shot(page, 'E-intermediaire-etape1', true);
      await fieldOf(page, 'suivi', 'nb_seances_effectuees').locator('input').fill('10');
      await chipOf(page, 'suivi', 'evolution_inattendue', 'Aucun signe d\'évolution inattendue').click();
      await fieldOf(page, 'suivi', 'resultats').locator('textarea').fill('Gain de 20° en antépulsion.').catch(() => {});
      await goStep(page, 'examen');
      const prevBtn = block(page, 'epaule_amplitudes').locator('.ba-prev-btn');
      check('E.3', '« ↺ Reprendre (02/11/2026) » proposé sur le bloc Amplitudes', /02\/11\/2026/.test(await prevBtn.textContent().catch(() => '')));
      await prevBtn.click(); await page.locator('.modal .btn-primary').click(); await page.waitForTimeout(500);
      await fieldOf(page, 'epaule_amplitudes', 'actives').locator('input[aria-label^="Antépulsion"][aria-label$=" D"]').fill('170');
      await page.waitForTimeout(800);
      bm = await getB(page, idM);
      check('E.4', 'Reprise puis correction : antépulsion D 170, abduction D reprise (180)', bm.data.epaule_amplitudes.actives.flexion.d === 170 && bm.data.epaule_amplitudes.actives.abduction.d === 180, JSON.stringify(bm.data.epaule_amplitudes.actives));
      const pdfM = await capturePdf(page, () => page.locator('.ba-footer .ba-footer-pdf').click(), 't11-E-intermediaire');
      const tM = pdfText(pdfM.path).replace(/[ \t]+/g, ' ');
      check('E.5', 'PDF intermédiaire : section suivi (10 séances) et tableau « Évolution » (150 → 170)', /TRAITEMENT EFFECTU/i.test(tM) && /Évolution/.test(tM) && /150/.test(tM) && /170/.test(tM), (tM.match(/Antépulsion.*$/m) || [''])[0]);
      await page.waitForTimeout(1600);
      // final
      await page.goto(L.BASE + '#/patient/' + pat.id); await waitView(page, 'patient');
      await page.locator('button', { hasText: '+ Nouveau bilan' }).click();
      await page.waitForSelector('.sheet input[name="bilan-type"]'); await page.waitForTimeout(300);
      await page.locator('.sheet input[name="bilan-type"][value="final"]').check();
      await page.locator('.sheet input[type="date"]').fill('2026-12-20');
      await page.locator('.sheet button[type="submit"]').click();
      await page.waitForSelector('.ba-root'); await page.waitForTimeout(500);
      const idF = decodeURIComponent(page.url().split('#/bilan/')[1].split('/')[0]);
      check('E.6', 'Bilan final : bloc suivi à l’étape 1', await block(page, 'suivi').count() === 1);
      await goStep(page, 'examen');
      const prevF = block(page, 'epaule_amplitudes').locator('.ba-prev-btn');
      check('E.7', 'Bilan final : reprise proposée depuis le bilan le plus récent (01/12/2026)', /01\/12\/2026/.test(await prevF.textContent().catch(() => '')), await prevF.textContent().catch(() => ''));
      await fieldOf(page, 'epaule_amplitudes', 'actives').locator('input[aria-label^="Antépulsion"][aria-label$=" D"]').fill('175');
      await goStep(page, 'synthese');
      const finalFields = await shownFields(page);
      check('E.8', 'Bilan final : conclusion / propositions en essentiel à l’étape 4', finalFields.some(k => /^conclusion\./.test(k)), finalFields.filter(k => /^conclusion/.test(k)).join(', '));
      await page.waitForTimeout(800);
      const pdfF = await capturePdf(page, () => page.locator('.ba-footer .ba-footer-pdf').click(), 't11-E-final');
      const tF = pdfText(pdfF.path);
      check('E.9', 'PDF final : évolution sur 3 bilans (150, 170, 175)', /150/.test(tF) && /170/.test(tF) && /175/.test(tF));
      void idF;
    } catch (e) { check('E.FATAL', 'Exception intermédiaire / final / raccourcis', false, e.stack); }
    allErrors.push(...realErrors(errors));
    await browser.close();
  }

  // =====================================================================================================
  // K. Sauvegarde chiffrée : export → effacement → import → bilan guidé intact
  // =====================================================================================================
  if (run('K')) {
    const { browser, page, errors } = await L.launch({ viewport: { width: 360, height: 740 } });
    try {
      await goto(page, '#/'); await waitView(page, 'patients');
      const pat = await newPatient(page, { nom: 'Sauvegarde' });
      const b0 = await newBilan(page, pat.id, {
        modules: ['genou', 'epaule'],
        orientation: { zone: 'membre_inf', articulation: 'genou', profil: 'genou_gonarthrose', cote: 'g', comparer: false },
        data: { douleur: { eva_actuelle: 4 }, genou_amplitudes: { amplitudes: { flexion: { g: 110 } } }, epaule_tests: { conflit: { neer: { d: 'pos' } } },
          prescription: { motifs: ['douleur'] } },
      });
      const before = await getB(page, b0.id);
      const PW = 'Recette V1.1 fictive';
      await page.click('a[href="#/reglages"]'); await waitView(page, 'settings');
      await page.locator('button', { hasText: 'Exporter une sauvegarde' }).click();
      await page.waitForSelector('.sheet input[name="backup-password"]'); await page.waitForTimeout(350);
      await page.fill('.sheet input[name="backup-password"]', PW);
      await page.fill('.sheet input[name="backup-password-confirm"]', PW);
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.locator('.sheet button[type="submit"]').click()]);
      const bk = path.join(L.OUT, 't11-sauvegarde.json'); await dl.saveAs(bk);
      const raw = fs.readFileSync(bk, 'utf8');
      check('K.1', 'Export chiffré : orientation et données non lisibles en clair', JSON.parse(raw).format === 'encrypted' && !raw.includes('gonarthrose') && !raw.includes('Sauvegarde'));
      await page.waitForTimeout(500);
      await page.locator('button', { hasText: 'Effacer toutes les données' }).click();
      await page.waitForSelector('.modal'); await page.waitForTimeout(250);
      await page.locator('.modal button', { hasText: 'Continuer' }).click(); await page.waitForTimeout(400);
      await page.locator('.modal button', { hasText: 'Tout effacer' }).click();
      await waitView(page, 'patients');
      check('K.2', 'Effacement : base vide', (await idb(page, 'bilans')).length === 0);
      await page.click('a[href="#/reglages"]'); await waitView(page, 'settings');
      const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('button', { hasText: 'Restaurer un fichier' }).click()]);
      await fc.setFiles(bk); await page.waitForTimeout(500);
      await page.fill('.sheet input[name="backup-unlock"]', PW);
      await page.locator('.sheet button[type="submit"]').click(); await page.waitForTimeout(3000);
      await page.locator('.modal button', { hasText: 'Restaurer' }).click(); await page.waitForTimeout(1200);
      const after = await idb(page, 'bilans', b0.id);
      check('K.3', 'Import : bilan restauré identique (orientation, modules, données)', after && JSON.stringify(after.orientation) === JSON.stringify(before.orientation)
        && JSON.stringify(after.modules) === JSON.stringify(before.modules) && JSON.stringify(after.data) === JSON.stringify(before.data), JSON.stringify(after?.orientation));
      await openGuided(page, b0.id);
      const crumbs = (await page.locator('.ba-crumbs').first().innerText()).replace(/\s+/g, ' ');
      check('K.4', 'Bilan restauré ouvert en vue guidée : « Membre inférieur › Genou › Gonarthrose (G) »', /Membre inférieur › Genou › .*\(G\)/.test(crumbs), crumbs);
      await goStep(page, 'examen');
      check('K.5', 'Bilan restauré : valeurs visibles (flexion G 110, Neer épaule en « déjà saisis »)',
        await fieldOf(page, 'genou_amplitudes', 'amplitudes').locator('input').evaluateAll(els => els.some(e => e.value === '110'))
        && await page.locator('.ba-block[data-kind="deja-saisi"][data-section-id="epaule_tests"]').count() === 1);
    } catch (e) { check('K.FATAL', 'Exception sauvegarde', false, e.stack); }
    allErrors.push(...realErrors(errors));
    await browser.close();
  }

  // =====================================================================================================
  // L. Hors ligne (service worker actif) : fiche papier vierge, vue guidée, PDF
  // =====================================================================================================
  if (run('L')) {
    const { browser, context, page, errors } = await L.launch({ viewport: { width: 360, height: 740 }, serviceWorkers: 'allow' });
    try {
      await goto(page, '#/'); await waitView(page, 'patients');
      await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 20000 });
      // attendre la fin du précache
      await page.waitForFunction(async () => { let n = 0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).length; return n > 40; }, null, { timeout: 30000, polling: 500 }).catch(() => {});
      const pat = await newPatient(page, { nom: 'Horsligne' });
      const b0 = await newBilan(page, pat.id);
      await context.setOffline(true);
      await page.reload(); await waitView(page, 'patients');
      const fp = await capturePdf(page, () => page.locator('button', { hasText: 'Fiche papier vierge' }).click(), 't11-L-fiche-hors-ligne').catch(e => ({ err: e.message }));
      check('L.1', 'Hors ligne : fiche papier vierge (1 page)', fp.path && pagesOf(fp.path) === 1, fp.err || fp.suggested);
      await page.goto(L.BASE + '#/patient/' + pat.id); await waitView(page, 'patient');
      await page.waitForTimeout(1600);
      const fp2 = await capturePdf(page, () => page.locator('button', { hasText: 'Fiche papier pré-remplie' }).click(), 't11-L-fiche-preremplie-hors-ligne').catch(e => ({ err: e.message }));
      check('L.2', 'Hors ligne : fiche papier pré-remplie (1 page)', fp2.path && pagesOf(fp2.path) === 1, fp2.err || fp2.suggested);
      await openGuided(page, b0.id);
      await orient(page, [['zone', 'membre_inf'], ['articulation', 'cheville_pied'], ['profil', 'cheville_entorse'], ['cote', 'd']]);
      await goStep(page, 'examen');
      const nEx = (await shownFields(page)).length;
      check('L.3', `Hors ligne : vue guidée, orientation et examen (${nEx} champs)`, nEx > 3);
      await fillStep(page, 'horsligne');
      const pdf = await capturePdf(page, () => page.locator('.ba-footer .ba-footer-pdf').click(), 't11-L-bilan-hors-ligne').catch(e => ({ err: e.message }));
      check('L.4', 'Hors ligne : PDF du bilan depuis la vue guidée', pdf.path && fs.statSync(pdf.path).size > 5000, pdf.err || pdf.suggested);
      await context.setOffline(false);
    } catch (e) { check('L.FATAL', 'Exception hors ligne', false, e.stack); }
    allErrors.push(...realErrors(errors));
    await browser.close();
  }

  // =====================================================================================================
  // M. Débordement 320 / 360 px, accessibilité de base (noms accessibles, cibles ≥ 44 px)
  // =====================================================================================================
  if (run('M')) {
    for (const width of [320, 360]) {
      const { browser, page, errors } = await L.launch({ viewport: { width, height: 740 } });
      try {
        await goto(page, '#/'); await waitView(page, 'patients');
        const pat = await newPatient(page, { nom: 'Débordement-Nom-Très-Long-Delaroche-Saint-Martin', prenom: 'Marie-Antoinette' });
        const b0 = await newBilan(page, pat.id);
        await openGuided(page, b0.id);
        const problems = [], small = [], unnamed = [];
        const auditHere = async (label) => {
          const a = await audit(page);
          if (a.overflow || a.wide.length) problems.push(`${label}: ${a.wide.slice(0, 3).join(', ') || 'scrollWidth ' + a.sw}`);
          a.small.filter(s => /ba-choice|ba-sc|ba-crumb|ba-step|ba-more|f-chip|ba-switch|ba-footer|be-prog|ba-next|f-eva/.test(s)).forEach(s => small.push(`${label}: ${s}`));
          const un = await page.$$eval('button, [role="button"], [role="switch"], a[href]', els => els.filter(e => {
            const st = getComputedStyle(e); if (st.display === 'none' || st.visibility === 'hidden' || e.closest('[hidden]')) return false;
            const n = (e.getAttribute('aria-label') || e.textContent || e.getAttribute('title') || '').trim();
            return !n;
          }).map(e => e.outerHTML.slice(0, 80)));
          un.forEach(u => unnamed.push(`${label}: ${u}`));
        };
        await auditHere('zone');
        for (const [lvl, v] of [['zone', 'autres'], ['articulation', 'neuro'], ['profil', 'neuro_peripherique'], ['cote', 'g']]) {
          await auditHere(`choix-${lvl}`);
          await page.locator(`.ba-pick[data-level="${lvl}"] .ba-choice[data-value="${v}"]`).click(); await page.waitForTimeout(150);
        }
        for (const st of ['orientation', 'interrogatoire', 'examen', 'synthese']) {
          await goStep(page, st);
          await auditHere(st);
          const mores = page.locator('.ba-more');
          for (let i = 0; i < Math.min(await mores.count(), 3); i++) { await mores.nth(i).click(); await page.waitForTimeout(100); }
          await auditHere(st + '+plus');
          if (width === 320) await shot(page, `M-320-${st}`, true);
        }
        // réorientation vers un profil au libellé long
        await page.locator('.ba-crumb[data-level="zone"]').first().click();
        await orient(page, [['zone', 'membre_inf'], ['articulation', 'genou'], ['profil', 'genou_femoro_patellaire'], ['cote', 'bilat']]);
        await auditHere('genou-bilat');
        await goStep(page, 'examen'); await auditHere('genou-bilat-examen');
        check(`M.${width}.1`, `${width} px : aucun débordement horizontal (toutes les étapes, « Plus » ouverts)`, !problems.length, problems.slice(0, 5).join(' | '));
        check(`M.${width}.2`, `${width} px : puces / boutons principaux ≥ 44 px (échec connu à 360 px : QA-104, préexistant V1.0)`, !small.length, [...new Set(small)].slice(0, 8).join(' | '));
        check(`M.${width}.3`, `${width} px : tous les boutons et liens visibles ont un nom accessible`, !unnamed.length, [...new Set(unnamed)].slice(0, 4).join(' | '));
        // noms des boutons d'étape et du fil d'Ariane
        const names = await page.$$eval('.ba-step, .ba-crumb, .ba-footer button', els => els.map(e => e.getAttribute('aria-label') || e.textContent.trim()));
        check(`M.${width}.4`, `${width} px : étapes, fil d’Ariane et pied de page nommés explicitement`, names.every(n => n.length >= 2), names.join(' | '));
      } catch (e) { check(`M.${width}.FATAL`, 'Exception audit', false, e.stack); }
      allErrors.push(...realErrors(errors));
      await browser.close();
    }
  }

  // =====================================================================================================
  // N. Mesure : touchers / saisies de 3 bilans courants, vue guidée et vue complète (même contenu)
  // =====================================================================================================
  if (run('N')) {
    const { browser, page, errors } = await L.launch({ viewport: { width: 360, height: 740 } });
    const res = {};
    try {
      await goto(page, '#/'); await waitView(page, 'patients');
      const S = await page.evaluate(async () => {
        const s = await import('./js/schema/index.js');
        const all = [...s.COMMON_SECTIONS, ...s.MODULES.flatMap(m => m.sections)];
        const out = {};
        for (const sec of all) for (const f of sec.fields) out[`${sec.id}.${f.id}`] = { type: f.type, bilateral: !!f.bilateral,
          options: (f.options || []).map(o => [String(o.value), o.label]), subs: (f.movements || f.muscles || f.tests || []).map(x => [x.id, x.label]) };
        return out;
      });
      const optLabel = (key, v) => { if (v === true) return 'Oui'; if (v === false) return 'Non'; const o = S[key].options.find(x => x[0] === String(v)); if (!o) throw new Error(`option ${key}=${v}`); return o[1]; };
      const subLabel = (key, id) => { const x = S[key].subs.find(y => y[0] === id); if (!x) throw new Error(`sous-élément ${key}.${id}`); return x[1]; };
      const SIDE = { g: 'G', d: 'D', v: 'Valeur' };

      // Contenu clinique de chaque bilan (identique dans les deux vues). sc = raccourci (vue guidée seulement).
      const BILANS = {
        'Épaule — tendinopathie (D)': {
          ori: [['zone', 'membre_sup'], ['articulation', 'epaule'], ['profil', 'epaule_tendinopathie'], ['cote', 'd']], module: 'Épaule',
          steps: [
            [['chip', 'prescription.motifs', 'douleur'], ['type', 'prescription.diagnostic_medical', 'Tendinopathie du supra-épineux'], ['type', 'prescription.nb_seances', '12'],
              ['chip', 'anamnese.mode_debut', 'progressif'], ['chip', 'anamnese.anciennete', 'chronique']],
            [['sc', 'drapeaux_rouges', 'aucun-drapeau', ['chip', 'drapeaux.rouges', 'aucun']], ['eva', 'douleur.eva_actuelle', 5], ['eva', 'douleur.eva_max', 7], ['chip', 'douleur.type', 'mecanique'], ['chip', 'douleur.horaire', 'nuit'],
              ['chip', 'anamnese.antecedents', 'aucun'], ['chip', 'epaule_interrogatoire.nuit', 'reveils'], ['chip', 'epaule_interrogatoire.bras_leves', true], ['chip', 'epaule_interrogatoire.infiltrations', 'aucune'],
              ['chip', 'fonctionnel.activites_limitees', 'coiffer'], ['chip', 'fonctionnel.activites_limitees', 'bras_leves'], ['chip', 'fonctionnel.activites_limitees', 'main_dos'],
              ['chip', 'anamnese.lateralite', 'droitier'], ['chip', 'drapeaux.jaunes', 'aucun']],
            [['sc', 'epaule_amplitudes', 'rom-normal', ['rom', 'epaule_amplitudes.actives', 'flexion', 'd', '180'], ['rom', 'epaule_amplitudes.actives', 'abduction', 'd', '180'], ['rom', 'epaule_amplitudes.actives', 're1', 'd', '60']],
              ['rom', 'epaule_amplitudes.actives', 'flexion', 'd', '150'], ['rom', 'epaule_amplitudes.actives', 'abduction', 'd', '140'], ['select', 'epaule_amplitudes.ri_main_dos_d', 'l3'], ['chip', 'epaule_amplitudes.arc_douloureux', true],
              ['sc', 'epaule_musculaire', 'mmt-5', ['mmt', 'epaule_musculaire.testing', 'supra', 'd', '5'], ['mmt', 'epaule_musculaire.testing', 'infra', 'd', '5'], ['mmt', 'epaule_musculaire.testing', 'subscap', 'd', '5']],
              ['mmt', 'epaule_musculaire.testing', 'supra', 'd', '4'],
              ['test', 'epaule_tests.conflit', 'neer', 'd', '+'], ['test', 'epaule_tests.conflit', 'hawkins', 'd', '+'], ['test', 'epaule_tests.coiffe', 'jobe', 'd', '+'], ['test', 'epaule_tests.coiffe', 'patte', 'd', '−'], ['test', 'epaule_tests.coiffe', 'belly_press', 'd', '−']],
            [['autodraft'], ['sugg', 0, 'objectifs.court_terme'], ['sugg', 1, 'objectifs.court_terme'], ['sc', 'plan_traitement', 'techniques', ['techniques']], ['type', 'plan_traitement.frequence', '2 séances / semaine']],
          ],
        },
        'Lombalgie aiguë': {
          ori: [['zone', 'rachis'], ['articulation', 'lombaire'], ['profil', 'lombaire_aigue']], module: 'Rachis lombaire',
          steps: [
            [['chip', 'prescription.motifs', 'douleur'], ['type', 'prescription.nb_seances', '10'], ['chip', 'anamnese.mode_debut', 'brutal'], ['chip', 'anamnese.anciennete', 'aigu']],
            [['sc', 'drapeaux_rouges', 'aucun-drapeau', ['chip', 'drapeaux.rouges', 'aucun']], ['eva', 'douleur.eva_actuelle', 6], ['eva', 'douleur.eva_max', 8], ['chip', 'douleur.type', 'mecanique'],
              ['chip', 'anamnese.antecedents', 'aucun'], ['chip', 'rachis_lombaire_interrogatoire.episodes', 'recidive'], ['chip', 'rachis_lombaire_interrogatoire.irradiation', 'fesse_cuisse'],
              ['chip', 'rachis_lombaire_interrogatoire.aggravation', 'assis'], ['chip', 'rachis_lombaire_interrogatoire.aggravation', 'flexion'],
              ['chip', 'fonctionnel.activites_limitees', 'travail'], ['chip', 'fonctionnel.activites_limitees', 'charges'], ['chip', 'anamnese.arret_travail', true], ['chip', 'drapeaux.jaunes', 'kinesiophobie']],
            [['type', 'lombaire_mobilite.dds', '35'], ['select', 'lombaire_mobilite.extension', 'limitee_douloureuse'], ['type', 'lombaire_mobilite.mouvements_repetes', 'Centralisation en extension répétée'],
              ['test', 'lombaire_neuro.tests', 'lasegue', 'g', '−'], ['test', 'lombaire_neuro.tests', 'lasegue', 'd', '−']],
            [['autodraft'], ['sugg', 0, 'objectifs.court_terme'], ['sugg', 1, 'objectifs.court_terme'], ['sc', 'plan_traitement', 'techniques', ['techniques']], ['type', 'plan_traitement.frequence', '2 séances / semaine']],
          ],
        },
        'Gonarthrose (G)': {
          ori: [['zone', 'membre_inf'], ['articulation', 'genou'], ['profil', 'genou_gonarthrose'], ['cote', 'g']], module: 'Genou',
          steps: [
            [['chip', 'prescription.motifs', 'douleur'], ['type', 'prescription.nb_seances', '15'], ['chip', 'anamnese.mode_debut', 'progressif'], ['chip', 'anamnese.anciennete', 'chronique']],
            [['sc', 'drapeaux_rouges', 'aucun-drapeau', ['chip', 'drapeaux.rouges', 'aucun']], ['eva', 'douleur.eva_actuelle', 4], ['eva', 'douleur.eva_max', 6], ['chip', 'douleur.type', 'mecanique'], ['chip', 'anamnese.antecedents', 'hta'],
              ['chip', 'genou_interrogatoire.epanchements', true], ['chip', 'genou_interrogatoire.derobements', false], ['chip', 'genou_interrogatoire.projet_chir', 'aucun'], ['chip', 'genou_interrogatoire.infiltrations', 'une'],
              ['type', 'fonctionnel.perimetre_marche', '800'], ['chip', 'fonctionnel.aides', 'canne'], ['chip', 'fonctionnel.activites_limitees', 'escaliers'], ['chip', 'fonctionnel.activites_limitees', 'marcher'], ['chip', 'drapeaux.jaunes', 'aucun']],
            [['rom', 'genou_amplitudes.amplitudes', 'flexion', 'g', '110'], ['rom', 'genou_amplitudes.amplitudes', 'flessum', 'g', '5'], ['type', 'genou_amplitudes.perim_rotule_g', '41'], ['type', 'genou_amplitudes.perim_rotule_d', '39'],
              ['sc', 'genou_musculaire', 'mmt-5', ['mmt', 'genou_musculaire.testing', 'quadriceps', 'g', '5'], ['mmt', 'genou_musculaire.testing', 'ischios', 'g', '5'], ['mmt', 'genou_musculaire.testing', 'moyen_fessier', 'g', '5']],
              ['mmt', 'genou_musculaire.testing', 'quadriceps', 'g', '4'], ['mmt', 'genou_musculaire.testing', 'moyen_fessier', 'g', '4'],
              ['test', 'genou_tests.epanchement', 'choc_rotulien', 'g', '−'], ['test', 'genou_tests.epanchement', 'rabot', 'g', '+'], ['test', 'genou_tests.menisques', 'interligne', 'g', '+']],
            [['autodraft'], ['sugg', 0, 'objectifs.court_terme'], ['sugg', 1, 'objectifs.court_terme'], ['sc', 'plan_traitement', 'techniques', ['techniques']], ['type', 'plan_traitement.frequence', '2 séances / semaine']],
          ],
        },
      };

      for (const [name, BIL] of Object.entries(BILANS)) {
        for (const view of ['guidee', 'complete']) {
          let T = 0, Sx = 0, screens = 0, plus = 0, lastY = 0;
          // Défilement : distance verticale parcourue (en hauteurs d'écran) jusqu'à chaque élément touché (scrollIntoViewIfNeeded = défilement minimal).
          const moved = async () => { const y = await page.evaluate(() => scrollY); screens += Math.abs(y - lastY) / 740; lastY = y; };
          const tap = async loc => { await loc.scrollIntoViewIfNeeded(); await moved(); await loc.click(); T++; };
          const typeIn = async (loc, text) => { await loc.scrollIntoViewIfNeeded(); await moved(); await loc.click(); T++; await loc.fill(text); Sx++; };
          const pat = await newPatient(page, { nom: 'Mesure', prenom: name.slice(0, 10) });
          await page.goto(L.BASE + '#/patient/' + pat.id); await waitView(page, 'patient');
          await tap(page.locator('button', { hasText: 'Commencer le bilan initial' }));
          await page.waitForSelector('.sheet input[name="bilan-type"]'); await page.waitForTimeout(300);
          await tap(page.locator('.sheet button[type="submit"]'));
          await page.waitForSelector('.ba-root'); await page.waitForTimeout(300);
          const id = decodeURIComponent(page.url().split('#/bilan/')[1].split('/')[0]);
          let scope, fld;
          if (view === 'guidee') {
            for (const [lvl, v] of BIL.ori) { await tap(page.locator(`.ba-pick[data-level="${lvl}"] .ba-choice[data-value="${v}"]`)); await page.waitForTimeout(150); }
            fld = async (key) => {
              const [sid, fid] = key.split('.');
              let l = page.locator(`.ba-block[data-section-id="${sid}"] .ba-fields > [data-field-id="${fid}"]`);
              if (!(await l.count())) {
                const more = page.locator(`.ba-block[data-section-id="${sid}"] .ba-more:not(.is-open)`).first();
                if (await more.count()) { await tap(more); plus++; await page.waitForTimeout(200); }
                l = page.locator(`.ba-block[data-section-id="${sid}"] .ba-fields > [data-field-id="${fid}"]`);
              }
              return l.first();
            };
          } else {
            await page.goto(L.BASE + '#/bilan/' + id + '/complet'); await page.waitForSelector('.be-root'); await page.waitForTimeout(300);
            // V1.0 : le bilan s'ouvrait directement dans cet éditeur — le passage n'est pas compté.
            const openSec = async sid => {
              const head = page.locator(`#be-sec-${sid} > .be-section-head`);
              if ((await head.getAttribute('aria-expanded')) !== 'true') { await tap(head); await page.waitForTimeout(150); }
            };
            await openSec('__modules');
            await tap(page.locator('#be-sec-__modules button.f-chip', { hasText: new RegExp('^\\W*' + BIL.module + '\\s*$') }));
            // pré-remplissages de la vue guidée = saisies de la vue complète (même contenu)
            await openSec('prescription'); await typeIn(page.locator('#be-sec-prescription [data-field-id="prescripteur"] input'), 'Dr Exemple');
            await openSec('anamnese'); await typeIn(page.locator('#be-sec-anamnese [data-field-id="profession"] input'), 'Comptable');
            fld = async (key) => { const [sid, fid] = key.split('.'); await openSec(sid); return page.locator(`#be-sec-${sid} [data-field-id="${fid}"]`).first(); };
          }
          const doAction = async (a) => {
            const [kind, key, ...r] = a;
            if (kind === 'sc') {
              if (view === 'guidee') { await tap(page.locator(`.ba-block[data-section-id="${key}"] .ba-sc[data-shortcut="${r[0]}"], .ba-block[data-block-id="${key}"] .ba-sc[data-shortcut="${r[0]}"]`).first()); await page.waitForTimeout(250); }
              else for (const sub of r.slice(1)) await doAction(sub);
              return;
            }
            if (kind === 'techniques') { // vue complète : cocher les techniques suggérées une à une
              const sugg = await page.evaluate(async () => (await import('./js/schema/profiles/index.js')).PROFILES);
              const prof = BIL.ori.find(o => o[0] === 'profil')[1];
              for (const t of sugg[prof].techniques) await doAction(['chip', 'plan_traitement.techniques', t]);
              return;
            }
            if (kind === 'autodraft') {
              if (view === 'complete') { const f = await fld('diagnostic_kine.deficiences'); void f; await tap(page.locator('#be-sec-diagnostic_kine .be-draft-btn')); await page.waitForTimeout(300); }
              return; // vue guidée : brouillon automatique à l'ouverture de l'étape 4
            }
            if (kind === 'sugg') {
              if (view === 'guidee') { await tap(page.locator('.ba-sugg').nth(key)); }
              else if (key === 0) {
                const prof = BIL.ori.find(o => o[0] === 'profil')[1];
                const ob = await page.evaluate(async p => (await import('./js/schema/profiles/index.js')).PROFILES[p].objectifs, prof);
                await typeIn((await fld('objectifs.court_terme')).locator('textarea'), `• ${ob[0]}\n• ${ob[1]}`);
              }
              return;
            }
            const f = await fld(key);
            if (!(await f.count())) throw new Error(`${view} : champ introuvable ${key}`);
            if (kind === 'chip') await tap(f.locator('button.f-chip').filter({ hasText: exact(optLabel(key, r[0])) }).first());
            else if (kind === 'eva') await tap(f.locator('button.f-eva-btn', { hasText: exact(String(r[0])) }));
            else if (kind === 'type') await typeIn(f.locator('input, textarea').first(), r[0]);
            else if (kind === 'select') { await f.locator('select').first().scrollIntoViewIfNeeded(); await moved(); await f.locator('select').first().selectOption(r[0]); T += 2; }
            else if (kind === 'rom') {
              const inp = f.locator(`input[aria-label="${subLabel(key, r[0])} ${S[key].bilateral ? SIDE[r[1]] : 'Valeur'}"]`);
              if ((await inp.inputValue()) === r[2]) return;
              await typeIn(inp, r[2]);
            } else if (kind === 'mmt') {
              const sel = f.locator(`select[aria-label="${subLabel(key, r[0])} ${S[key].bilateral ? SIDE[r[1]] : 'Valeur'}"]`);
              if ((await sel.inputValue()) === r[2]) return;
              await sel.scrollIntoViewIfNeeded(); await moved(); await sel.selectOption(r[2]); T += 2;
            } else if (kind === 'test') {
              const t = f.locator('.f-test').filter({ has: page.locator('.f-test-label', { hasText: exact(subLabel(key, r[0])) }) });
              const side = S[key].bilateral ? t.locator('.f-test-side').filter({ has: page.locator('.f-side-label', { hasText: exact(SIDE[r[1]]) }) }) : t;
              await tap(side.locator('button.f-chip').filter({ hasText: exact(r[2]) }));
            }
          };
          for (let i = 0; i < BIL.steps.length; i++) {
            if (view === 'guidee' && i > 0) { await tap(page.locator('.ba-footer-next')); await page.waitForTimeout(500); }
            if (view === 'guidee') lastY = 0; // nouvelle étape affichée en haut de page
            for (const a of BIL.steps[i]) await doAction(a);
          }
          // (défilement compté jusqu'à chaque élément, dans les deux vues)
          await page.waitForTimeout(800);
          const pdf = await capturePdf(page, async () => { await tap(page.locator(view === 'guidee' ? '.ba-footer .ba-footer-pdf' : '.be-footer-pdf')); T++; }, `t11-N-${view}-${name.replace(/\W+/g, '-')}`);
          void pdf;
          const b = await getB(page, id);
          res[name] = res[name] || {};
          res[name][view] = { touchers: T, saisies: Sx, plusOuverts: plus, ecrans: Math.round(screens * 10) / 10, valeurs: Object.keys(leaves(b.data)).length, data: leaves(b.data) };
          await page.waitForTimeout(1600);
        }
        const g = res[name].guidee, c = res[name].complete;
        const onlyG = Object.keys(g.data).filter(k => !(k in c.data)), onlyC = Object.keys(c.data).filter(k => !(k in g.data));
        res[name].differences = { seulementGuidee: onlyG, seulementComplete: onlyC };
        check(`N.${name}`, `${name} : vue guidée ${g.touchers} touchers / ${g.saisies} saisies (${g.plusOuverts} « Plus ») — vue complète ${c.touchers} / ${c.saisies}`, g.touchers <= c.touchers,
          `écrans parcourus ${g.ecrans} vs ${c.ecrans} ; valeurs ${g.valeurs} vs ${c.valeurs} ; seulement guidée : ${onlyG.join(', ')} ; seulement complète : ${onlyC.join(', ')}`);
        delete g.data; delete c.data;
      }
      // Estimation (hypothèses explicites, voir le rapport) : 1,5 s / toucher, 4 s / saisie courte (en plus du toucher) ;
      // lecture (ajoutée dans le rapport), défilement et examen clinique NON inclus.
      for (const [name, r] of Object.entries(res)) {
        for (const v of ['guidee', 'complete']) {
          const x = r[v];
          x.estimationSecondes = Math.round(x.touchers * 1.5 + x.saisies * 4); // hors lecture et défilement
        }
        console.log(`MESURE ${name} : guidée ${JSON.stringify(r.guidee)} | complète ${JSON.stringify(r.complete)}`);
      }
      fs.writeFileSync(path.join(L.OUT, 't11-mesures.json'), JSON.stringify(res, null, 1));
    } catch (e) { check('N.FATAL', 'Exception mesure', false, e.stack); }
    allErrors.push(...realErrors(errors));
    await browser.close();
  }

  check('Z.1', 'Aucune erreur console (hors avertissements Playwright connus) sur l’ensemble des parcours', allErrors.length === 0, [...new Set(allErrors)].slice(0, 5).join(' || '));
  fs.writeFileSync(path.join(L.OUT, 't11-console.txt'), allErrors.join('\n'));
  fs.writeFileSync(path.join(L.OUT, 't11-metrics.json'), JSON.stringify(metrics, null, 1));
  L.saveResults('t11-recette-v1.1');
})();
