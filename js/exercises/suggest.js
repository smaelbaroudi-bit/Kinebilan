// Suggestion d'exercices par règles locales, déterministes et explicables (aucune IA en ligne).
// Contrat : docs/ARCHITECTURE.md — « V1 — Programme d'exercices ».
//
// 1. detectNeeds() lit les données saisies et produit des besoins :
//    - 'movement' : amplitude < 75 % de la norme (sévérité 1..3 selon le %), flessum, tests de mobilité ;
//    - 'muscle'   : cotation < 4/5 (sévérité selon la cotation), signes de déficit (Trendelenburg…) ;
//    - 'function' : equilibre, marche, transferts, endurance, respiration, desencombrement, continence,
//                   douleur, mastication, posture (seuils cliniques publiés repris du schéma).
// 2. suggestExercises() : score = Σ (cible correspondante × sévérité) + bonus module actif, pondéré par
//    l'adéquation du niveau ; filtrage module actif / 'general' et âge ; sélection gloutonne diversifiée
//    (≤ 3 exercices par catégorie, chaque besoin déjà couvert rapporte moins).
// 3. Niveau : profil 'fragile' (EVA ≥ 7, âge ≥ 75, bilan initial post-opératoire, score très dégradé) → niveau 1
//    privilégié, 2 pénalisé, 3 exclu, dosage des niveaux ≥ 2 allégé ; 'standard' → niveaux 1-2 ;
//    'avance' (bilan final, aucun besoin de sévérité ≥ 2, EVA < 4) → niveaux 2-3.
//    Bilan initial post-opératoire : renforcement de niveau ≥ 2 exclu.

import { EXERCISES } from './library.js';
import { getSectionsForBilan, MODULES, SCALES } from '../schema/index.js';
import { mmtToNumber } from '../schema/indicators.js';
import { fr } from '../schema/helpers.js';
import { ageFromBirthdate } from '../utils.js';

const isNum = v => typeof v === 'number' && Number.isFinite(v);
const SIDE = { g: 'G', d: 'D', v: '' };
const MAX_PER_CATEGORY = 3;
const MAX_REASONS_PER_NEED = 3;

const SECTION_MODULE = {};
for (const m of MODULES) for (const s of m.sections) SECTION_MODULE[s.id] = m.id;
const MODULE_TITLE = Object.fromEntries(MODULES.map(m => [m.id, m.title]));

// Champs rom de chaque module : { fieldId, ids:Set }. Un id de mouvement est « ambigu » s'il désigne des
// mouvements différents selon le champ (ex. coude_poignet_main : 'flexion' du coude / du poignet).
const MODULE_ROM = {};
const AMBIGUOUS = {};
for (const m of MODULES) {
  const fields = [];
  const labels = {};
  for (const s of m.sections) for (const f of s.fields) {
    if (f.type !== 'rom') continue;
    fields.push({ fieldId: f.id, ids: new Set((f.movements || []).map(mv => mv.id)) });
    for (const mv of f.movements || []) (labels[mv.id] ||= new Set()).add(mv.label);
  }
  MODULE_ROM[m.id] = fields;
  AMBIGUOUS[m.id] = new Set(Object.keys(labels).filter(id => labels[id].size > 1));
}

// Cibles d'exercice équivalentes à un besoin de mouvement (module:id -> ids acceptés en plus).
const MOVEMENT_ALIASES = { 'genou:flessum': ['extension'] };

// Testings myotomaux (signe neurologique, pas une cible d'exercice) : jamais transformés en besoin.
const MYOTOMAL_FIELDS = new Set(['cervical_musculaire.testing', 'lombaire_neuro.mmt']);

// ---------------------------------------------------------------------------
// Accès aux données
// ---------------------------------------------------------------------------

function activeSectionIds(bilan) {
  return new Set(getSectionsForBilan(bilan || {}).map(s => s.id));
}

function makeReader(bilan) {
  const data = bilan?.data || {};
  const active = activeSectionIds(bilan);
  return (sectionId, fieldId) => (active.has(sectionId) ? data[sectionId]?.[fieldId] : undefined);
}

export function resolveAge(bilan, ctx) {
  if (isNum(ctx?.ageAns)) return ctx.ageAns;
  const a = ageFromBirthdate(ctx?.patient?.dateNaissance, bilan?.date || new Date());
  return isNum(a) ? a : null;
}

function questionnaireScore(get, sectionId, fieldId, scaleId, ctx) {
  const v = get(sectionId, fieldId);
  const scale = SCALES[scaleId];
  if (!v || !scale) return null;
  try {
    const r = scale.compute(v.answers || {}, ctx);
    return r && r.complete && isNum(r.score) ? r : null;
  } catch {
    return null;
  }
}

function sides(v) {
  if (!v || typeof v !== 'object') return [];
  return ['g', 'd', 'v'].filter(k => v[k] !== undefined && v[k] !== null && v[k] !== '').map(k => [k, v[k]]);
}

const sideTxt = s => (SIDE[s] ? ` ${SIDE[s]}` : '');
const deg = v => `${fr(v, 0)}°`;

/** EVA de référence : actuelle, sinon maximale sur 24 h. */
export function referencePain(bilan) {
  const d = bilan?.data?.douleur || {};
  if (isNum(d.eva_actuelle)) return { value: d.eva_actuelle, label: 'EVA actuelle' };
  if (isNum(d.eva_max)) return { value: d.eva_max, label: 'EVA maximale (24 h)' };
  return null;
}

// ---------------------------------------------------------------------------
// Détection des besoins
// ---------------------------------------------------------------------------

class NeedSet {
  constructor() { this.map = new Map(); }
  add(module, kind, id, severity, reason, side, field) {
    const key = `${module}|${kind}|${field || ''}|${id}`;
    let n = this.map.get(key);
    if (!n) {
      n = { module, kind, id, field, severity: 0, _reasons: [], _sides: new Set() };
      this.map.set(key, n);
    }
    n.severity = Math.max(n.severity, severity);
    if (!n._reasons.some(r => r.text === reason)) n._reasons.push({ text: reason, severity });
    if (side === 'g' || side === 'd') n._sides.add(side);
    else n._sides.add('x');
  }
  list() {
    const out = [];
    for (const n of this.map.values()) {
      const reasons = n._reasons.slice().sort((a, b) => b.severity - a.severity).slice(0, MAX_REASONS_PER_NEED);
      const need = { module: n.module, kind: n.kind, id: n.id, severity: n.severity, reason: reasons.map(r => r.text).join(' ; ') };
      if (n._sides.size === 1 && (n._sides.has('g') || n._sides.has('d'))) need.side = n._sides.has('g') ? 'G' : 'D';
      if (n.field) need.field = n.field; // champ rom, uniquement si l'id de mouvement est ambigu dans le module
      out.push(need);
    }
    return out.sort((a, b) => b.severity - a.severity);
  }
}

function romNeeds(bilan, needs) {
  const data = bilan?.data || {};
  for (const section of getSectionsForBilan(bilan)) {
    const module = SECTION_MODULE[section.id];
    if (!module) continue;
    const values = data[section.id] || {};
    for (const field of section.fields) {
      if (field.type !== 'rom') continue;
      const v = values[field.id];
      if (!v || typeof v !== 'object') continue;
      const suffix = field.shortLabel ? ` (${field.shortLabel})` : '';
      for (const mv of field.movements || []) {
        const fq = AMBIGUOUS[module]?.has(mv.id) ? field.id : undefined;
        for (const [side, n] of sides(v[mv.id])) {
          if (!isNum(n)) continue;
          if (mv.better === 'lower') {
            // Flessum / déficit d'extension : en degrés, 0 = normal. Le recurvatum n'est pas un déficit de mobilité.
            if (mv.id === 'recurvatum' || n < 5) continue;
            const sev = n >= 20 ? 3 : n >= 10 ? 2 : 1;
            needs.add(module, 'movement', mv.id, sev, `${mv.label}${sideTxt(side)} : ${deg(n)}${suffix}`, side, fq);
          } else if (isNum(mv.norm) && mv.norm > 0) {
            const pct = n / mv.norm;
            if (pct >= 0.75) continue;
            const sev = pct < 0.4 ? 3 : pct < 0.6 ? 2 : 1;
            needs.add(module, 'movement', mv.id, sev, `${mv.label}${sideTxt(side)} limitée : ${deg(n)} / ${deg(mv.norm)}${suffix}`, side, fq);
          }
        }
      }
    }
  }
}

function mmtNeeds(bilan, needs) {
  const data = bilan?.data || {};
  for (const section of getSectionsForBilan(bilan)) {
    const module = SECTION_MODULE[section.id];
    if (!module) continue;
    const values = data[section.id] || {};
    for (const field of section.fields) {
      if (field.type !== 'mmt' || MYOTOMAL_FIELDS.has(`${section.id}.${field.id}`)) continue;
      const v = values[field.id];
      if (!v || typeof v !== 'object') continue;
      for (const mu of field.muscles || []) {
        for (const [side, raw] of sides(v[mu.id])) {
          const n = mmtToNumber(raw);
          if (n === null || n >= 4) continue;
          const sev = n <= 2 ? 3 : n <= 3 ? 2 : 1;
          needs.add(module, 'muscle', mu.id, sev, `${mu.label}${sideTxt(side)} : ${String(raw).trim()}/5`, side);
        }
      }
    }
  }
}

const testPos = (val, id) => sides(val?.[id]).filter(([, r]) => r === 'pos').map(([s]) => s);

function functionNeeds(bilan, ctx, needs) {
  const get = makeReader(bilan);
  const fn = (module, id, sev, reason, side) => needs.add(module, 'function', id, sev, reason, side);

  // --- Douleur (tronc commun)
  const pain = referencePain(bilan);
  if (pain && pain.value >= 4) {
    fn('general', 'douleur', pain.value >= 7 ? 3 : pain.value >= 5 ? 2 : 1, `${pain.label} ${fr(pain.value)}/10`);
  }

  // --- Bilan fonctionnel (tronc commun)
  const perim = get('fonctionnel', 'perimetre_marche');
  if (isNum(perim) && perim < 1000) fn('general', 'marche', perim < 100 ? 3 : perim < 500 ? 2 : 1, `Périmètre de marche ${fr(perim, 0)} m`);
  const esc = get('fonctionnel', 'escaliers');
  if (esc === 'marche_par_marche') fn('general', 'marche', 1, 'Escaliers marche par marche');
  if (esc === 'impossible') fn('general', 'marche', 2, 'Escaliers impossibles');
  const aides = get('fonctionnel', 'aides');
  if (Array.isArray(aides)) {
    if (aides.includes('deambulateur')) fn('general', 'marche', 2, 'Marche avec déambulateur');
    else if (aides.includes('cannes_anglaises')) fn('general', 'marche', 1, 'Marche avec cannes anglaises');
    else if (aides.includes('canne')) fn('general', 'marche', 1, 'Marche avec canne');
  }
  const auto = get('fonctionnel', 'autonomie');
  if (auto === 'partielle') fn('general', 'transferts', 1, 'Autonomie partielle (aide humaine)');
  if (auto === 'dependant') fn('general', 'transferts', 2, 'Dépendance pour les activités quotidiennes');

  // --- Gériatrie
  const nbChutes = get('geriatrie_chutes', 'nb_chutes');
  if (isNum(nbChutes) && nbChutes >= 1) {
    fn('geriatrie', 'equilibre', nbChutes >= 2 ? 3 : 2, nbChutes >= 2 ? `${fr(nbChutes, 0)} chutes en 12 mois` : '1 chute en 12 mois');
  }
  const peur = get('geriatrie_chutes', 'peur_tomber');
  if (peur === 'moderee' || peur === 'importante') fn('geriatrie', 'equilibre', peur === 'importante' ? 2 : 1, `Peur de tomber ${peur === 'importante' ? 'importante' : 'modérée'}`);
  const fes = questionnaireScore(get, 'geriatrie_chutes', 'fes', 'fes_i_court', ctx);
  if (fes && fes.score >= 14) fn('geriatrie', 'equilibre', 1, `Short FES-I ${fr(fes.score, 0)}/28 (inquiétude élevée)`);
  const tug = get('geriatrie_tests', 'tug');
  if (isNum(tug) && tug >= 13.5) fn('geriatrie', 'equilibre', tug >= 20 ? 3 : 2, `TUG ${fr(tug)} s (seuil 13,5 s)`);
  for (const s of ['g', 'd']) {
    const u = get('geriatrie_tests', `unipodal_${s}`);
    if (isNum(u) && u < 5) fn('geriatrie', 'equilibre', 2, `Appui unipodal ${SIDE[s]} ${fr(u, 0)} s (< 5 s)`);
  }
  const sts = get('geriatrie_tests', 'sts5');
  if (isNum(sts) && sts > 15) fn('geriatrie', 'transferts', sts > 20 ? 3 : 2, `5 × assis-debout ${fr(sts)} s (> 15 s)`);
  if (get('geriatrie_tests', 'sts5_impossible') === true) fn('geriatrie', 'transferts', 3, 'Assis-debout sans les bras impossible');
  const vm = get('geriatrie_tests', 'vitesse_marche');
  if (isNum(vm) && vm < 1) fn('geriatrie', 'marche', vm < 0.6 ? 3 : vm < 0.8 ? 2 : 1, `Vitesse de marche ${fr(vm, 2)} m/s`);
  if (get('geriatrie_tests', 'releve_sol') === false) fn('geriatrie', 'transferts', 2, 'Ne se relève pas seul(e) du sol');
  if (get('geriatrie_tests', 'double_tache') === true) fn('geriatrie', 'equilibre', 1, 'Arrêt de la marche en double tâche');
  const tinetti = questionnaireScore(get, 'geriatrie_tinetti', 'tinetti', 'tinetti', ctx);
  if (tinetti && tinetti.score < 24) {
    fn('geriatrie', 'equilibre', tinetti.score < 20 ? 3 : 2, `Tinetti ${fr(tinetti.score, 0)}/28 (< 24)`);
    fn('geriatrie', 'marche', tinetti.score < 20 ? 2 : 1, `Tinetti ${fr(tinetti.score, 0)}/28 (< 24)`);
  }

  // --- Neurologie
  const berg = questionnaireScore(get, 'neuro_equilibre', 'berg', 'berg', ctx);
  if (berg && berg.score < 45) fn('neuro', 'equilibre', berg.score <= 40 ? 3 : 2, `Berg ${fr(berg.score, 0)}/56 (< 45)`);
  if (testPos(get('neuro_sensibilite', 'romberg'), 'romberg').length) fn('neuro', 'equilibre', 1, 'Romberg positif');
  const fac = get('neuro_marche', 'fac');
  if (fac !== undefined && fac !== '' && Number(fac) < 5) {
    const f = Number(fac);
    fn('neuro', 'marche', f <= 1 ? 3 : f <= 3 ? 2 : 1, `FAC ${f}/5`);
  }
  const v10 = get('neuro_marche', 'vitesse_10m');
  if (isNum(v10) && v10 < 0.8) fn('neuro', 'marche', v10 < 0.4 ? 3 : 2, `Vitesse de marche ${fr(v10, 2)} m/s (10 m)`);

  // --- Respiratoire
  const mmrc = get('respiratoire_dyspnee', 'mmrc');
  if (mmrc !== undefined && mmrc !== '' && Number(mmrc) >= 2) {
    const m = Number(mmrc);
    fn('respiratoire', 'endurance', m >= 3 ? 3 : 2, `Dyspnée mMRC ${m}`);
    fn('respiratoire', 'respiration', m >= 3 ? 2 : 1, `Dyspnée mMRC ${m}`);
  }
  const dist = get('respiratoire_6mwt', 'distance');
  if (isNum(dist) && dist < 350) fn('respiratoire', 'endurance', dist < 200 ? 3 : 2, `Test de marche de 6 min : ${fr(dist, 0)} m (< 350 m)`);
  const spoMin = get('respiratoire_6mwt', 'spo2_min');
  if (isNum(spoMin) && spoMin < 90) fn('respiratoire', 'endurance', 1, `Désaturation à l'effort (SpO2 min ${fr(spoMin, 0)} %)`);
  const borgFin = get('respiratoire_6mwt', 'borg_fin');
  if (isNum(borgFin) && borgFin >= 7) fn('respiratoire', 'endurance', 1, `Dyspnée de fin de test Borg ${fr(borgFin)}/10`);
  const frq = get('respiratoire_constantes', 'fr');
  if (isNum(frq) && frq > 20) fn('respiratoire', 'respiration', frq > 25 ? 2 : 1, `Fréquence respiratoire ${fr(frq, 0)}/min`);
  const spo = get('respiratoire_constantes', 'spo2_repos');
  if (isNum(spo) && spo < 95) fn('respiratoire', 'respiration', spo < 90 ? 2 : 1, `SpO2 au repos ${fr(spo, 0)} %`);
  const borgRepos = get('respiratoire_dyspnee', 'borg_repos');
  if (isNum(borgRepos) && borgRepos >= 3) fn('respiratoire', 'respiration', 1, `Dyspnée de repos Borg ${fr(borgRepos)}/10`);
  const dep = get('respiratoire_dyspnee', 'dep');
  const depTh = get('respiratoire_dyspnee', 'dep_theorique');
  if (isNum(dep) && isNum(depTh) && depTh > 0 && dep / depTh < 0.8) {
    fn('respiratoire', 'respiration', dep / depTh < 0.5 ? 2 : 1, `DEP ${fr(dep, 0)} L/min (${Math.round((dep / depTh) * 100)} % de la référence)`);
  }
  const enc = get('respiratoire_dyspnee', 'encombrement');
  const ENC = { leger: [1, 'léger'], modere: [2, 'modéré'], important: [3, 'important'] };
  if (ENC[enc]) fn('respiratoire', 'desencombrement', ENC[enc][0], `Encombrement bronchique ${ENC[enc][1]}`);
  const ausc = get('respiratoire_dyspnee', 'auscultation');
  if (Array.isArray(ausc) && ausc.includes('ronchi')) fn('respiratoire', 'desencombrement', 2, 'Ronchi à l\'auscultation');
  const toux = get('respiratoire_dyspnee', 'toux');
  if (toux === 'peu_efficace') fn('respiratoire', 'desencombrement', 2, 'Toux peu efficace');
  if (toux === 'inefficace') fn('respiratoire', 'desencombrement', 3, 'Toux inefficace');
  const expect = get('respiratoire_dyspnee', 'expectorations');
  if (typeof expect === 'string' && expect.trim()) fn('respiratoire', 'desencombrement', 1, `Expectorations : ${expect.trim()}`);

  // --- Pelvi-périnéologie
  const iciq = questionnaireScore(get, 'perineo_questionnaire', 'iciq', 'iciq_ui_sf', ctx);
  if (iciq && iciq.score > 0) fn('perineologie', 'continence', iciq.score > 12 ? 3 : iciq.score > 5 ? 2 : 1, `ICIQ-UI SF ${fr(iciq.score, 0)}/21`);
  const urin = get('perineo_symptomes', 'urinaires');
  if (Array.isArray(urin)) {
    if (urin.includes('fuites_effort')) fn('perineologie', 'continence', 1, 'Fuites urinaires à l\'effort');
    if (urin.includes('fuites_urgence')) fn('perineologie', 'continence', 1, 'Fuites par urgenturie');
  }
  const ano = get('perineo_symptomes', 'anorectaux');
  if (Array.isArray(ano) && ano.some(a => ['gaz', 'selles_liquides', 'selles_solides'].includes(a))) {
    fn('perineologie', 'continence', 2, 'Incontinence anale');
  }
  const fuites = get('perineo_symptomes', 'fuites_jour');
  if (isNum(fuites) && fuites > 0) fn('perineologie', 'continence', fuites >= 3 ? 2 : 1, `${fr(fuites, 0)} épisode(s) de fuites par jour`);
  const force = get('perineo_testing', 'force');
  const oxford = [['', force], ['G', get('perineo_testing', 'force_g')], ['D', get('perineo_testing', 'force_d')]];
  for (const [s, raw] of oxford) {
    if (raw === undefined || raw === null || raw === '') continue;
    const n = Number(raw);
    if (!Number.isFinite(n) || n >= 4) continue;
    fn('perineologie', 'continence', n <= 1 ? 3 : n <= 2 ? 2 : 1, `Testing périnéal${s ? ` ${s}` : ''} ${n}/5 (Oxford)`);
  }
  const endu = get('perineo_testing', 'endurance');
  if (isNum(endu) && endu < 10) fn('perineologie', 'continence', endu < 5 ? 2 : 1, `Endurance périnéale ${fr(endu, 0)} s`);
  if (get('perineo_testing', 'inversion') === true) fn('perineologie', 'continence', 2, 'Inversion de commande périnéale');
  if (get('perineo_testing', 'verrouillage') === false) fn('perineologie', 'continence', 1, 'Absence de verrouillage périnéal à la toux');

  // --- ATM
  const ouv = get('atm_mobilite', 'ouverture');
  if (isNum(ouv) && ouv < 40) fn('atm', 'mastication', ouv < 30 ? 3 : 2, `Ouverture buccale ${fr(ouv, 0)} mm (< 40 mm)`);
  const prop = get('atm_mobilite', 'propulsion');
  if (isNum(prop) && prop < 7) fn('atm', 'mastication', 1, `Propulsion ${fr(prop, 0)} mm`);
  for (const s of ['g', 'd']) {
    const di = get('atm_mobilite', `diduction_${s}`);
    if (isNum(di) && di < 7) fn('atm', 'mastication', 1, `Diduction ${SIDE[s]} ${fr(di, 0)} mm`);
  }

  // --- Rachis : posture / contrôle moteur / incapacité
  const odi = questionnaireScore(get, 'lombaire_questionnaire', 'odi', 'odi', ctx);
  if (odi && odi.score > 20) fn('rachis_lombaire', 'posture', odi.score > 60 ? 3 : odi.score > 40 ? 2 : 1, `Oswestry ${fr(odi.score)} % (${odi.interpretation.split(' (')[0].toLowerCase()})`);
  const sor = get('lombaire_tests', 'sorensen');
  if (isNum(sor) && sor < 176) fn('rachis_lombaire', 'posture', sor < 60 ? 2 : 1, `Biering-Sørensen ${fr(sor, 0)} s (< 176 s)`);
  const ndi = questionnaireScore(get, 'cervical_questionnaire', 'ndi', 'ndi', ctx);
  if (ndi && ndi.score > 8) fn('rachis_cervical', 'posture', ndi.score > 48 ? 3 : ndi.score > 28 ? 2 : 1, `NDI ${fr(ndi.score)} % (${ndi.interpretation.split(' (')[0].toLowerCase()})`);
  const ccf = get('cervical_musculaire', 'flechisseurs_profonds');
  if (isNum(ccf) && ccf < 20) fn('rachis_cervical', 'posture', 1, `Endurance des fléchisseurs cervicaux profonds ${fr(ccf, 0)} s`);

  // --- Membres inférieurs : fonction
  for (const [sec, scaleId, module] of [['hanche_questionnaire', 'lequesne_hanche', 'hanche'], ['genou_questionnaire', 'lequesne_genou', 'genou']]) {
    const l = questionnaireScore(get, sec, 'lequesne', scaleId, ctx);
    if (l && l.score >= 5) fn(module, 'marche', l.score >= 11 ? 3 : l.score >= 8 ? 2 : 1, `Lequesne ${fr(l.score)}/24 (${l.interpretation.toLowerCase()})`);
  }
  const cait = questionnaireScore(get, 'cheville_questionnaire', 'cait', 'cait', ctx);
  if (cait && cait.score <= 25) fn('cheville_pied', 'equilibre', 2, `CAIT ${fr(cait.score, 0)}/30 (instabilité chronique)`);
}

/** Mesures et tests non « rom »/« mmt » qui traduisent un déficit de mobilité ou de force. */
function otherMobilityStrengthNeeds(bilan, needs) {
  const get = makeReader(bilan);

  // Rachis lombaire (pas de champ rom : mesures cliniques).
  const dds = get('lombaire_mobilite', 'dds');
  if (isNum(dds) && dds > 10) needs.add('rachis_lombaire', 'movement', 'flexion', dds > 25 ? 2 : 1, `Distance doigts-sol ${fr(dds, 0)} cm`);
  const sch = get('lombaire_mobilite', 'schober');
  if (isNum(sch) && sch < 5) needs.add('rachis_lombaire', 'movement', 'flexion', sch < 3 ? 2 : 1, `Schober ${fr(sch)} cm (< 5 cm)`);
  const ext = get('lombaire_mobilite', 'extension');
  if (ext === 'limitee' || ext === 'limitee_douloureuse') needs.add('rachis_lombaire', 'movement', 'extension', 1, ext === 'limitee' ? 'Extension lombaire limitée' : 'Extension lombaire limitée et douloureuse');

  // Épaule : rotation interne main-dos basse.
  const LOW_RI = { cuisse: 'face latérale de la cuisse', fesse: 'fesse', sacrum: 'sacrum', l5: 'L5' };
  for (const s of ['g', 'd']) {
    const lvl = get('epaule_amplitudes', `ri_main_dos_${s}`);
    if (LOW_RI[lvl]) needs.add('epaule', 'movement', 'ri2', lvl === 'cuisse' || lvl === 'fesse' ? 2 : 1, `Rotation interne main-dos ${SIDE[s]} : ${LOW_RI[lvl]}`, s);
  }

  // Hanche : Thomas positif (rétraction des fléchisseurs) ; Trendelenburg / Duchenne (moyen fessier).
  for (const s of testPos(get('hanche_amplitudes', 'flessum'), 'thomas')) {
    needs.add('hanche', 'movement', 'extension', 1, `Test de Thomas positif${sideTxt(s)}`, s);
  }
  const ht = get('hanche_tests', 'tests');
  for (const s of testPos(ht, 'trendelenburg')) needs.add('hanche', 'muscle', 'moyen_fessier', 2, `Trendelenburg positif${sideTxt(s)}`, s);
  for (const s of testPos(ht, 'duchenne')) needs.add('hanche', 'muscle', 'moyen_fessier', 2, `Boiterie de Duchenne${sideTxt(s)}`, s);

  // Genou : déficit d'extension active.
  if (get('genou_musculaire', 'quad_lag') === true) {
    let added = false;
    for (const s of ['g', 'd']) {
      const lag = get('genou_musculaire', `extension_lag_${s}`);
      if (isNum(lag) && lag > 0) {
        needs.add('genou', 'muscle', 'quadriceps', lag >= 10 ? 3 : 2, `Déficit d'extension active ${SIDE[s]} : ${deg(lag)}`, s);
        added = true;
      }
    }
    if (!added) needs.add('genou', 'muscle', 'quadriceps', 2, 'Déficit d\'extension active du genou');
  }

  // Cheville : flexion dorsale en charge, endurance du triceps sural.
  for (const s of ['g', 'd']) {
    const lunge = get('cheville_amplitudes', `lunge_${s}`);
    if (isNum(lunge) && lunge < 9) needs.add('cheville_pied', 'movement', 'flexion_dorsale', 1, `Lunge test ${SIDE[s]} ${fr(lunge)} cm (< 9 cm)`, s);
    const hr = get('cheville_musculaire', `heel_rise_${s}`);
    if (isNum(hr) && hr < 20) needs.add('cheville_pied', 'muscle', 'triceps_sural', hr < 10 ? 2 : 1, `Heel rise ${SIDE[s]} : ${fr(hr, 0)} rép. (repère ≈ 25)`, s);
  }
}

/**
 * Besoins de rééducation déduits des données saisies.
 * -> [{ module, kind: 'movement'|'muscle'|'function', id, severity: 1..3, reason, side? }]
 * `module` = id du module source, ou 'general' pour le tronc commun. `side` ('G'|'D') si le besoin est unilatéral.
 * `field` = id du champ rom si l'id de mouvement est ambigu dans le module (coude / poignet).
 * Les testings myotomaux (rachis cervical et lombaire) ne produisent pas de besoin (signe neurologique).
 */
export function detectNeeds(bilan, ctx = {}) {
  if (!bilan || typeof bilan !== 'object') return [];
  const fullCtx = { ...ctx, bilan, ageAns: resolveAge(bilan, ctx) };
  const needs = new NeedSet();
  romNeeds(bilan, needs);
  mmtNeeds(bilan, needs);
  otherMobilityStrengthNeeds(bilan, needs);
  functionNeeds(bilan, fullCtx, needs);
  return needs.list();
}

// ---------------------------------------------------------------------------
// Profil de niveau
// ---------------------------------------------------------------------------

/**
 * Profil : 'fragile' (niveau 1 privilégié, 3 exclu), 'standard' (1-2), 'avance' (2-3).
 * -> { profile, reasons: string[] }
 */
export function levelProfile(bilan, ctx = {}, needs = null) {
  const get = makeReader(bilan);
  const fullCtx = { ...ctx, bilan, ageAns: resolveAge(bilan, ctx) };
  const reasons = [];
  const pain = referencePain(bilan);
  if (pain && pain.value >= 7) reasons.push(`${pain.label} ${fr(pain.value)}/10`);
  if (isNum(fullCtx.ageAns) && fullCtx.ageAns >= 75) reasons.push(`âge ${fullCtx.ageAns} ans`);
  if (bilan?.type === 'initial' && bilan?.data?.anamnese?.mode_debut === 'postop') reasons.push('bilan initial post-opératoire');

  const q = (sec, field, scale) => questionnaireScore(get, sec, field, scale, fullCtx);
  const sc = [
    [q('lombaire_questionnaire', 'odi', 'odi'), s => s > 60, s => `Oswestry ${fr(s)} %`],
    [q('cervical_questionnaire', 'ndi', 'ndi'), s => s > 48, s => `NDI ${fr(s)} %`],
    [q('epaule_scores', 'quickdash', 'quickdash'), s => s > 60, s => `QuickDASH ${fr(s)} %`],
    [q('cpm_questionnaire', 'quickdash', 'quickdash'), s => s > 60, s => `QuickDASH ${fr(s)} %`],
    [q('epaule_scores', 'constant', 'constant'), s => s < 30, s => `Constant ${fr(s, 0)}/100`],
    [q('hanche_questionnaire', 'lequesne', 'lequesne_hanche'), s => s >= 14, s => `Lequesne ${fr(s)}/24`],
    [q('genou_questionnaire', 'lequesne', 'lequesne_genou'), s => s >= 14, s => `Lequesne ${fr(s)}/24`],
    [q('genou_questionnaire', 'lysholm', 'lysholm'), s => s < 50, s => `Lysholm ${fr(s, 0)}/100`],
    [q('geriatrie_tinetti', 'tinetti', 'tinetti'), s => s < 20, s => `Tinetti ${fr(s, 0)}/28`],
    [q('neuro_equilibre', 'berg', 'berg'), s => s <= 40, s => `Berg ${fr(s, 0)}/56`],
  ];
  for (const [r, bad, txt] of sc) if (r && bad(r.score)) reasons.push(txt(r.score));
  const tug = get('geriatrie_tests', 'tug');
  if (isNum(tug) && tug >= 20) reasons.push(`TUG ${fr(tug)} s`);
  if (get('geriatrie_tests', 'sts5_impossible') === true) reasons.push('assis-debout sans les bras impossible');
  const fac = get('neuro_marche', 'fac');
  if (fac !== undefined && fac !== '' && Number(fac) <= 2) reasons.push(`FAC ${fac}/5`);
  const mmrc = get('respiratoire_dyspnee', 'mmrc');
  if (mmrc !== undefined && mmrc !== '' && Number(mmrc) >= 3) reasons.push(`dyspnée mMRC ${mmrc}`);
  const dist = get('respiratoire_6mwt', 'distance');
  if (isNum(dist) && dist < 200) reasons.push(`6MWT ${fr(dist, 0)} m`);
  const spo = get('respiratoire_constantes', 'spo2_repos');
  if (isNum(spo) && spo < 90) reasons.push(`SpO2 au repos ${fr(spo, 0)} %`);

  if (reasons.length) return { profile: 'fragile', reasons };
  const list = needs || detectNeeds(bilan, ctx);
  const maxSev = list.reduce((m, n) => Math.max(m, n.severity), 0);
  if (bilan?.type === 'final' && maxSev <= 1 && !(pain && pain.value >= 4)) {
    return { profile: 'avance', reasons: ['bilan final avec bons résultats'] };
  }
  return { profile: 'standard', reasons: [] };
}

const LEVEL_WEIGHT = {
  fragile: { 1: 1, 2: 0.5, 3: 0 },
  standard: { 1: 1, 2: 1, 3: 0.4 },
  avance: { 1: 0.5, 2: 1, 3: 1 },
};

// ---------------------------------------------------------------------------
// Dosage
// ---------------------------------------------------------------------------

function adaptDosage(ex, profile, sideHint) {
  const d = { ...(ex.dosage || {}) };
  let reduced = false;
  if (profile === 'fragile' && (ex.level || 1) >= 2) {
    if (isNum(d.sets) && d.sets > 1) { d.sets -= 1; reduced = true; }
    if (isNum(d.reps) && d.reps > 5) { d.reps = Math.max(5, Math.round(d.reps * 0.7)); reduced = true; }
    if (isNum(d.durationMin) && d.durationMin > 2) { d.durationMin = Math.max(2, Math.round(d.durationMin * 0.7)); reduced = true; }
    if (isNum(d.holdSec) && d.holdSec > 5) { d.holdSec = Math.max(5, Math.round(d.holdSec * 0.7)); reduced = true; }
  }
  // Côté : uniquement si l'exercice déclare un côté (champ présent) et que tous les déficits ciblés sont du même côté.
  if (sideHint && Object.prototype.hasOwnProperty.call(d, 'side') && d.side !== 'bilateral') d.side = sideHint;
  return { dosage: d, reduced };
}

// ---------------------------------------------------------------------------
// Suggestion
// ---------------------------------------------------------------------------

/** Champs rom du module compatibles avec les mouvements ciblés par l'exercice (tous, sinon au moins un). */
function exerciseRomFields(ex, module) {
  const mv = ex.targets?.movements || [];
  const fields = MODULE_ROM[module] || [];
  const all = fields.filter(f => mv.every(id => f.ids.has(id)));
  return (all.length ? all : fields.filter(f => mv.some(id => f.ids.has(id)))).map(f => f.fieldId);
}

function matchWeight(ex, need) {
  const t = ex.targets || {};
  const mods = ex.modules || [];
  if (need.kind === 'movement') {
    if (!mods.includes(need.module)) return 0;
    const ids = [need.id, ...(MOVEMENT_ALIASES[`${need.module}:${need.id}`] || [])];
    if (!ids.some(id => (t.movements || []).includes(id))) return 0;
    if (!need.field) return 1;
    // L'exercice doit viser sans ambiguïté le même champ (ex. cible 'flexion' + 'deficit_ext' = coude) ;
    // une cible ambiguë seule (« flexion » sans autre indice) n'est pas retenue, par prudence.
    const f = exerciseRomFields(ex, need.module);
    return f.length === 1 && f[0] === need.field ? 1 : 0;
  }
  if (need.kind === 'muscle') return (t.muscles || []).includes(need.id) && mods.includes(need.module) ? 1 : 0;
  if (!(t.functions || []).includes(need.id)) return 0;
  if (need.module === 'general' || mods.includes(need.module) || mods.includes('general')) return 1;
  return 0.5; // fonction travaillée, mais exercice d'une autre région
}

/**
 * -> [{ exerciseId, score, reasons: string[], dosage, warnings?: string[] }] trié par ordre de sélection.
 * warnings = contre-indications de l'exercice (texte libre de la bibliothèque), à montrer au praticien.
 */
export function suggestExercises(bilan, ctx = {}, { max = 6 } = {}) {
  if (!bilan || typeof bilan !== 'object' || !Array.isArray(EXERCISES) || max <= 0) return [];
  const age = resolveAge(bilan, ctx);
  const active = new Set(bilan.modules || []);
  const needs = detectNeeds(bilan, ctx);
  const { profile, reasons: profileReasons } = levelProfile(bilan, ctx, needs);
  const levelW = LEVEL_WEIGHT[profile];
  // Bilan initial post-opératoire : pas de renforcement au-delà du niveau 1 (délais de cicatrisation).
  const earlyPostop = bilan.type === 'initial' && bilan.data?.anamnese?.mode_debut === 'postop';

  const candidates = [];
  for (const ex of EXERCISES) {
    if (!ex || !ex.id) continue;
    const mods = ex.modules || [];
    const inActive = mods.some(m => active.has(m));
    if (!inActive && !mods.includes('general')) continue;
    if (isNum(age) && ((isNum(ex.ageMin) && age < ex.ageMin) || (isNum(ex.ageMax) && age > ex.ageMax))) continue;
    const lw = levelW[ex.level] ?? levelW[1];
    if (lw <= 0) continue;
    if (earlyPostop && ex.category === 'renforcement' && (ex.level || 1) >= 2) continue;
    const matches = [];
    for (const n of needs) {
      const w = matchWeight(ex, n);
      if (w > 0) matches.push({ need: n, w });
    }
    candidates.push({ ex, matches, bonus: inActive ? 1 : 0, lw });
  }

  const coverage = new Map(); // need -> nombre d'exercices retenus qui le couvrent
  const perCategory = new Map();
  const picked = [];
  const effective = c => {
    let s = 0;
    for (const { need, w } of c.matches) s += (need.severity * w) / (1 + 2 * (coverage.get(need) || 0));
    return (s + c.bonus) * c.lw;
  };
  const rawScore = c => (c.matches.reduce((s, { need, w }) => s + need.severity * w, 0) + c.bonus) * c.lw;

  // 1) Exercices répondant à au moins un besoin, sélection gloutonne diversifiée.
  let pool = candidates.filter(c => c.matches.length);
  while (picked.length < max && pool.length) {
    let best = null;
    let bestScore = -1;
    for (const c of pool) {
      if ((perCategory.get(c.ex.category) || 0) >= MAX_PER_CATEGORY) continue;
      const s = effective(c);
      if (s > bestScore) { best = c; bestScore = s; }
    }
    if (!best) break;
    picked.push(best);
    pool = pool.filter(c => c !== best);
    perCategory.set(best.ex.category, (perCategory.get(best.ex.category) || 0) + 1);
    for (const { need } of best.matches) coverage.set(need, (coverage.get(need) || 0) + 1);
  }

  // 2) Complément éventuel par des exercices du module actif (sans déficit spécifique), jusqu'à la moitié du maximum.
  const fillTo = Math.min(max, Math.ceil(max / 2));
  if (picked.length < fillTo) {
    const extra = candidates
      .filter(c => !c.matches.length && c.bonus && !picked.includes(c))
      .sort((a, b) => b.lw - a.lw || (a.ex.level || 1) - (b.ex.level || 1));
    for (const c of extra) {
      if (picked.length >= fillTo) break;
      if ((perCategory.get(c.ex.category) || 0) >= MAX_PER_CATEGORY) continue;
      picked.push(c);
      perCategory.set(c.ex.category, (perCategory.get(c.ex.category) || 0) + 1);
    }
  }

  return picked.map(c => {
    const sorted = c.matches.slice().sort((a, b) => b.need.severity * b.w - a.need.severity * a.w);
    const reasons = [...new Set(sorted.map(m => m.need.reason))].slice(0, 3);
    if (!c.matches.length) {
      const mod = (c.ex.modules || []).find(m => active.has(m));
      reasons.push(`Exercice de base du module ${MODULE_TITLE[mod] || mod} (aucun déficit ciblé relevé)`);
    }
    // Côté : seulement si tous les besoins articulaires/musculaires appariés sont du même côté.
    const lateral = c.matches.filter(m => m.need.kind !== 'function');
    const sidesSet = new Set(lateral.map(m => m.need.side || 'x'));
    const sideHint = lateral.length && sidesSet.size === 1 && !sidesSet.has('x') ? [...sidesSet][0] : '';
    const { dosage, reduced } = adaptDosage(c.ex, profile, sideHint);
    if (reduced) reasons.push(`Dosage allégé (${profileReasons.join(', ')})`);
    const out = { exerciseId: c.ex.id, score: Math.round(rawScore(c) * 10) / 10, reasons, dosage };
    const ci = Array.isArray(c.ex.contraindications) ? c.ex.contraindications.filter(x => typeof x === 'string' && x.trim())
      : typeof c.ex.contraindications === 'string' && c.ex.contraindications.trim() ? [c.ex.contraindications.trim()] : [];
    if (ci.length) out.warnings = ci; // contre-indications pour le praticien (non imprimées)
    return out;
  });
}
