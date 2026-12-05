// KinéBilan — tests sans dépendance : `node tests/run.mjs` (Node ≥ 20). Code de sortie 1 en cas d'échec.
// Couvre les fonctions pures (scores, indicateurs, règles, suggestion, PDF en définition pdfmake, cohérence du
// schéma). Le parcours dans le navigateur (saisie, PDF réel, hors-ligne) reste testé avec Playwright.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { SCALES, MODULES, COMMON_SECTIONS, getSectionsForBilan, nextBdkDue } from '../js/schema/index.js';
import { isFieldVisible } from '../js/schema/helpers.js';
import { extractIndicators } from '../js/schema/indicators.js';
import { detectRedFlags } from '../js/automation/alerts.js';
import { suggestExercises } from '../js/exercises/suggest.js';
import { EXERCISES, getExercise, EXERCISE_CATEGORIES } from '../js/exercises/library.js';
import { formatDosage } from '../js/exercises/format.js';
import { buildDocDefinition } from '../js/pdf/build.js';
import { buildProgrammeDoc, formatDosage as pdfFormatDosage } from '../js/pdf/programme-build.js';
import { buildPaperSheetDoc, paperSheetFilename, clipToWidth, textWidth } from '../js/pdf/fiche-papier.js';
import { renderPdfNode } from './pdfmake-node.mjs';
import { bodyChartToSVG } from '../js/ui/bodychart.js';
import { encryptJSON, decryptJSON } from '../js/crypto.js';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ---------- helpers ----------
const ALL_MODULES = MODULES.map(m => m.id);
const answersAt = (scale, pick, skip = 0) =>
  Object.fromEntries(scale.items.slice(skip).map(it => [it.id, pick(it.options.map(o => o.value))]));
const lowest = v => Math.min(...v);
const highest = v => Math.max(...v);
const score = (id, answers) => SCALES[id].compute(answers, {});

/** Bilan with every field of every active section filled (same idea as the performance data set). */
function richBilan(k = 0, extra = {}) {
  const b = { id: 'b' + k, patientId: 'p1', type: ['initial', 'intermediaire', 'final'][k], date: `2026-0${1 + 2 * k}-10`,
    createdAt: `2026-0${1 + 2 * k}-10T10:00:00Z`, modules: ALL_MODULES, status: 'termine', data: {}, ...extra };
  for (const s of getSectionsForBilan(b)) {
    const sv = {};
    for (const f of s.fields || []) {
      const opts = (f.options || []).filter(o => o.value !== 'aucun' && !o.exclusive);
      switch (f.type) {
        case 'text': sv[f.id] = 'Texte court de test'; break;
        case 'textarea': sv[f.id] = 'Douleur mécanique majorée en fin de journée.\nGêne dans les escaliers.'; break;
        case 'number': case 'measure': sv[f.id] = (f.min ?? 5) + 3 + k; break;
        case 'date': sv[f.id] = '2026-01-05'; break;
        case 'select': case 'radio': if (opts.length) sv[f.id] = opts[Math.min(k, opts.length - 1)].value; break;
        case 'checkboxes': sv[f.id] = opts.slice(0, 2).map(o => o.value); break;
        case 'bool': sv[f.id] = true; break;
        case 'eva': sv[f.id] = 7 - 2 * k; break;
        case 'rom': sv[f.id] = Object.fromEntries((f.movements || []).map(m => [m.id,
          f.bilateral ? { g: Math.round((m.norm || 90) * (0.5 + 0.2 * k)), d: m.norm || 90 } : { v: Math.round((m.norm || 90) * 0.6) }])); break;
        case 'mmt': sv[f.id] = Object.fromEntries((f.muscles || []).map(m => [m.id, f.bilateral ? { g: '3', d: '5' } : { v: '4-' }])); break;
        case 'tests': sv[f.id] = Object.fromEntries((f.tests || []).map(t => [t.id, f.bilateral ? { g: 'pos', d: 'neg' } : { v: 'pos' }])); break;
        case 'questionnaire': sv[f.id] = { answers: answersAt(SCALES[f.scale], v => v[Math.min(v.length - 1, 1)]) }; break;
        case 'bodychart': sv[f.id] = { marks: [{ x: 0.5, y: 0.3, view: 'face', kind: 'douleur', intensity: 6 }, { x: 0.4, y: 0.6, view: 'dos', kind: 'raideur' }] }; break;
      }
    }
    b.data[s.id] = sv;
  }
  return b;
}
const patient = { id: 'p1', nom: 'Dupont', prenom: 'Jeanne', dateNaissance: '1958-04-12', sexe: 'F' };
const ctx = { patient, ageAns: 68 };

// ---------- échelles ----------
// Valeurs de référence (bornes et cas calculés à la main d'après les grilles publiées).
const KNOWN = {
  odi: [[answersAt(SCALES.odi, () => 1), 20], [answersAt(SCALES.odi, () => 2, 1), 40]], // 10/50 ; 18/45 (1 item manquant)
  ndi: [[answersAt(SCALES.ndi, () => 3), 60]],                                          // 30/50
  quickdash: [[answersAt(SCALES.quickdash, () => 3), 50], [answersAt(SCALES.quickdash, () => 3, 1), 50]], // ((Σ/n) − 1) × 25
  constant: [[answersAt(SCALES.constant, lowest), 2], [answersAt(SCALES.constant, highest), 100]], // « niveau » min = 2 (taille)
  lequesne_hanche: [[answersAt(SCALES.lequesne_hanche, highest), 24]],
  lequesne_genou: [[answersAt(SCALES.lequesne_genou, highest), 24]],
  lysholm: [[answersAt(SCALES.lysholm, highest), 100]],
  cait: [[answersAt(SCALES.cait, highest), 30]],
  tinetti: [[answersAt(SCALES.tinetti, highest), 28]],                                  // équilibre 16 + marche 12
  berg: [[answersAt(SCALES.berg, () => 2), 28], [answersAt(SCALES.berg, highest), 56]],
  fes_i_court: [[answersAt(SCALES.fes_i_court, lowest), 7], [answersAt(SCALES.fes_i_court, () => 2), 14]],
  iciq_ui_sf: [[answersAt(SCALES.iciq_ui_sf, highest), 21]],
};

test('chaque échelle a une valeur de référence', () => {
  assert.deepEqual(Object.keys(SCALES).sort(), Object.keys(KNOWN).sort());
});
for (const [id, sc] of Object.entries(SCALES)) {
  test(`échelle ${id} : vide, partiel, complet, valeurs connues`, () => {
    const empty = sc.compute({}, {});
    assert.equal(empty.complete, false);
    assert.ok(empty.score === null || empty.score === undefined, 'score vide');
    const partial = sc.compute({ [sc.items[0].id]: sc.items[0].options[0].value }, {});
    assert.equal(partial.complete, false, 'un seul item renseigné');
    const lo = sc.compute(answersAt(sc, lowest), {});
    const hi = sc.compute(answersAt(sc, highest), {});
    assert.equal(lo.complete, true);
    assert.equal(hi.complete, true);
    assert.ok(typeof hi.interpretation === 'string' && hi.interpretation.length > 0);
    assert.ok(hi.score <= hi.max && lo.score >= 0);
    for (const [answers, expected] of KNOWN[id]) assert.equal(sc.compute(answers, {}).score, expected);
  });
}
test('QuickDASH : invalide au-delà d’un item manquant', () => {
  assert.equal(score('quickdash', answersAt(SCALES.quickdash, () => 3, 2)).complete, false);
});

// ---------- nextBdkDue ----------
test('nextBdkDue : 10e séance, 30e puis toutes les 20 (neuro : 60 puis 50)', () => {
  assert.equal(nextBdkDue(0), 10);
  assert.equal(nextBdkDue(''), 10);
  assert.equal(nextBdkDue(9), 10);
  assert.equal(nextBdkDue(10), 30);
  assert.equal(nextBdkDue(30), 50);
  assert.equal(nextBdkDue(49.9), 50);
  assert.equal(nextBdkDue(12, { neuro: true }), 60);
  assert.equal(nextBdkDue(60, { neuro: true }), 110);
  assert.equal(nextBdkDue(-1), null);
  assert.equal(nextBdkDue('abc'), null);
});

// ---------- isFieldVisible ----------
test('isFieldVisible : equals, liste, notEmpty, « aucun » seul', () => {
  assert.equal(isFieldVisible({ id: 'x' }, {}), true);
  const eq = { showIf: { field: 'a', equals: 'oui' } };
  assert.equal(isFieldVisible(eq, { a: 'oui' }), true);
  assert.equal(isFieldVisible(eq, { a: 'non' }), false);
  assert.equal(isFieldVisible(eq, { a: ['oui', 'b'] }), true);
  const list = { showIf: { field: 'a', equals: ['evs', 'autre'] } };
  assert.equal(isFieldVisible(list, { a: 'autre' }), true);
  assert.equal(isFieldVisible(list, { a: 'eva' }), false);
  const ne = { showIf: { field: 'a', notEmpty: true } };
  assert.equal(isFieldVisible(ne, {}), false);
  assert.equal(isFieldVisible(ne, { a: '' }), false);
  assert.equal(isFieldVisible(ne, { a: [] }), false);
  assert.equal(isFieldVisible(ne, { a: ['aucun'] }), false);
  assert.equal(isFieldVisible(ne, { a: ['aucun', 'x'] }), true);
  assert.equal(isFieldVisible(ne, { a: 0 }), true);
  assert.equal(isFieldVisible(ne, { a: {} }), false);
});

// ---------- indicateurs ----------
test('extractIndicators : bilan riche -> indicateurs numériques à clé stable', () => {
  const ind = extractIndicators(richBilan(0), ctx);
  assert.ok(ind.length > 50);
  const keys = new Set();
  for (const i of ind) {
    assert.ok(typeof i.key === 'string' && i.key && !keys.has(i.key), `clé ${i.key}`);
    keys.add(i.key);
    assert.ok(Number.isFinite(i.value), i.key);
    assert.ok(['higher', 'lower'].includes(i.better), i.key);
  }
  assert.ok(ind.some(i => i.key.endsWith('.odi') || /odi/.test(i.key)), 'score ODI présent');
});
test('extractIndicators : champ masqué par showIf exclu (valeur périmée)', () => {
  // first numeric field hidden by an `equals` condition, in any section of a full bilan
  let found = null;
  for (const s of getSectionsForBilan({ modules: ALL_MODULES })) {
    const f = (s.fields || []).find(x => ['number', 'measure', 'eva'].includes(x.type) && x.showIf && 'equals' in x.showIf);
    if (f) { found = { s, f }; break; }
  }
  assert.ok(found, 'un champ numérique conditionnel existe');
  const { s, f } = found;
  const shown = Array.isArray(f.showIf.equals) ? f.showIf.equals[0] : f.showIf.equals;
  const mk = ctrl => ({ modules: ALL_MODULES, data: { [s.id]: { [f.showIf.field]: ctrl, [f.id]: 3 } } });
  const has = b => extractIndicators(b, ctx).some(i => i.key.startsWith(`${s.id}.${f.id}`));
  assert.equal(has(mk(shown)), true, 'visible -> indicateur');
  assert.equal(has(mk('__autre__')), false, 'masqué -> pas d’indicateur');
});

// ---------- drapeaux rouges ----------
test('detectRedFlags : « aucun » ignoré, drapeau coché signalé', () => {
  const field = COMMON_SECTIONS.find(s => s.id === 'drapeaux').fields.find(f => f.id === 'rouges');
  const real = field.options.find(o => o.value !== 'aucun' && !o.exclusive);
  assert.deepEqual(detectRedFlags({ modules: [], data: { drapeaux: { rouges: ['aucun'] } } }), []);
  const flags = detectRedFlags({ modules: [], data: { drapeaux: { rouges: ['aucun', real.value] } } });
  assert.equal(flags.length, 1);
  assert.equal(flags[0].label, real.label);
  assert.deepEqual(detectRedFlags({}), []);
  assert.deepEqual(detectRedFlags(null), []);
});

// ---------- suggestion d'exercices ----------
test('suggestExercises : bilan vide sans erreur, au plus 6 par défaut, exercices existants', () => {
  assert.ok(Array.isArray(suggestExercises({}, {})));
  assert.deepEqual(suggestExercises(null), []);
  const s = suggestExercises(richBilan(0), ctx);
  assert.ok(s.length > 0 && s.length <= 6, `longueur ${s.length}`);
  for (const x of s) assert.ok(getExercise(x.exerciseId), x.exerciseId);
  assert.equal(new Set(s.map(x => x.exerciseId)).size, s.length, 'sans doublon');
  assert.ok(suggestExercises(richBilan(0), ctx, { max: 10 }).length <= 10);
});

// ---------- formatDosage ----------
test('formatDosage : phrase unique pour l’éditeur et le PDF, repos inclus', () => {
  assert.equal(pdfFormatDosage, formatDosage);
  assert.equal(formatDosage({}), '');
  assert.equal(formatDosage(null), '');
  assert.equal(formatDosage({ sets: 3, reps: 10, restSec: 30, perDay: 2, side: 'D' }),
    '3 séries de 10 répétitions — repos 30 s entre les séries — 2 fois par jour — côté droit');
  assert.equal(formatDosage({ reps: 1, holdSec: 90 }), '1 répétition — tenir 1 min 30 s');
  assert.equal(formatDosage({ durationMin: 20, perWeek: 3 }), '20 min — 3 fois par semaine');
  assert.equal(formatDosage({ sets: 2, durationMin: 5, perDay: 1, perWeek: 5 }), '2 séries de 5 min — 1 fois par jour, 5 jours par semaine');
  assert.equal(formatDosage({ reps: '12', sets: '0' }), '12 répétitions');
});

// ---------- PDF (définitions pdfmake, sans rendu) ----------
const deps = { getSectionsForBilan, SCALES, nextBdkDue, MODULES, extractIndicators, bodyChartToSVG };
const walk = (n, f) => { if (Array.isArray(n)) n.forEach(x => walk(x, f)); else if (n && typeof n === 'object') { f(n); Object.values(n).forEach(x => walk(x, f)); } };
const texts = doc => { const out = []; walk(doc.content, n => { if (typeof n.text === 'string') out.push(n.text); }); return out.join(' '); };

test('buildDocDefinition : bilan vide et bilan riche (complet + synthèse), tous niveaux', () => {
  for (const mode of ['complet', 'synthese']) {
    const empty = buildDocDefinition({ bilan: {}, patient: {}, settings: {}, mode }, deps);
    assert.ok(Array.isArray(empty.content) && empty.content.length > 0);
    JSON.stringify(empty.content);
  }
  const prev = [richBilan(0), richBilan(1)];
  for (let level = 0; level < 5; level++) {
    const doc = buildDocDefinition({ bilan: richBilan(2), patient, previousBilans: prev, settings: { nomCabinet: 'Cabinet test' }, mode: 'complet', level }, deps);
    assert.ok(doc.content.length > 10);
    assert.equal(typeof doc.footer, 'function');
    JSON.stringify(doc.content);
  }
  const t = texts(buildDocDefinition({ bilan: richBilan(2), patient, previousBilans: prev, settings: {} }, deps));
  assert.match(t, /DUPONT/i);
});
test('buildProgrammeDoc : bilan vide et programme riche', () => {
  const libDeps = { getExercise, categories: EXERCISE_CATEGORIES };
  const empty = buildProgrammeDoc({ bilan: {}, patient: {}, settings: {} }, libDeps);
  assert.ok(Array.isArray(empty.content));
  const b = richBilan(0);
  b.programme = { items: [
    ...suggestExercises(b, ctx).map(s => ({ exerciseId: s.exerciseId, dosage: { ...s.dosage, restSec: 45 } })),
    { exerciseId: null, custom: { title: 'Marche rapide', instructions: ['Marcher 20 min'] }, dosage: { durationMin: 20 }, note: 'Sans douleur.' },
  ], conseils: 'Rester actif.', frequence: 'Tous les jours', dureeSemaines: 6 };
  const doc = buildProgrammeDoc({ bilan: b, patient, settings: {} }, libDeps);
  const t = texts(doc);
  assert.match(t, /Marche rapide/);
  assert.match(t, /repos 45 s/);
});

// ---------- fiche papier (1 page A4, noir et blanc) ----------
const LONG = 'Anticonstitutionnellementextraordinairement-Delaroche-Saint-Martin de la Grande Vallée du Rhône';
const cabinet = { nomCabinet: 'Cabinet de kinésithérapie des Tilleuls', praticien: 'Camille Martin', titre: 'Masseur-kinésithérapeute D.E.',
  adresse: '12 rue des Lilas', codePostal: '69000', ville: 'Lyon', telephone: '04 00 00 00 00', email: 'contact@exemple.fr', rpps: '10000000000' };
const fichePatient = { nom: 'Exemple', prenom: 'Jeanne', dateNaissance: '1958-04-12', sexe: 'F', profession: 'Retraitée',
  medecinPrescripteur: 'Dr Fictif', telephone: '06 00 00 00 00' };
const PNG_1PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const FICHES = {
  'vierge sans réglages': {},
  'vierge, réglages du cabinet': { settings: cabinet },
  'pré-remplie': { settings: cabinet, patient: fichePatient, date: '2026-12-05' },
  'pré-remplie sans réglages': { settings: {}, patient: fichePatient },
  'pré-remplie, logo': { settings: { ...cabinet, logo: PNG_1PX }, patient: fichePatient },
  'noms et réglages très longs': {
    settings: { ...Object.fromEntries(Object.entries(cabinet).map(([k, v]) => [k, `${v} ${LONG}`])), logo: PNG_1PX },
    patient: { ...Object.fromEntries(Object.entries(fichePatient).map(([k, v]) => [k, `${v} ${LONG}`])), dateNaissance: '1958-04-12', sexe: 'M' },
    date: '2026-12-05' },
  'lettres larges (pire cas)': {
    settings: Object.fromEntries(Object.keys(cabinet).map(k => [k, 'MWMW'.repeat(30)])),
    patient: { ...Object.fromEntries(Object.keys(fichePatient).map(k => [k, 'WMWM'.repeat(25)])), dateNaissance: '1958-04-12', sexe: 'autre' } },
  'patient vide': { settings: null, patient: {} },
};
const isGrey = c => { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c); return !!m && m[1] === m[2] && m[2] === m[3]; };

test('buildPaperSheetDoc : vierge / pré-remplie, avec et sans réglages, noms très longs', () => {
  for (const [name, args] of Object.entries(FICHES)) {
    for (const density of [0, 1]) {
      const doc = buildPaperSheetDoc({ ...args, density });
      assert.equal(doc.pageSize, 'A4', name);
      assert.equal(doc.pageOrientation, 'portrait', name);
      assert.ok(doc.pageMargins.every(m => m >= 28.35), `${name} : marges ≥ 10 mm`);
      assert.ok(doc.defaultStyle.fontSize >= 8, `${name} : police ≥ 8 pt`);
      assert.equal(typeof doc.footer, 'function');
      walk(doc.content, n => {
        if (typeof n.fontSize === 'number') assert.ok(n.fontSize >= 8, `${name} : police ${n.fontSize} pt`);
        for (const k of ['color', 'lineColor', 'fillColor']) if (typeof n[k] === 'string') assert.ok(isGrey(n[k]), `${name} : couleur ${n[k]}`);
        if (typeof n.svg === 'string') for (const c of n.svg.match(/#[0-9a-f]{6}/gi) || []) assert.ok(isGrey(c), `${name} : SVG ${c}`);
        if (typeof n.text === 'string' && n.noWrap) assert.ok(n.text.length < 120, `${name} : texte non tronqué`);
      });
      JSON.stringify(doc.content);
    }
  }
  const vierge = texts(buildPaperSheetDoc({ settings: {} }));
  for (const t of ['Identité', 'Motif', 'Antécédents', 'Douleur', 'Drapeaux rouges', 'Examen clinique', 'Limitations fonctionnelles', 'objectifs', 'Plan de traitement'])
    assert.match(vierge, new RegExp(t, 'i'), `rubrique ${t}`);
  assert.doesNotMatch(vierge, /Tilleuls|EXEMPLE/);
  const pre = buildPaperSheetDoc(FICHES['pré-remplie']);
  const tp = texts(pre);
  assert.match(tp, /EXEMPLE/);
  assert.match(tp, /Jeanne/);
  assert.match(tp, /12\/04\/1958 \(68 ans\)/);
  assert.match(tp, /05\/12\/2026/);
  assert.match(tp, /Cabinet de kinésithérapie des Tilleuls/);
  assert.match(texts(buildPaperSheetDoc({ settings: cabinet })), /Tilleuls/, 'vierge : en-tête du cabinet si réglages');
  // Sexe coché : une seule case avec la croix (2 lignes)
  let crosses = 0;
  walk(pre.content, n => { if (Array.isArray(n.canvas) && n.canvas.length === 3 && n.canvas[0].type === 'rect') crosses++; });
  assert.equal(crosses, 1);
  const long = texts(buildPaperSheetDoc(FICHES['noms et réglages très longs']));
  assert.match(long, /…/, 'valeurs longues tronquées');
  assert.ok(!long.includes(LONG), 'aucune valeur longue imprimée en entier');
});
test('paperSheetFilename, clipToWidth', () => {
  assert.equal(paperSheetFilename(null), 'fiche-bilan-vierge.pdf');
  assert.equal(paperSheetFilename({ nom: 'Éléonore-d’Aubigné', prenom: 'Zoé Ève' }), 'fiche-bilan-ELEONORE-D-AUBIGNE-Zoe-Eve.pdf');
  assert.equal(paperSheetFilename({}), 'fiche-bilan-patient.pdf');
  assert.ok(paperSheetFilename({ nom: LONG, prenom: LONG }).length <= 100);
  assert.equal(clipToWidth('Court', 100, 9), 'Court');
  const c = clipToWidth(LONG, 100, 9, true);
  assert.ok(c.endsWith('…') && textWidth(c, 9, true) <= 100);
});
test('fiche papier : rendu pdfmake réel = exactement 1 page (Node, polices embarquées)', async () => {
  for (const [name, args] of Object.entries(FICHES)) {
    for (const density of [0, 1]) {
      let footerCount = 0;
      const doc = buildPaperSheetDoc({ ...args, density });
      const footer = doc.footer;
      doc.footer = (c, n) => { footerCount = n; return footer(c, n); };
      const { pages, buffer } = await renderPdfNode(doc);
      assert.equal(pages, 1, `${name} (densité ${density}) : ${pages} pages`);
      assert.equal(footerCount, 1, `${name} : pdfmake compte ${footerCount} pages`);
      assert.ok(buffer.length > 5000 && buffer.subarray(0, 5).toString() === '%PDF-');
    }
  }
});

// ---------- cohérence du schéma et de la bibliothèque ----------
test('schéma : ids de section uniques, ids de champ uniques, showIf et échelles valides', () => {
  const sections = [...COMMON_SECTIONS, ...MODULES.flatMap(m => m.sections)];
  const ids = sections.map(s => s.id);
  assert.equal(new Set(ids).size, ids.length, 'ids de section en double');
  assert.equal(new Set(MODULES.map(m => m.id)).size, MODULES.length);
  for (const s of sections) {
    const fids = (s.fields || []).map(f => f.id);
    assert.equal(new Set(fids).size, fids.length, `champ en double dans ${s.id}`);
    for (const f of s.fields || []) {
      if (f.showIf) assert.ok(fids.includes(f.showIf.field) && f.showIf.field !== f.id, `showIf invalide ${s.id}.${f.id}`);
      if (f.type === 'questionnaire') assert.ok(SCALES[f.scale], `échelle inconnue ${f.scale}`);
      for (const k of ['options', 'movements', 'muscles', 'tests']) {
        if (Array.isArray(f[k])) { const v = f[k].map(o => o.value ?? o.id); assert.equal(new Set(v).size, v.length, `${k} en double ${s.id}.${f.id}`); }
      }
    }
  }
});
test('bibliothèque : ids uniques, modules et cibles (mouvements, muscles) existants', () => {
  const exIds = EXERCISES.map(e => e.id);
  assert.equal(new Set(exIds).size, exIds.length, 'id d’exercice en double');
  const modIds = new Set([...ALL_MODULES, 'general']);
  const of = (m, type, key) => new Set(MODULES.find(x => x.id === m).sections.flatMap(s => s.fields || [])
    .filter(f => f.type === type).flatMap(f => f[key].map(x => x.id)));
  for (const ex of EXERCISES) {
    assert.ok(EXERCISE_CATEGORIES[ex.category], `${ex.id} : catégorie`);
    assert.ok([1, 2, 3].includes(ex.level), `${ex.id} : niveau`);
    for (const m of ex.modules) assert.ok(modIds.has(m), `${ex.id} : module ${m}`);
    const real = ex.modules.filter(m => m !== 'general');
    const t = ex.targets || {};
    for (const mv of t.movements || []) assert.ok(real.some(m => of(m, 'rom', 'movements').has(mv)), `${ex.id} : mouvement ${mv}`);
    for (const mu of t.muscles || []) assert.ok(real.some(m => of(m, 'mmt', 'muscles').has(mu)), `${ex.id} : muscle ${mu}`);
  }
});

// ---------- chiffrement de la sauvegarde ----------
test('chiffrement : aller-retour, mauvais mot de passe refusé', async () => {
  const obj = { app: 'kinebilan', patients: [{ id: '1', nom: 'Œdipe' }] };
  const env = await encryptJSON(obj, 'mot de passe solide');
  assert.equal(env.format, 'encrypted');
  assert.ok(!JSON.stringify(env).includes('Œdipe'));
  assert.deepEqual(await decryptJSON(env, 'mot de passe solide'), obj);
  await assert.rejects(decryptJSON(env, 'faux'), /MOT_DE_PASSE/);
});

// ---------- publication ----------
test('sw.js à jour (liste de précache et CACHE_VERSION)', () => {
  execFileSync(process.execPath, [new URL('../tools/gen-precache.mjs', import.meta.url).pathname, '--check'], { stdio: 'pipe' });
});

// ---------- runner ----------
let failed = 0;
for (const { name, fn } of tests) {
  try { await fn(); console.log(`  ok  ${name}`); } catch (err) { failed++; console.log(`  ÉCHEC  ${name}\n        ${String(err && err.message || err).split('\n').join('\n        ')}`); }
}
console.log(`\n${tests.length - failed}/${tests.length} tests réussis`);
process.exit(failed ? 1 : 0);
