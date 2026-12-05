// STUB TEMPORAIRE — remplacé à l'intégration (version réelle : agent Expert métier, docs/ARCHITECTURE.md § V1.1).
// Résolveur minimal du bilan adaptatif, pur (sans DOM), respectant le contrat : STEPS, modulesForOrientation,
// buildStepPlan, describeOrientation. Profils couverts : voir js/schema/profiles/index.js (stub).
// Repli : sans profil, examen = dépistage de l'articulation ; sans articulation, toutes les sections des modules actifs.

import { getSectionsForBilan, getModule } from './index.js';
import { ZONES, ARTICULATIONS, PROFILES } from './profiles/index.js';

export const STEPS = [
  { id: 'orientation', title: 'Motif et orientation' },
  { id: 'interrogatoire', title: 'Interrogatoire' },
  { id: 'examen', title: 'Examen' },
  { id: 'synthese', title: 'Synthèse et plan' },
];

const SIDE_LABEL = { g: 'G', d: 'D', bilat: 'bilatéral' };

/** Modules du schéma correspondant à l'orientation (ex. ['epaule']). */
export function modulesForOrientation(orientation) {
  const a = ARTICULATIONS[orientation?.articulation];
  return a?.module && getModule(a.module) ? [a.module] : [];
}

/** « Membre supérieur › Épaule › Tendinopathie de la coiffe (D) » ou ''. */
export function describeOrientation(orientation) {
  const crumbs = breadcrumbOf(orientation);
  const side = crumbs.find(c => c.level === 'cote');
  const text = crumbs.filter(c => c.level !== 'cote').map(c => c.label).join(' › ');
  return text && side ? `${text} (${side.label})` : text;
}

function breadcrumbOf(o) {
  if (!o || typeof o !== 'object') return [];
  const out = [];
  const zone = ZONES.find(z => z.id === o.zone);
  if (zone) out.push({ level: 'zone', id: zone.id, label: zone.label });
  const a = ARTICULATIONS[o.articulation];
  if (a) out.push({ level: 'articulation', id: a.id, label: a.label });
  if (o.profil === 'inconnu') out.push({ level: 'profil', id: 'inconnu', label: 'Je ne sais pas encore' });
  else if (PROFILES[o.profil]) out.push({ level: 'profil', id: o.profil, label: PROFILES[o.profil].label });
  if (a?.bilateral && SIDE_LABEL[o.cote]) out.push({ level: 'cote', id: o.cote, label: SIDE_LABEL[o.cote] });
  return out;
}

// ---------- valeurs ----------
const hasSub = e => e && typeof e === 'object' && Object.values(e).some(v => v !== null && v !== undefined && v !== '');
function isFilled(field, v) {
  if (v === null || v === undefined || field.type === 'info') return false;
  switch (field.type) {
    case 'number': case 'measure': case 'eva': return typeof v === 'number' && Number.isFinite(v);
    case 'bool': return v === true || v === false;
    case 'checkboxes': return Array.isArray(v) && v.length > 0;
    case 'rom': case 'mmt': case 'tests': return typeof v === 'object' && Object.values(v).some(hasSub);
    case 'questionnaire': return !!v.answers && Object.values(v.answers).some(x => x !== null && x !== undefined);
    case 'bodychart': return Array.isArray(v.marks) && v.marks.length > 0;
    default: return typeof v === 'object' ? Object.keys(v).length > 0 : String(v).trim() !== '';
  }
}
const SUB_KEY = { rom: 'movements', mmt: 'muscles', tests: 'tests' };

// Disposition par défaut du tronc commun : étape, champs essentiels, raccourcis.
const COMMON_LAYOUT = {
  prescription: { step: 0, essential: ['motif', 'diagnostic_medical', 'nb_seances'] },
  suivi: { step: 0, essential: ['nb_seances_effectuees', 'evolution_inattendue', 'resultats'] },
  drapeaux: { step: 0, essential: ['rouges'], shortcuts: ['aucun-drapeau'] },
  anamnese: { step: 1, essential: ['histoire', 'atcd_medicaux'] },
  douleur: { step: 1, essential: ['eva_actuelle', 'eva_max', 'type'] },
  fonctionnel: { step: 1, essential: ['limitations', 'autonomie'] },
  observation: { step: 2, essential: ['palpation'] },
  diagnostic_kine: { step: 3, essential: ['deficiences', 'hypotheses'], shortcuts: ['diagnostic'] },
  objectifs: { step: 3, essential: ['patient', 'court_terme'], shortcuts: ['objectifs'] },
  plan_traitement: { step: 3, essential: ['techniques', 'frequence', 'lieu'], shortcuts: ['techniques'] },
  conclusion: { step: 3, essential: ['conclusion'] },
};

function parseRef(ref) {
  const m = /^([\w]+)\.([\w]+)(?::([\w,]+))?(?:\|[\w]+)?$/.exec(String(ref || '').trim());
  return m ? { sid: m[1], fid: m[2], subs: m[3] ? m[3].split(',') : null } : null;
}

/**
 * Plan = { steps: [{ id, title, blocks }], breadcrumb, profile }.
 * Block = { id, sectionId, title, essential, more, full, shortcuts, suggestions? }.
 */
export function buildStepPlan(bilan, { patient } = {}) { // eslint-disable-line no-unused-vars
  const b = bilan && typeof bilan === 'object' ? bilan : {};
  const data = b.data && typeof b.data === 'object' ? b.data : {};
  const o = b.orientation && typeof b.orientation === 'object' ? b.orientation : {};
  const art = ARTICULATIONS[o.articulation] || null;
  const profile = PROFILES[o.profil] && PROFILES[o.profil].articulation === o.articulation ? PROFILES[o.profil] : null;
  let sections = [];
  try { sections = getSectionsForBilan(b) || []; } catch { sections = []; }
  const byId = Object.fromEntries(sections.map(s => [s.id, s]));
  const orientMods = new Set(modulesForOrientation(o));
  const sectionModule = {};
  for (const id of b.modules || []) for (const s of getModule(id)?.sections || []) sectionModule[s.id] = id;

  const val = (sid, fid) => data[sid]?.[fid];
  const otherSideFilled = (field, value, keep) => {
    if (!value || typeof value !== 'object') return false;
    return Object.values(value).some(e => e && typeof e === 'object'
      && Object.entries(e).some(([k, x]) => k !== keep && k !== 'v' && x !== null && x !== undefined && x !== ''));
  };
  const singleSide = (o.cote === 'g' || o.cote === 'd') && !o.comparer && art?.bilateral ? o.cote : null;

  /** Clone dérivé : sous-éléments filtrés (+ remplis), options filtrées, côté unique. */
  function derive(field, sid, subs) {
    const value = val(sid, field.id);
    const clone = { ...field };
    const key = SUB_KEY[field.type];
    if (key && subs) {
      const want = new Set(subs);
      clone[key] = (field[key] || []).filter(it => want.has(it.id) || hasSub(value?.[it.id]));
    }
    if (Array.isArray(field.options) && field.options.some(op => op.zones || op.articulations)) {
      const cur = Array.isArray(value) ? value : [value];
      clone.options = field.options.filter(op => cur.includes(op.value)
        || ((!op.zones || op.zones.includes(o.zone)) && (!op.articulations || op.articulations.includes(o.articulation))));
    }
    if (field.bilateral && singleSide && !otherSideFilled(field, value, singleSide)) clone.onlySides = [singleSide];
    return clone;
  }

  const steps = STEPS.map(s => ({ id: s.id, title: s.title, blocks: [] }));
  const placed = new Set();
  const blockOf = {}; // `${step}:${sid}` -> draft block
  function draftBlock(step, sid, title) {
    const k = `${step}:${sid}`;
    if (!blockOf[k]) {
      const lay = COMMON_LAYOUT[sid];
      blockOf[k] = { id: `${STEPS[step].id}:${sid}`, sectionId: sid, title: title || byId[sid].title, entries: [], home: false,
        shortcuts: [...(lay?.shortcuts || [])] };
      steps[step].blocks.push(blockOf[k]);
    }
    return blockOf[k];
  }
  function place(step, ref) {
    const r = typeof ref === 'string' ? parseRef(ref) : ref;
    if (!r || !byId[r.sid]) return;
    const field = byId[r.sid].fields.find(f => f.id === r.fid);
    const k = `${r.sid}.${r.fid}`;
    if (!field || field.type === 'info' || placed.has(k)) return;
    placed.add(k);
    draftBlock(step, r.sid).entries.push({ field, subs: r.subs });
  }

  // 1. Essentiels : tronc commun, profil, dépistage, score.
  const homeStep = {};
  for (const s of sections) {
    const lay = COMMON_LAYOUT[s.id];
    if (lay) homeStep[s.id] = lay.step;
  }
  const commonOrder = sections.filter(s => COMMON_LAYOUT[s.id]);
  for (const s of commonOrder) {
    const blk = draftBlock(homeStep[s.id], s.id);
    blk.home = true;
    for (const fid of COMMON_LAYOUT[s.id].essential) place(homeStep[s.id], { sid: s.id, fid, subs: null });
  }
  for (const ref of profile?.essentiel || []) { const r = parseRef(ref); if (r && homeStep[r.sid] !== undefined) place(homeStep[r.sid], r); }
  for (const ref of profile?.interrogatoire || []) place(1, ref);
  const exam = profile ? [...profile.examen, profile.score] : art ? [...(art.screening || []), art.score] : [];
  for (const ref of exam.filter(Boolean)) place(2, ref);

  // 2. Sections des modules : celles de l'orientation (ou toutes sans articulation), puis « déjà saisis ».
  const moduleSections = sections.filter(s => sectionModule[s.id]);
  const sectionHasData = s => s.fields.some(f => isFilled(f, val(s.id, f.id)));
  for (const s of moduleSections) {
    const inOrientation = !art || orientMods.has(sectionModule[s.id]);
    if (inOrientation) { draftBlock(2, s.id).home = true; homeStep[s.id] = 2; }
  }
  for (const s of moduleSections) {
    if (homeStep[s.id] !== undefined || !sectionHasData(s)) continue;
    const blk = draftBlock(2, s.id, `Éléments déjà saisis — ${s.title}`);
    blk.home = true; homeStep[s.id] = 2;
  }

  // 3. Champs restants -> « more » du bloc d'origine ; champs remplis -> toujours en essentiel.
  const finalSteps = steps.map(st => ({ id: st.id, title: st.title, blocks: [] }));
  steps.forEach((st, i) => {
    for (const blk of st.blocks) {
      const s = byId[blk.sectionId];
      const values = data[s.id] || {};
      const essentialIds = new Set(blk.entries.map(e => e.field.id));
      const restFields = blk.home ? s.fields.filter(f => f.type !== 'info' && !placed.has(`${s.id}.${f.id}`)) : [];
      for (const f of restFields) placed.add(`${s.id}.${f.id}`);
      // Remplis : remontés en essentiel.
      const filledRest = restFields.filter(f => isFilled(f, values[f.id]));
      const entries = [...blk.entries, ...filledRest.map(f => ({ field: f, subs: SUB_KEY[f.type] ? [] : null }))];
      const order = f => s.fields.indexOf(f);
      entries.sort((a, c) => order(a.field) - order(c.field));
      const essential = entries.map(e => derive(e.field, s.id, e.subs));
      const moreFields = restFields.filter(f => !filledRest.includes(f));
      const more = moreFields.map(f => derive(f, s.id, null));
      const inBlock = new Set([...entries.map(e => e.field.id), ...moreFields.map(f => f.id)]);
      const full = s.fields.filter(f => inBlock.has(f.id)).map(f => derive(f, s.id, null));
      if (!essential.length && !more.length) return;
      const shortcuts = [...blk.shortcuts];
      if (full.some(f => f.type === 'rom')) shortcuts.push('rom-normal');
      if (full.some(f => f.type === 'mmt')) shortcuts.push('mmt-5');
      const out = { id: blk.id, sectionId: s.id, title: blk.title, essential, more, full,
        shortcuts: shortcuts.filter(sc => sc !== 'aucun-drapeau' || inBlock.has('rouges')) };
      if (essentialIds.size === 0 && !essential.length) out.essential = [];
      if (s.id === 'objectifs' || s.id === 'plan_traitement') {
        out.suggestions = { objectifs: profile?.objectifs || [], techniques: profile?.techniques || [] };
      }
      finalSteps[i].blocks.push(out);
    }
  });

  return { steps: finalSteps, breadcrumb: breadcrumbOf(o), profile };
}
