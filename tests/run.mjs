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
import { getSection, getModule } from '../js/schema/index.js';
import { ZONES, ARTICULATIONS, PROFILES, parseRef } from '../js/schema/profiles/index.js';
import { STEPS, buildStepPlan, modulesForOrientation, describeOrientation, countEssential, isFilled } from '../js/schema/adaptive.js';
import { draftDiagnostic, draftSynthesisText } from '../js/automation/synthesis.js';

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

// ---------- V1.1 : profils cliniques et bilan adaptatif ----------
const TECHNIQUES = new Set(COMMON_SECTIONS.find(s => s.id === 'plan_traitement').fields.find(f => f.id === 'techniques').options.map(o => o.value));
/** Vérifie qu'une ref désigne un champ existant du tronc commun ou du module donné -> liste d'erreurs. */
function refErrors(ref, moduleId) {
  const r = parseRef(ref);
  if (!r) return [`ref illisible ${ref}`];
  const s = getSection(r.sectionId);
  if (!s) return [`section inconnue ${ref}`];
  const errs = [];
  if (!COMMON_SECTIONS.includes(s) && !getModule(moduleId).sections.includes(s)) errs.push(`hors module ${moduleId} : ${ref}`);
  for (const id of r.sideWildcard ? [`${r.fieldId}_g`, `${r.fieldId}_d`] : [r.fieldId]) {
    const f = s.fields.find(x => x.id === id);
    if (!f) { errs.push(`champ inconnu ${ref} (${id})`); continue; }
    if (r.subs) {
      const list = f.movements || f.muscles || f.tests;
      if (!list) errs.push(`sous-éléments sur un champ simple ${ref}`);
      else for (const sub of r.subs) if (!list.some(x => x.id === sub)) errs.push(`sous-élément inconnu ${ref} (${sub})`);
    }
  }
  return errs;
}
const allPlanFields = plan => plan.steps.flatMap(st => st.blocks.flatMap(b => [...b.essential, ...b.more].map(f => ({ b, f, key: `${b.sectionId}.${f.id}` }))));
const essentialKeys = plan => new Set(plan.steps.flatMap(st => st.blocks.flatMap(b => b.essential.map(f => `${b.sectionId}.${f.id}`))));
const blockOf = (plan, id) => plan.steps.flatMap(st => st.blocks).find(b => b.id === id);
const ori = (articulation, profil, cote = null, extra = {}) => ({ zone: ARTICULATIONS[articulation]?.zone || null, articulation, profil, cote, comparer: false, ...extra });

test('profils : zones, articulations et profils cohérents, toutes les refs valides', () => {
  const zoneArts = ZONES.flatMap(z => z.articulations);
  assert.deepEqual([...zoneArts].sort(), Object.keys(ARTICULATIONS).sort());
  const profileIds = Object.keys(PROFILES);
  assert.ok(profileIds.length >= 50, `${profileIds.length} profils`);
  const errs = [];
  for (const a of Object.values(ARTICULATIONS)) {
    assert.ok(getModule(a.module), `module ${a.module}`);
    assert.equal(ZONES.find(z => z.id === a.zone).articulations.includes(a.id), true, a.id);
    assert.ok(a.profils.length > 0, `${a.id} sans profil`);
    for (const pid of a.profils) assert.equal(PROFILES[pid]?.articulation, a.id, pid);
    for (const ref of a.screening) errs.push(...refErrors(ref, a.module));
    if (a.score) errs.push(...refErrors(a.score, a.module));
  }
  for (const p of Object.values(PROFILES)) {
    const a = ARTICULATIONS[p.articulation];
    assert.ok(a && a.profils.includes(p.id), `${p.id} : articulation`);
    assert.ok(p.label && p.shortLabel, `${p.id} : libellés`);
    assert.ok(p.interrogatoire.length >= 1 && p.interrogatoire.length <= 6, `${p.id} : ${p.interrogatoire.length} questions`);
    assert.ok(p.examen.length >= 1, `${p.id} : examen`);
    assert.ok(p.objectifs.length >= 4 && p.objectifs.length <= 6, `${p.id} : ${p.objectifs.length} objectifs`);
    assert.ok(p.techniques.length >= 1, `${p.id} : techniques`);
    for (const t of p.techniques) assert.ok(TECHNIQUES.has(t), `${p.id} : technique ${t}`);
    for (const k of ['interrogatoire', 'examen', 'essentiel']) for (const ref of p[k] || []) errs.push(...refErrors(ref, a.module).map(e => `${p.id}.${k} : ${e}`));
    if (p.score !== null) {
      errs.push(...refErrors(p.score, a.module));
      const r = parseRef(p.score);
      const f = getSection(r.sectionId)?.fields.find(x => x.id === r.fieldId);
      assert.ok(f && f.type === 'questionnaire' && SCALES[f.scale], `${p.id} : score ${p.score}`);
    }
  }
  assert.deepEqual(errs, []);
});

test('profils : sections <module>_interrogatoire en tête de module, sans texte libre long', () => {
  for (const m of MODULES) {
    const idx = m.sections.findIndex(s => s.id === `${m.id}_interrogatoire`);
    if (idx === -1) continue;
    assert.equal(idx, 0, `${m.id} : section d'interrogatoire en tête`);
    for (const f of m.sections[idx].fields) assert.notEqual(f.type, 'textarea', `${m.id}.${f.id} : pas de texte libre long`);
  }
  for (const id of ['epaule', 'coude_poignet_main', 'hanche', 'genou', 'cheville_pied', 'rachis_cervical', 'rachis_dorsal', 'rachis_lombaire']) {
    assert.equal(getModule(id).sections[0].id, `${id}_interrogatoire`, id);
  }
});

test('module rachis_dorsal : enregistré, musculo-squelettique, normes et interprétations valides', () => {
  const m = getModule('rachis_dorsal');
  assert.ok(m && m.category === 'Musculo-squelettique');
  assert.deepEqual(modulesForOrientation({ articulation: 'dorsal' }), ['rachis_dorsal']);
  const fields = m.sections.flatMap(s => s.fields);
  for (const f of fields.filter(x => x.type === 'rom')) for (const mv of f.movements) assert.ok(mv.norm > 0, mv.id);
  for (const f of fields.filter(x => typeof x.interpret === 'function')) assert.equal(typeof f.interpret(1), 'string');
  assert.ok(getSectionsForBilan({ type: 'initial', modules: ['rachis_dorsal'], data: {} }).some(s => s.id === 'dorsal_mobilite'));
  const ind = extractIndicators(richBilan(0), ctx);
  assert.ok(ind.some(i => i.key.startsWith('dorsal_mobilite.')), 'indicateurs du module dorsal');
});

test('tronc commun V1.1 : nouveaux champs présents, options étiquetées valides, « aucun » en tête', () => {
  const field = (sid, fid) => COMMON_SECTIONS.find(s => s.id === sid).fields.find(f => f.id === fid);
  for (const [sid, fid] of [['prescription', 'motifs'], ['anamnese', 'anciennete'], ['anamnese', 'antecedents'], ['anamnese', 'arret_sport'],
    ['fonctionnel', 'activites_limitees']]) assert.ok(field(sid, fid), `${sid}.${fid}`);
  // champs V1 conservés (échantillon utilisé par les automatisations et le PDF)
  for (const [sid, fid] of [['prescription', 'motif'], ['anamnese', 'aides_techniques'], ['fonctionnel', 'limitations'], ['drapeaux', 'rouges']]) assert.ok(field(sid, fid));
  assert.equal(field('drapeaux', 'rouges').options[0].value, 'aucun');
  assert.equal(field('drapeaux', 'rouges').options[0].exclusive, true);
  const zoneIds = new Set(ZONES.map(z => z.id));
  for (const s of [...COMMON_SECTIONS, ...MODULES.flatMap(m => m.sections)]) for (const f of s.fields) for (const o of f.options || []) {
    for (const z of o.zones || []) assert.ok(zoneIds.has(z), `${s.id}.${f.id}.${o.value} : zone ${z}`);
    for (const a of o.articulations || []) assert.ok(ARTICULATIONS[a], `${s.id}.${f.id}.${o.value} : articulation ${a}`);
  }
  assert.ok(field('drapeaux', 'rouges').options.some(o => (o.zones || []).includes('rachis')), 'drapeau propre au rachis');
});

test('detectRedFlags : nouveaux drapeaux rouges (rachis, traumatisme) signalés, « aucun » ignoré', () => {
  const opts = COMMON_SECTIONS.find(s => s.id === 'drapeaux').fields.find(f => f.id === 'rouges').options;
  const tagged = opts.filter(o => o.zones || o.articulations);
  assert.ok(tagged.length >= 3);
  const flags = detectRedFlags({ modules: ['rachis_lombaire'], data: { drapeaux: { rouges: ['aucun', ...tagged.map(o => o.value)] } } });
  assert.deepEqual(flags.map(f => f.label), tagged.map(o => o.label));
});

test('adaptatif : STEPS, modulesForOrientation, describeOrientation', () => {
  assert.deepEqual(STEPS.map(s => s.id), ['orientation', 'interrogatoire', 'examen', 'synthese']);
  assert.deepEqual(modulesForOrientation(null), []);
  assert.deepEqual(modulesForOrientation({ articulation: 'coude' }), ['coude_poignet_main']);
  assert.deepEqual(modulesForOrientation({ articulation: 'poignet_main' }), ['coude_poignet_main']);
  assert.deepEqual(modulesForOrientation({ articulation: 'cervical' }), ['rachis_cervical']);
  assert.deepEqual(modulesForOrientation({ zone: 'rachis', articulation: null }), []);
  for (const a of Object.values(ARTICULATIONS)) assert.deepEqual(modulesForOrientation({ articulation: a.id }), [a.module]);
  assert.equal(describeOrientation(ori('epaule', 'epaule_tendinopathie', 'd')),
    'Membre supérieur › Épaule › Tendinopathie de la coiffe / conflit sous-acromial — côté droit');
  assert.equal(describeOrientation(ori('genou', 'inconnu', 'g')), 'Membre inférieur › Genou › Diagnostic à préciser — côté gauche');
  assert.equal(describeOrientation({ zone: 'rachis' }), 'Rachis');
  assert.equal(describeOrientation(ori('lombaire', 'lombaire_radiculalgie')), 'Rachis › Rachis lombaire › Radiculalgie (sciatique, cruralgie)');
  assert.equal(describeOrientation(ori('perineologie', 'perineo_iue')), 'Autres bilans › Pelvi-périnéal › Incontinence urinaire d\'effort');
  assert.equal(describeOrientation(ori('hanche', 'epaule_capsulite', 'bilat')), 'Membre inférieur › Hanche — bilatéral', 'profil d’une autre articulation ignoré');
  assert.equal(describeOrientation(null), '');
  assert.equal(describeOrientation({}), '');
  assert.equal(describeOrientation({ zone: null, articulation: null, profil: null, cote: 'd' }), '');
});

/** Plans de tous les profils (et dépistages), bilans initial et final. */
function* everyPlan() {
  for (const a of Object.values(ARTICULATIONS)) {
    for (const profil of [...a.profils, 'inconnu', null]) {
      for (const type of ['initial', 'final']) {
        const bilan = { type, modules: modulesForOrientation({ articulation: a.id }), data: {}, orientation: ori(a.id, profil, a.bilateral ? 'd' : null) };
        yield { bilan, plan: buildStepPlan(bilan, { patient }) };
      }
    }
  }
}

test('adaptatif : chaque champ dans un seul bloc, sections imprimables, tout champ atteignable', () => {
  let n = 0;
  for (const { bilan, plan } of everyPlan()) {
    n++;
    const printable = getSectionsForBilan(bilan);
    const printableIds = new Set(printable.map(s => s.id));
    const keys = allPlanFields(plan).map(x => x.key);
    assert.equal(new Set(keys).size, keys.length, `champ en double (${bilan.orientation.profil})`);
    const blockIds = plan.steps.flatMap(st => st.blocks.map(b => b.id));
    assert.equal(new Set(blockIds).size, blockIds.length, 'id de bloc en double');
    for (const st of plan.steps) for (const b of st.blocks) {
      assert.ok(printableIds.has(b.sectionId), `${b.sectionId} non imprimable`);
      assert.deepEqual(b.full.map(f => f.id).sort(), [...b.essential, ...b.more].map(f => f.id).sort(), `${b.id} : full = essentiel + plus`);
    }
    for (const s of printable) for (const f of s.fields) assert.ok(keys.includes(`${s.id}.${f.id}`), `${s.id}.${f.id} absent du plan`);
    if (plan.profile) {
      const ess = essentialKeys(plan);
      for (const ref of [...plan.profile.interrogatoire, ...plan.profile.examen]) {
        const r = parseRef(ref);
        const ids = r.sideWildcard ? [`${r.fieldId}_d`, `${r.fieldId}_g`] : [r.fieldId];
        assert.ok(ids.some(id => ess.has(`${r.sectionId}.${id}`)), `${plan.profile.id} : ${ref} pas en essentiel`);
      }
      if (plan.profile.score) assert.ok(ess.has(plan.profile.score), `${plan.profile.id} : score`);
    }
  }
  assert.ok(n > 100);
});

test('adaptatif : étapes, redondances (règles 6 et 7), raccourcis, suggestions, options filtrées', () => {
  const bilan = { type: 'initial', modules: [], data: {}, orientation: ori('epaule', 'epaule_tendinopathie', 'd') };
  const plan = buildStepPlan(bilan, { patient });
  assert.deepEqual(plan.modules, ['epaule']);
  assert.deepEqual(plan.breadcrumb.map(x => x.level), ['zone', 'articulation', 'profil']);
  assert.equal(plan.profile.id, 'epaule_tendinopathie');
  const ess = essentialKeys(plan);
  for (const k of ['anamnese.profession', 'prescription.prescripteur', 'anamnese.aides_techniques', 'diagnostic_kine.limitations',
    'diagnostic_kine.restrictions', 'plan_traitement.nb_seances', 'prescription.motif']) assert.ok(!ess.has(k), `${k} ne doit pas être essentiel`);
  for (const k of ['prescription.motifs', 'anamnese.anciennete', 'anamnese.mode_debut', 'drapeaux.rouges', 'douleur.eva_actuelle',
    'anamnese.antecedents', 'fonctionnel.activites_limitees', 'drapeaux.jaunes', 'epaule_scores.quickdash', 'plan_traitement.techniques',
    'anamnese.lateralite']) assert.ok(ess.has(k), `${k} essentiel`);
  const step1 = plan.steps[0].blocks.flatMap(b => b.essential.map(f => `${b.sectionId}.${f.id}`));
  assert.deepEqual(step1.sort(), ['anamnese.anciennete', 'anamnese.consignes_chir', 'anamnese.date_debut', 'anamnese.mode_debut',
    'prescription.acces_direct', 'prescription.diagnostic_medical', 'prescription.motifs', 'prescription.nb_seances'].sort());
  assert.ok(!plan.steps[0].blocks.some(b => b.sectionId === 'suivi'), 'pas de suivi au bilan initial');
  assert.ok(blockOf(plan, 'drapeaux_rouges').shortcuts.includes('aucun-drapeau'));
  assert.ok(blockOf(plan, 'diagnostic_kine').shortcuts.includes('diagnostic'));
  assert.deepEqual(blockOf(plan, 'objectifs').suggestions.objectifs, PROFILES.epaule_tendinopathie.objectifs);
  assert.ok(blockOf(plan, 'plan_traitement').shortcuts.includes('techniques'));
  assert.ok(blockOf(plan, 'epaule_amplitudes').shortcuts.includes('rom-normal'));
  assert.ok(blockOf(plan, 'epaule_musculaire').shortcuts.includes('mmt-5'));
  assert.equal(blockOf(plan, 'epaule_interrogatoire').essential.length, 3);
  assert.equal(blockOf(plan, 'observation').essential.length, 0, 'observation en « plus » hors post-op');
  // bilan final : suivi en tête, conclusion essentielle
  const fin = buildStepPlan({ ...bilan, type: 'final' }, { patient });
  assert.equal(fin.steps[0].blocks[0].sectionId, 'suivi');
  assert.ok(fin.steps[0].blocks[0].essential.length >= 3);
  assert.ok(essentialKeys(fin).has('conclusion.conclusion') && essentialKeys(fin).has('conclusion.propositions'));
  assert.ok(!ess.has('conclusion.conclusion'));
  // profil post-opératoire : cicatrice et œdème essentiels (avec leurs champs conditionnels)
  const po = essentialKeys(buildStepPlan({ ...bilan, orientation: ori('epaule', 'epaule_postop', 'd') }));
  assert.ok(po.has('observation.cicatrice') && po.has('observation.oedeme') && po.has('observation.oedeme_desc'));
  // options d'activités et de drapeaux filtrées par orientation (« aucun » toujours en tête)
  const acts = blockOf(plan, 'fonctionnel').essential.find(f => f.id === 'activites_limitees').options.map(o => o.value);
  assert.ok(acts.includes('coiffer') && acts.includes('travail') && !acts.includes('courir') && !acts.includes('mastiquer'));
  const rg = blockOf(plan, 'drapeaux_rouges').essential.find(f => f.id === 'rouges').options.map(o => o.value);
  assert.equal(rg[0], 'aucun');
  assert.ok(!rg.includes('rachis_inflammatoire') && rg.includes('impotence_trauma'));
  const rgL = blockOf(buildStepPlan({ ...bilan, orientation: ori('lombaire', 'lombaire_aigue') }), 'drapeaux_rouges').essential
    .find(f => f.id === 'rouges').options.map(o => o.value);
  assert.ok(rgL.includes('rachis_inflammatoire') && !rgL.includes('cervical_trauma') && !rgL.includes('impotence_trauma'));
  // option étiquetée déjà cochée : conservée même hors orientation
  const kept = buildStepPlan({ ...bilan, data: { drapeaux: { rouges: ['rachis_inflammatoire'] } } });
  assert.ok(blockOf(kept, 'drapeaux_rouges').essential.find(f => f.id === 'rouges').options.some(o => o.value === 'rachis_inflammatoire'));
});

test('adaptatif : clones dérivés (sous-éléments, onlySides) sans muter le schéma', () => {
  const snapshot = JSON.stringify([COMMON_SECTIONS, MODULES]);
  const bilan = { type: 'initial', modules: ['epaule'], data: {}, orientation: ori('epaule', 'epaule_tendinopathie', 'd') };
  const plan = buildStepPlan(bilan);
  const amp = blockOf(plan, 'epaule_amplitudes');
  const actives = amp.essential.find(f => f.id === 'actives');
  assert.deepEqual(actives.movements.map(m => m.id), ['flexion', 'abduction', 're1']);
  assert.deepEqual(actives.onlySides, ['d']);
  assert.ok(amp.essential.some(f => f.id === 'ri_main_dos_d') && !amp.essential.some(f => f.id === 'ri_main_dos_g'), 'paire G/D : côté atteint');
  assert.ok(amp.more.some(f => f.id === 'ri_main_dos_g'));
  assert.equal(amp.full.find(f => f.id === 'actives').movements.length, 6, 'version complète');
  assert.equal(amp.hasMore, true);
  actives.movements.push({ id: 'x' });
  actives.label = 'modifié';
  assert.equal(JSON.stringify([COMMON_SECTIONS, MODULES]), snapshot, 'schéma intact');
  // comparer / bilatéral / côté absent : pas de restriction de côté
  for (const o of [ori('epaule', 'epaule_tendinopathie', 'd', { comparer: true }), ori('epaule', 'epaule_tendinopathie', 'bilat'),
    ori('epaule', 'epaule_tendinopathie', null)]) {
    const a = blockOf(buildStepPlan({ ...bilan, orientation: o }), 'epaule_amplitudes');
    assert.equal(a.essential.find(f => f.id === 'actives').onlySides, undefined);
    assert.ok(a.essential.some(f => f.id === 'ri_main_dos_g') && a.essential.some(f => f.id === 'ri_main_dos_d'));
  }
  // valeur déjà saisie du côté sain : les deux côtés restent affichés
  const withG = { ...bilan, data: { epaule_amplitudes: { actives: { flexion: { g: 170 } } } } };
  assert.equal(blockOf(buildStepPlan(withG), 'epaule_amplitudes').essential.find(f => f.id === 'actives').onlySides, undefined);
  // articulation non latéralisée (rachis) : jamais de restriction de côté
  const cerv = buildStepPlan({ type: 'initial', modules: [], data: {}, orientation: ori('cervical', 'cervical_ncb', 'd') });
  assert.ok(allPlanFields(cerv).every(x => !x.f.onlySides));
  assert.equal(JSON.stringify([COMMON_SECTIONS, MODULES]), snapshot, 'schéma intact (2)');
});

test('adaptatif : rempli ⇒ essentiel (champs, sous-éléments, champs conditionnels)', () => {
  const data = {
    prescription: { prescripteur: 'Dr X', mention: ['urgent'] },
    anamnese: { profession: 'Maçon', environnement: 'Maison de plain-pied', aides_techniques: ['canne'] },
    douleur: { localisation: { marks: [{ x: 0.5, y: 0.5, view: 'face', kind: 'douleur' }] }, controlee_traitement: false },
    epaule_amplitudes: { actives: { re2: { d: 40 } }, passives: { re1: { d: 10 } } },
    epaule_tests: { instabilite: { sulcus: { d: 'neg' } } },
    epaule_interrogatoire: { nb_luxations: 0 },
    observation: { cicatrice: true },
    conclusion: { conclusion: 'Texte' },
    plan_traitement: { nb_seances: 12 },
  };
  const bilan = { type: 'initial', modules: ['epaule'], data, orientation: ori('epaule', 'epaule_tendinopathie', 'd') };
  const plan = buildStepPlan(bilan);
  const ess = essentialKeys(plan);
  for (const [sid, sv] of Object.entries(data)) for (const fid of Object.keys(sv)) assert.ok(ess.has(`${sid}.${fid}`), `${sid}.${fid} rempli mais caché`);
  const amp = blockOf(plan, 'epaule_amplitudes');
  assert.deepEqual(amp.essential.find(f => f.id === 'actives').movements.map(m => m.id), ['flexion', 'abduction', 're1', 're2']);
  assert.deepEqual(amp.essential.find(f => f.id === 'passives').movements.map(m => m.id), ['re1']);
  assert.deepEqual(blockOf(plan, 'epaule_tests').essential.find(f => f.id === 'instabilite').tests.map(t => t.id), ['sulcus']);
  assert.ok(blockOf(plan, 'observation').essential.some(f => f.id === 'cicatrice_desc'), 'champ conditionnel suit son déclencheur');
  assert.equal(isFilled(0), true);
  assert.equal(isFilled(false), true);
  assert.equal(isFilled(['aucun']), true);
  for (const v of [null, undefined, '', '  ', [], {}, { answers: {} }, { marks: [] }, { flexion: {} }]) assert.equal(isFilled(v), false, JSON.stringify(v));
});

test('adaptatif : réorientation sans perte (épaule → genou : éléments déjà saisis)', () => {
  const data = { epaule_amplitudes: { actives: { flexion: { d: 120 } } }, epaule_interrogatoire: { nuit: 'reveils' } };
  const bilan = { type: 'initial', modules: ['epaule', 'genou'], data, orientation: ori('genou', 'genou_lca', 'g') };
  const before = JSON.stringify(bilan);
  const plan = buildStepPlan(bilan);
  assert.equal(JSON.stringify(bilan), before, 'bilan non modifié');
  const step3 = plan.steps.find(s => s.id === 'examen').blocks;
  const deja = step3.filter(b => b.kind === 'deja-saisi');
  assert.deepEqual(deja.map(b => b.sectionId).sort(), ['epaule_amplitudes', 'epaule_interrogatoire']);
  for (const b of deja) assert.match(b.title, /Éléments déjà saisis/);
  const firstExtra = step3.findIndex(b => b.kind);
  assert.ok(firstExtra > 0 && step3.slice(firstExtra).every(b => b.kind), 'blocs hors orientation en fin d’étape 3');
  const amp = deja.find(b => b.sectionId === 'epaule_amplitudes');
  assert.deepEqual(amp.essential.find(f => f.id === 'actives').movements.map(m => m.id), ['flexion']);
  assert.equal(amp.essential.find(f => f.id === 'actives').onlySides, undefined, 'côté de l’ancienne orientation non imposé');
  assert.ok(getSectionsForBilan({ ...bilan, modules: plan.modules }).some(s => s.id === 'epaule_amplitudes'), 'toujours imprimable');
  assert.ok(essentialKeys(plan).has('genou_interrogatoire.lca_statut'));
  // module ajouté à la main sans données : proposé, replié
  const added = buildStepPlan({ ...bilan, data: {}, modules: ['genou', 'geriatrie'] });
  const ger = added.steps.find(s => s.id === 'examen').blocks.filter(b => b.sectionId.startsWith('geriatrie'));
  assert.ok(ger.length > 0 && ger.every(b => b.kind === 'module-ajoute' && b.essential.length === 0 && b.more.length > 0));
});

test('adaptatif : bilan V1 sans orientation (repli) et profil « inconnu » (dépistage)', () => {
  const v1 = richBilan(0);
  delete v1.orientation;
  const plan = buildStepPlan(v1, { patient });
  assert.deepEqual(plan.breadcrumb, []);
  assert.equal(plan.profile, null);
  assert.deepEqual(plan.modules, ALL_MODULES);
  const keys = allPlanFields(plan).map(x => x.key);
  assert.equal(new Set(keys).size, keys.length);
  const ess = essentialKeys(plan);
  for (const s of getSectionsForBilan(v1)) for (const f of s.fields) {
    if (f.type !== 'info' && isFilled(v1.data[s.id]?.[f.id])) assert.ok(ess.has(`${s.id}.${f.id}`), `${s.id}.${f.id}`);
    assert.ok(keys.includes(`${s.id}.${f.id}`), `${s.id}.${f.id} atteignable`);
  }
  assert.ok(!plan.steps.some(st => st.blocks.some(b => b.kind === 'deja-saisi')), 'pas de « déjà saisi » sans orientation');
  assert.ok(plan.steps[1].blocks.some(b => b.sectionId === 'epaule_interrogatoire'), 'interrogatoires des modules en étape 2');
  // V1 vide, sans module : uniquement le tronc commun, aucune erreur
  const empty = buildStepPlan({});
  assert.equal(empty.steps.length, 4);
  assert.ok(empty.steps.every(st => st.blocks.every(b => COMMON_SECTIONS.some(s => s.id === b.sectionId))));
  assert.doesNotThrow(() => buildStepPlan(null));
  // profil inconnu : examen de dépistage + score de l'articulation, pas de suggestions
  const inc = buildStepPlan({ type: 'initial', modules: [], data: {}, orientation: ori('epaule', 'inconnu', 'g') });
  const incEss = essentialKeys(inc);
  for (const ref of ARTICULATIONS.epaule.screening) assert.ok(incEss.has(ref.split(':')[0]), ref);
  assert.ok(incEss.has('epaule_scores.quickdash'));
  assert.equal(blockOf(inc, 'objectifs').suggestions, undefined);
  assert.deepEqual(inc.breadcrumb.map(x => x.id), ['membre_sup', 'epaule', 'inconnu']);
});

test('adaptatif : épaule / tendinopathie / côté droit — éléments essentiels entre 40 et 60', () => {
  const bilan = { type: 'initial', modules: [], data: {}, orientation: ori('epaule', 'epaule_tendinopathie', 'd') };
  const c = countEssential(buildStepPlan(bilan), bilan);
  console.log(`        éléments essentiels (épaule, tendinopathie, D, bilan initial) : ${c.total} `
    + `(${c.fields} champs ; étapes ${Object.values(c.parStep).join(' + ')})`);
  assert.ok(c.total >= 40 && c.total <= 60, `${c.total}`);
  for (const { bilan: b, plan } of everyPlan()) {
    if (b.type !== 'initial' || !plan.profile) continue;
    const n = countEssential(plan, b).total;
    assert.ok(n >= 25 && n <= 75, `${plan.profile.id} : ${n} éléments essentiels`);
  }
});

test('adaptatif : bilan adaptatif rempli -> PDF et brouillons sans erreur, nouvelles sections imprimées', () => {
  const b = { ...richBilan(0, { modules: ['epaule', 'rachis_dorsal'] }), orientation: ori('epaule', 'epaule_instabilite', 'd') };
  for (const s of getSectionsForBilan(b)) assert.ok(b.data[s.id], s.id);
  assert.ok(b.data.epaule_interrogatoire.nb_luxations !== undefined);
  const plan = buildStepPlan(b, { patient });
  assert.ok(plan.steps.every(st => st.blocks.length > 0));
  for (const mode of ['complet', 'synthese']) {
    const doc = buildDocDefinition({ bilan: b, patient, previousBilans: [], settings: {}, mode }, deps);
    JSON.stringify(doc.content);
    if (mode === 'complet') {
      const t = texts(doc);
      assert.match(t, /Épaule — Interrogatoire spécifique/);
      assert.match(t, /Rachis dorsal — Mobilité/);
      assert.match(t, /Activités limitées/);
    }
  }
  const diag = draftDiagnostic(b, ctx);
  assert.match(diag.limitations, /Activités limitées ou douloureuses/);
  assert.match(diag.restrictions, /sportive/);
  const syn = draftSynthesisText({ ...b, data: { ...b.data, prescription: { motifs: ['douleur', 'instabilite'] } } }, ctx);
  assert.match(syn, /Motif de prise en charge : douleur, instabilité/);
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
