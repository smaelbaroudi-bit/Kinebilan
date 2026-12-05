// Résolveur du bilan adaptatif (V1.1) — contrat : docs/ARCHITECTURE.md, « Résolveur ».
// PUR : aucun DOM, aucune écriture. Il ne fait que CHOISIR et ORDONNER des champs existants du schéma ;
// les valeurs restent dans bilan.data[sectionId][fieldId]. Les champs renvoyés sont des clones dérivés
// (copies superficielles, tableaux de sous-éléments recréés) : le schéma d'origine n'est jamais modifié.
//
// Règles (numérotées comme dans le contrat) :
// 1. un champ (section.champ) n'apparaît que dans UN bloc du plan ;
// 2. un champ ou sous-élément rempli est toujours en `essential` ;
// 3. clones dérivés : sous-éléments filtrés, options filtrées par zone / articulation, `onlySides` ;
// 4. sans orientation ou profil « inconnu » : repli (dépistage, ou sections des modules actifs) ;
// 5. sections de modules hors orientation contenant des données : blocs « Éléments déjà saisis » ;
// 6. bilans intermédiaire / final : section `suivi` en tête de l'étape 1 ;
// 7. redondances retirées de l'essentiel (profession, prescripteur, aides techniques de l'anamnèse,
//    limitations / restrictions du diagnostic, nombre de séances du plan).
// Un champ conditionnel (showIf) suit son champ déclencheur dans le même bloc ; son affichage reste géré
// par le moteur de rendu (isFieldVisible).

import { getSectionsForBilan, MODULES } from './index.js';
import { ZONES, ARTICULATIONS, PROFILES, parseRef } from './profiles/index.js';
import { isFieldVisible } from './helpers.js';

export const STEPS = [
  { id: 'orientation', title: 'Motif et orientation' },
  { id: 'interrogatoire', title: 'Interrogatoire' },
  { id: 'examen', title: 'Examen' },
  { id: 'synthese', title: 'Synthèse et plan' },
];

const COTE_LABEL = { g: 'côté gauche', d: 'côté droit', bilat: 'bilatéral' };
const SUB_KEY = { rom: 'movements', mmt: 'muscles', tests: 'tests' };
const SIDED = new Set(['rom', 'mmt', 'tests']);

// Sections de modules existantes qui relèvent de l'interrogatoire (placées à l'étape 2).
const INTERRO_SECTIONS = new Set(['geriatrie_chutes', 'perineo_contexte', 'perineo_obstetrique', 'perineo_symptomes', 'atm_contexte']);
const isInterroSection = sid => sid.endsWith('_interrogatoire') || INTERRO_SECTIONS.has(sid);

const MODULE_OF_SECTION = {};
for (const m of MODULES) for (const s of m.sections) MODULE_OF_SECTION[s.id] = m.id;

// ---------------------------------------------------------------------------------------------------------
// Orientation
// ---------------------------------------------------------------------------------------------------------

function resolveOrientation(o) {
  const src = o && typeof o === 'object' ? o : {};
  const art = ARTICULATIONS[src.articulation] || null;
  const zoneId = (art && art.zone) || (ZONES.some(z => z.id === src.zone) ? src.zone : null);
  const zone = ZONES.find(z => z.id === zoneId) || null;
  const candidate = src.profil && src.profil !== 'inconnu' ? PROFILES[src.profil] : null;
  const profile = candidate && art && candidate.articulation === art.id ? candidate : null;
  const cote = ['g', 'd', 'bilat'].includes(src.cote) ? src.cote : null;
  return {
    zone, art, profile,
    inconnu: src.profil === 'inconnu',
    cote, comparer: src.comparer === true,
  };
}

/** Modules à activer pour une orientation (ex. ['epaule']). */
export function modulesForOrientation(orientation) {
  const art = ARTICULATIONS[orientation?.articulation];
  return art ? [art.module] : [];
}

/**
 * Libellé d'une orientation pour le PDF et l'en-tête :
 * « Membre supérieur › Épaule › Tendinopathie de la coiffe / conflit sous-acromial — côté droit ». '' si rien.
 */
export function describeOrientation(orientation) {
  const r = resolveOrientation(orientation);
  const parts = [];
  if (r.zone) parts.push(r.zone.label);
  if (r.art) parts.push(r.art.label);
  if (r.profile) parts.push(r.profile.label);
  else if (r.art && r.inconnu) parts.push('Diagnostic à préciser');
  if (!parts.length) return '';
  const cote = r.cote && (r.art || r.zone) ? COTE_LABEL[r.cote] : '';
  return parts.join(' › ') + (cote ? ` — ${cote}` : '');
}

function breadcrumbOf(r) {
  const out = [];
  if (r.zone) out.push({ level: 'zone', id: r.zone.id, label: r.zone.label });
  if (r.art) out.push({ level: 'articulation', id: r.art.id, label: r.art.label });
  if (r.profile) out.push({ level: 'profil', id: r.profile.id, label: r.profile.label });
  else if (r.art && r.inconnu) out.push({ level: 'profil', id: 'inconnu', label: 'Je ne sais pas encore' });
  return out;
}

// ---------------------------------------------------------------------------------------------------------
// Valeurs
// ---------------------------------------------------------------------------------------------------------

/** Valeur renseignée (y compris « Aucun » coché, false pour un Oui/Non, 0). */
export function isFilled(v) {
  if (v === null || v === undefined) return false;
  if (typeof v === 'string') return v.trim() !== '';
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v === 'boolean') return true;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') {
    if (Array.isArray(v.marks)) return v.marks.length > 0;
    if ('answers' in v) return !!v.answers && Object.values(v.answers).some(isFilled);
    return Object.values(v).some(isFilled);
  }
  return false;
}

/** Sous-éléments renseignés d'un champ rom / mmt / tests. */
function filledSubs(field, value) {
  if (!SUB_KEY[field.type] || !value || typeof value !== 'object') return [];
  return (field[SUB_KEY[field.type]] || []).map(x => x.id).filter(id => isFilled(value[id]));
}

/** Côtés renseignés ('g' / 'd') d'une valeur rom / mmt / tests. */
function filledSides(value) {
  const out = new Set();
  if (!value || typeof value !== 'object') return out;
  for (const sub of Object.values(value)) {
    if (!sub || typeof sub !== 'object') continue;
    for (const s of ['g', 'd']) if (isFilled(sub[s])) out.add(s);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------
// Plan
// ---------------------------------------------------------------------------------------------------------

/**
 * Construit le plan d'étapes du bilan. `patient` est accepté pour le contrat (pré-remplissages éventuels),
 * il n'influence pas le choix des champs.
 * -> { steps: [{ id, title, blocks }], breadcrumb, profile, modules, orientation }
 */
export function buildStepPlan(bilan, { patient } = {}) { // eslint-disable-line no-unused-vars
  const b = bilan && typeof bilan === 'object' ? bilan : {};
  const type = b.type || 'initial';
  const data = b.data && typeof b.data === 'object' ? b.data : {};
  const R = resolveOrientation(b.orientation);
  const oriModules = modulesForOrientation({ articulation: R.art?.id });
  const modules = [...new Set([...(Array.isArray(b.modules) ? b.modules : []), ...oriModules])];
  const sections = getSectionsForBilan({ ...b, type, modules });
  const secById = Object.fromEntries(sections.map(s => [s.id, s]));
  const sv = sid => (data[sid] && typeof data[sid] === 'object' ? data[sid] : {});
  const sectionHasData = sid => (secById[sid]?.fields || []).some(f => f.type !== 'info' && isFilled(sv(sid)[f.id]));
  const oriModuleSet = new Set(oriModules);
  const sideMode = R.art && R.art.bilateral && (R.cote === 'g' || R.cote === 'd') && !R.comparer ? R.cote : null;

  // ---- références du profil (ou du dépistage) ----
  const P = R.profile;
  const examRefs = P ? P.examen : R.art ? R.art.screening : [];
  const interroRefs = P ? P.interrogatoire : [];
  const scoreRef = P ? P.score : R.art ? R.art.score : null;
  const commonExtra = [...(P ? P.essentiel || [] : [])];
  if (sv('anamnese').mode_debut === 'postop') commonExtra.push('observation.cicatrice');
  // Références vers le tronc commun présentes dans l'interrogatoire / l'examen : routées vers leur bloc d'origine.
  const isCommonRef = ref => { const r = parseRef(ref); return r && secById[r.sectionId] && !MODULE_OF_SECTION[r.sectionId]; };
  for (const ref of [...interroRefs, ...examRefs]) if (isCommonRef(ref)) commonExtra.push(ref);

  // ---- constructeur ----
  const blocks = [];          // dans l'ordre du plan
  const claimed = new Map();  // 'sid.fid' -> { block, subs: Set|null }
  const usedIds = new Set();

  const newBlock = (step, sectionId, { id, title, pool = null, restHolder = false, kind } = {}) => {
    if (!secById[sectionId]) return null;
    let bid = id || sectionId;
    while (usedIds.has(bid)) bid += '_';
    usedIds.add(bid);
    const blk = { id: bid, step, sectionId, title: title || secById[sectionId].title, pool: pool && new Set(pool), restHolder, kind,
      shortcuts: [], suggestions: undefined, truncated: false };
    blocks.push(blk);
    return blk;
  };

  const fieldOf = (sid, fid) => (secById[sid]?.fields || []).find(f => f.id === fid) || null;

  /** Champs conditionnels (showIf) d'un déclencheur, récursivement. */
  const dependents = (sid, fid, seen = new Set()) => {
    const out = [];
    for (const f of secById[sid]?.fields || []) {
      if (f.showIf && f.showIf.field === fid && !seen.has(f.id)) {
        seen.add(f.id);
        out.push(f.id, ...dependents(sid, f.id, seen));
      }
    }
    return out;
  };

  const claimField = (blk, sid, fid, subs) => {
    const key = `${sid}.${fid}`;
    const cur = claimed.get(key);
    if (cur) {
      if (cur.block !== blk) return; // règle 1 : premier bloc servi
      if (cur.subs === null || subs === null) cur.subs = null;
      else for (const s of subs) cur.subs.add(s);
      return;
    }
    claimed.set(key, { block: blk, subs: subs ? new Set(subs) : null });
    for (const dep of dependents(sid, fid)) if (!claimed.has(`${sid}.${dep}`)) claimed.set(`${sid}.${dep}`, { block: blk, subs: null });
  };

  /** Applique une référence au bloc (le bloc doit porter la même section). */
  const claimRef = (blk, ref) => {
    const r = parseRef(ref);
    if (!blk || !r || r.sectionId !== blk.sectionId) return;
    const sid = r.sectionId;
    let fids = [r.fieldId];
    if (r.sideWildcard) {
      const g = `${r.fieldId}_g`;
      const d = `${r.fieldId}_d`;
      fids = [g, d];
      if (sideMode && oriModuleSet.has(MODULE_OF_SECTION[sid])) {
        const other = sideMode === 'g' ? d : g;
        if (!isFilled(sv(sid)[other])) { fids = [sideMode === 'g' ? g : d]; blk.truncated = true; }
      }
    }
    for (const fid of fids) {
      const f = fieldOf(sid, fid);
      if (!f) continue;
      const subs = r.subs && SUB_KEY[f.type] ? r.subs.filter(id => (f[SUB_KEY[f.type]] || []).some(x => x.id === id)) : null;
      claimField(blk, sid, fid, subs);
    }
  };

  /** Bloc du tronc commun : refs de base + refs du profil qui tombent dans son périmètre. */
  const commonBlock = (step, sectionId, baseFields, opts = {}) => {
    const blk = newBlock(step, sectionId, opts);
    if (!blk) return null;
    for (const fid of baseFields) claimRef(blk, `${sectionId}.${fid}`);
    for (const ref of commonExtra) {
      const r = parseRef(ref);
      if (!r || r.sectionId !== sectionId) continue;
      if (blk.pool && !blk.pool.has(r.fieldId) && !blk.pool.has(`${r.fieldId}_g`)) continue;
      claimRef(blk, ref);
    }
    return blk;
  };

  /** Blocs de module, regroupés par section dans l'ordre des refs. */
  const moduleBlocks = (step, refs, idFor = sid => sid) => {
    for (const ref of refs) {
      const r = parseRef(ref);
      if (!r || !secById[r.sectionId] || !MODULE_OF_SECTION[r.sectionId]) continue;
      const blk = blocks.find(x => x.step === step && x.sectionId === r.sectionId)
        || newBlock(step, r.sectionId, { id: idFor(r.sectionId) });
      claimRef(blk, ref);
    }
  };

  const ANAM_DEBUT = ['mode_debut', 'date_debut', 'consignes_chir', 'anciennete', 'histoire', 'mecanisme'];
  const ANAM_ATCD = ['antecedents', 'traitements', 'atcd_medicaux', 'atcd_chirurgicaux', 'examens', 'reeducation_ant'];

  // ===== Étape 1 — Motif et orientation =====
  if (secById.suivi) {
    commonBlock('orientation', 'suivi', ['nb_seances_effectuees', 'evolution_inattendue', 'evenements', 'resultats']);
  }
  commonBlock('orientation', 'prescription', ['motifs', 'acces_direct', 'nb_seances', 'diagnostic_medical']);
  commonBlock('orientation', 'anamnese', ['mode_debut', 'date_debut', 'consignes_chir', 'anciennete'],
    { id: 'anamnese_debut', title: 'Début des troubles', pool: ANAM_DEBUT });

  // ===== Étape 2 — Interrogatoire =====
  const rouges = commonBlock('interrogatoire', 'drapeaux', ['rouges', 'conduite'],
    { id: 'drapeaux_rouges', title: 'Drapeaux rouges', pool: ['rouges', 'conduite'] });
  if (rouges) rouges.shortcuts.push('aucun-drapeau');
  commonBlock('interrogatoire', 'douleur', ['eva_actuelle', 'eva_max', 'type', 'horaire'], { restHolder: true });
  commonBlock('interrogatoire', 'anamnese', ['antecedents', 'traitements'],
    { id: 'anamnese_atcd', title: 'Antécédents et traitements', pool: ANAM_ATCD });
  // Questions du profil : sections d'interrogatoire du module, puis éventuelles autres sections citées.
  moduleBlocks('interrogatoire', [
    ...interroRefs,
    ...examRefs.filter(ref => { const r = parseRef(ref); return r && isInterroSection(r.sectionId); }),
  ], sid => (isInterroSection(sid) ? sid : `${sid}__interrogatoire`));
  // Sections d'interrogatoire des modules orientés (ou de tous les modules actifs sans articulation).
  const interroModules = R.art ? oriModules : modules;
  for (const mid of interroModules) {
    for (const s of MODULES.find(m => m.id === mid)?.sections || []) {
      if (secById[s.id] && isInterroSection(s.id) && !blocks.some(x => x.sectionId === s.id && x.step === 'interrogatoire')) {
        newBlock('interrogatoire', s.id, { restHolder: true });
      }
    }
  }
  commonBlock('interrogatoire', 'fonctionnel', ['activites_limitees'], { restHolder: true });
  commonBlock('interrogatoire', 'anamnese', ['arret_travail', 'arret_sport'],
    { id: 'anamnese_vie', title: 'Travail, sport et contexte de vie', restHolder: true });
  commonBlock('interrogatoire', 'drapeaux', ['jaunes', 'jaunes_notes'],
    { id: 'drapeaux_jaunes', title: 'Drapeaux jaunes (facteurs psychosociaux)', pool: ['jaunes', 'jaunes_notes'] });

  // ===== Étape 3 — Examen =====
  commonBlock('examen', 'observation', [], { restHolder: true });
  moduleBlocks('examen', examRefs.filter(ref => { const r = parseRef(ref); return r && !isInterroSection(r.sectionId); }));
  if (scoreRef) moduleBlocks('examen', [scoreRef]);
  // Autres sections des modules orientés (ou de tous les modules actifs, en repli sans articulation).
  const examModules = R.art ? oriModules : modules;
  for (const mid of examModules) {
    for (const s of MODULES.find(m => m.id === mid)?.sections || []) {
      if (!secById[s.id] || isInterroSection(s.id)) continue;
      if (!blocks.some(x => x.sectionId === s.id && x.step === 'examen')) newBlock('examen', s.id);
    }
  }
  // Règle 5 : modules actifs hors orientation (données d'une orientation précédente, ou module ajouté à la main).
  if (R.art) {
    for (const mid of modules) {
      if (oriModuleSet.has(mid)) continue;
      for (const s of MODULES.find(m => m.id === mid)?.sections || []) {
        if (!secById[s.id]) continue;
        const has = sectionHasData(s.id);
        newBlock('examen', s.id, has
          ? { id: `deja_${s.id}`, title: `Éléments déjà saisis — ${s.title}`, kind: 'deja-saisi', restHolder: true }
          : { kind: 'module-ajoute', restHolder: true });
      }
    }
  }

  // ===== Étape 4 — Synthèse et plan =====
  const diag = commonBlock('synthese', 'diagnostic_kine', ['deficiences', 'hypotheses']);
  if (diag) diag.shortcuts.push('diagnostic');
  const sugg = P ? { objectifs: [...P.objectifs], techniques: [...P.techniques] } : null;
  const obj = commonBlock('synthese', 'objectifs', ['patient', 'court_terme']);
  if (obj && sugg) { obj.shortcuts.push('objectifs'); obj.suggestions = sugg; }
  const plan = commonBlock('synthese', 'plan_traitement', ['techniques', 'frequence', 'lieu']);
  if (plan && sugg) { plan.shortcuts.push('techniques'); plan.suggestions = { objectifs: [...sugg.objectifs], techniques: [...sugg.techniques] }; }
  commonBlock('synthese', 'conclusion', type === 'final' ? ['propositions', 'conclusion'] : []);

  // ---- Sections actives restées sans bloc (sécurité : tout champ imprimable reste atteignable) ----
  for (const s of sections) {
    if (!blocks.some(x => x.sectionId === s.id)) newBlock(isInterroSection(s.id) ? 'interrogatoire' : 'examen', s.id, { restHolder: true });
  }

  // ---- Répartition du reste (« Plus d'éléments ») ----
  const restOwner = new Map(); // 'sid.fid' -> block
  for (const s of sections) {
    const own = blocks.filter(x => x.sectionId === s.id);
    const preferredStep = MODULE_OF_SECTION[s.id] ? (isInterroSection(s.id) ? 'interrogatoire' : 'examen') : null;
    const holder = own.find(x => x.restHolder) || (preferredStep && own.find(x => x.step === preferredStep)) || own.find(x => !x.pool) || own[0];
    for (const f of s.fields) {
      const key = `${s.id}.${f.id}`;
      if (claimed.has(key)) continue;
      const byPool = own.find(x => x.pool && x.pool.has(f.id));
      restOwner.set(key, byPool || holder);
    }
  }

  // ---- Matérialisation des blocs ----
  const ori = { zone: R.zone?.id || null, articulation: R.art?.id || null };
  const steps = STEPS.map(st => ({ id: st.id, title: st.title, blocks: [] }));
  for (const blk of blocks) {
    const sec = secById[blk.sectionId];
    const values = sv(blk.sectionId);
    const inOriModule = oriModuleSet.has(MODULE_OF_SECTION[blk.sectionId]);
    let essential = [];
    let more = [];
    const full = [];
    let truncated = blk.truncated;
    const isMine = f => { const key = `${sec.id}.${f.id}`; const c = claimed.get(key); return c ? c.block === blk : restOwner.get(key) === blk; };
    const mineFields = sec.fields.filter(isMine);
    // Essentiels : réclamés par ce bloc, ou remplis (règle 2), puis leurs champs conditionnels (récursivement).
    const essIds = new Set(mineFields.filter(f => claimed.has(`${sec.id}.${f.id}`) || (f.type !== 'info' && isFilled(values[f.id]))).map(f => f.id));
    for (let grew = true; grew;) {
      grew = false;
      for (const f of mineFields) if (!essIds.has(f.id) && f.showIf && essIds.has(f.showIf.field)) { essIds.add(f.id); grew = true; }
    }
    for (const f of mineFields) {
      const key = `${sec.id}.${f.id}`;
      const c = claimed.get(key);
      const value = values[f.id];
      const onlySides = sideMode && inOriModule && f.bilateral && SIDED.has(f.type)
        && !filledSides(value).has(sideMode === 'g' ? 'd' : 'g') ? [sideMode] : null;
      const subKey = SUB_KEY[f.type];
      let subs = null; // null = tous les sous-éléments
      if (c) {
        if (c.subs && subKey) subs = new Set([...c.subs, ...filledSubs(f, value)]); // règle 2 (sous-éléments)
      } else if (subKey && isFilled(value)) {
        subs = new Set(filledSubs(f, value)); // règle 2 : seuls les sous-éléments remplis remontent
      }
      if (essIds.has(f.id)) {
        const d = derive(f, { subs, onlySides, ori, value, filterOptions: true });
        if (subs && subs.size < (f[subKey] || []).length) truncated = true;
        if (d.options && d.options.length < f.options.length) truncated = true;
        essential.push(d);
      } else {
        more.push(derive(f, { subs: null, onlySides, ori, value, filterOptions: true }));
      }
      full.push(derive(f, { subs: null, onlySides, ori, value, filterOptions: false }));
    }
    if (!essential.some(f => f.type !== 'info')) { essential = []; more = full.map(f => ({ ...f })); }
    if (!essential.length && !more.length) continue;
    const out = {
      id: blk.id,
      sectionId: blk.sectionId,
      title: blk.title,
      essential,
      more,
      full,
      shortcuts: [...blk.shortcuts],
      hasMore: more.some(f => f.type !== 'info') || (truncated && essential.length > 0),
    };
    if (essential.some(f => f.type === 'rom')) out.shortcuts.unshift('rom-normal');
    if (essential.some(f => f.type === 'mmt')) out.shortcuts.push('mmt-5');
    if (blk.suggestions) out.suggestions = blk.suggestions;
    if (blk.kind) out.kind = blk.kind;
    steps.find(st => st.id === blk.step).blocks.push(out);
  }

  return {
    steps,
    breadcrumb: breadcrumbOf(R),
    profile: P || null,
    modules,
    orientation: { zone: ori.zone, articulation: ori.articulation, profil: P ? P.id : R.inconnu ? 'inconnu' : null, cote: R.cote,
      comparer: R.comparer },
  };
}

/** Clone dérivé d'un champ (le champ d'origine n'est jamais modifié). */
function derive(field, { subs, onlySides, ori, value, filterOptions }) {
  const c = { ...field };
  const key = SUB_KEY[field.type];
  if (key && Array.isArray(field[key])) c[key] = subs ? field[key].filter(x => subs.has(x.id)) : [...field[key]];
  if (Array.isArray(field.options)) {
    const checked = new Set(Array.isArray(value) ? value : value !== undefined && value !== null ? [value] : []);
    const relevant = o => {
      if (!filterOptions || field.type !== 'checkboxes' || (!ori.zone && !ori.articulation)) return true;
      if (!o.zones && !o.articulations) return true;
      if (checked.has(o.value)) return true;
      return (o.zones || []).includes(ori.zone) || (o.articulations || []).includes(ori.articulation);
    };
    c.options = field.options.filter(relevant);
  }
  if (onlySides) c.onlySides = [...onlySides];
  else delete c.onlySides;
  return c;
}

/**
 * Nombre d'éléments saisissables affichés par défaut (essentiels visibles) : un champ = 1, un sous-élément
 * rom / mmt / tests = 1 par côté affiché ; champs masqués par showIf et infos statiques exclus.
 * -> { total, fields, parStep: { [stepId]: number } }
 */
export function countEssential(plan, bilan) {
  const data = bilan?.data || {};
  const parStep = {};
  let total = 0;
  let fields = 0;
  for (const st of plan.steps) {
    let n = 0;
    for (const blk of st.blocks) {
      for (const f of blk.essential) {
        if (f.type === 'info' || !isFieldVisible(f, data[blk.sectionId] || {})) continue;
        fields++;
        const key = SUB_KEY[f.type];
        if (key) {
          const sides = f.bilateral ? (f.onlySides ? f.onlySides.length : 2) : 1;
          n += (f[key] || []).length * sides;
        } else n += 1;
      }
    }
    parStep[st.id] = n;
    total += n;
  }
  return { total, fields, parStep };
}
