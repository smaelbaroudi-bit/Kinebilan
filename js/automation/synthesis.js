// Brouillons de diagnostic kinésithérapique (CIF) et de synthèse, construits UNIQUEMENT à partir des
// données saisies (aucune déduction non tracée, aucune IA en ligne). Le praticien relit et modifie.
// Contrat : docs/ARCHITECTURE.md (V1) — draftDiagnostic(bilan, ctx), draftSynthesisText(bilan, ctx).
//
// Répartition :
// - deficiences : douleur, amplitudes < 90 % de la norme (ou flessum ≥ 5°), force < 5/5, mesures hors seuils
//   du schéma, observation (œdème, cicatrice, trophicité), tonus, sensibilité, paramètres respiratoires, testing périnéal ;
// - limitations : limitations saisies, marche, escaliers, aides, tests fonctionnels chronométrés, scores de questionnaires ;
// - restrictions : restrictions saisies, arrêt de travail, restriction d'activités par peur de tomber ;
// - hypotheses : uniquement les tests spécifiques positifs, en formulation prudente (« À corréler »).

import { getSectionsForBilan, MODULES, SCALES } from '../schema/index.js';
import { mmtToNumber, extractIndicators } from '../schema/indicators.js';
import { fr } from '../schema/helpers.js';
import { ageFromBirthdate, formatDateFR, BILAN_TYPES } from '../utils.js';
import { detectRedFlags } from './alerts.js';

const isNum = v => typeof v === 'number' && Number.isFinite(v);
const SIDE = { g: 'G', d: 'D', v: '' };
const ROM_DEFICIT = 0.9; // amplitude rapportée si < 90 % de la norme

const SECTION_MODULE = {};
for (const m of MODULES) for (const s of m.sections) SECTION_MODULE[s.id] = m;

/** Minuscule initiale, sauf sigles (SpO2, TUG, QuickDASH, RE1…). */
const lcFirst = s => {
  const t = String(s || '');
  const first = t.split(/[\s,;:()/]/)[0];
  return /[A-Z0-9]/.test(first.slice(1)) ? t : t.charAt(0).toLowerCase() + t.slice(1);
};
const shortOpt = s => String(s || '').split(' (')[0].split(' — ').pop();
/** « Douleur à la palpation (positif = douleur) » -> « Douleur à la palpation » */
const cleanLabel = s => String(s || '').replace(/\s*\((positif|positive)[^)]*\)\s*$/i, '').trim();
const filled = v => typeof v === 'string' && v.trim() !== '';
const sentence = s => {
  const t = String(s || '').trim();
  return !t ? '' : /[.!?…]$/.test(t) ? t : `${t}.`;
};

function sides(v) {
  if (!v || typeof v !== 'object') return [];
  return ['g', 'd', 'v'].filter(k => v[k] !== undefined && v[k] !== null && v[k] !== '').map(k => [k, v[k]]);
}
const withSide = (label, s) => (SIDE[s] ? `${label} ${SIDE[s]}` : label);

function resolveCtx(bilan, ctx) {
  const c = { ...(ctx || {}), bilan };
  if (!isNum(c.ageAns)) {
    const a = ageFromBirthdate(c.patient?.dateNaissance, bilan?.date || new Date());
    c.ageAns = isNum(a) ? a : null;
  }
  return c;
}

/** Lecture restreinte aux sections actives + utilitaires de schéma. */
function makeAccess(bilan, ctx) {
  const data = bilan?.data || {};
  const sections = getSectionsForBilan(bilan);
  const byId = Object.fromEntries(sections.map(s => [s.id, s]));
  const get = (sid, fid) => (byId[sid] ? data[sid]?.[fid] : undefined);
  const field = (sid, fid) => byId[sid]?.fields.find(f => f.id === fid) || null;
  const optLabel = (sid, fid, value) => field(sid, fid)?.options?.find(o => o.value === value)?.label || String(value);
  const interp = (sid, fid, v) => {
    const f = field(sid, fid);
    if (!f || typeof f.interpret !== 'function') return '';
    try { return f.interpret(v, ctx) || ''; } catch { return ''; }
  };
  return { data, sections, byId, get, field, optLabel, interp };
}

const num = (v, unit, digits = 1) => `${fr(v, digits)}${unit ? (unit === '°' || unit.startsWith('/') ? unit : ` ${unit}`) : ''}`;

function scoreText(scale, r) {
  const val = r.unit === '%' ? `${fr(r.score)} %` : `${fr(r.score)}/${r.max}`;
  return `${scale.shortTitle} : ${val} — ${r.interpretation}`;
}

// ---------------------------------------------------------------------------
// Diagnostic
// ---------------------------------------------------------------------------

function genericPass(A, ctx, out) {
  for (const section of A.sections) {
    const mod = SECTION_MODULE[section.id];
    const prefix = mod ? `${mod.title} — ` : '';
    const values = A.data[section.id] || {};
    for (const f of section.fields) {
      const v = values[f.id];
      if (v === undefined || v === null || v === '') continue;

      if (f.type === 'rom' && typeof v === 'object') {
        const items = [];
        for (const mv of f.movements || []) {
          for (const [s, n] of sides(v[mv.id])) {
            if (!isNum(n)) continue;
            if (mv.better === 'lower') {
              if (n >= 5) items.push(`${withSide(lcFirst(mv.label), s)} ${fr(n, 0)}°`);
            } else if (isNum(mv.norm) && mv.norm > 0 && n < mv.norm * ROM_DEFICIT) {
              items.push(`${withSide(lcFirst(mv.label), s)} ${fr(n, 0)}° (norme ${mv.norm}°)`);
            }
          }
        }
        if (items.length) out.deficiences.push(`${prefix}${lcFirst(f.label)} : ${items.join(', ')}`);
      } else if (f.type === 'mmt' && typeof v === 'object') {
        const items = [];
        for (const mu of f.muscles || []) {
          for (const [s, raw] of sides(v[mu.id])) {
            const n = mmtToNumber(raw);
            if (n !== null && n < 5) items.push(`${withSide(lcFirst(mu.label), s)} ${String(raw).trim()}/5`);
          }
        }
        if (items.length) out.deficiences.push(`${prefix}${lcFirst(f.label)} : ${items.join(', ')}`);
      } else if (f.type === 'tests' && typeof v === 'object') {
        const items = [];
        for (const t of f.tests || []) {
          const pos = sides(v[t.id]).filter(([, r]) => r === 'pos');
          if (!pos.length) continue;
          const sideList = pos.map(([s]) => SIDE[s]).filter(Boolean);
          items.push(sideList.length ? `${t.label} ${sideList.join('/')}` : t.label);
        }
        if (items.length) {
          let line = `À corréler (${mod ? `${mod.title}, ` : ''}${lcFirst(cleanLabel(f.label))}) : ${items.join(', ')} ${items.length > 1 ? 'positifs' : 'positif'}`;
          if (section.id === 'lombaire_tests' && f.id === 'tests_sij') {
            const n = (f.tests || []).filter(t => sides(v[t.id]).some(([, r]) => r === 'pos')).length;
            if (n >= 3) line += ` (${n}/5 : cluster de Laslett positif)`;
          }
          out.hypotheses.push(line);
        }
      } else if (f.type === 'questionnaire') {
        const scale = SCALES[f.scale];
        if (!scale) continue;
        let r = null;
        try { r = scale.compute(v.answers || {}, ctx); } catch { r = null; }
        if (r && r.complete && isNum(r.score)) out.limitations.push(scoreText(scale, r));
      }
    }
  }
}

function specificPass(A, out) {
  const { get, optLabel, interp } = A;
  const D = out.deficiences;
  const L = out.limitations;
  const R = out.restrictions;
  const withInterp = (base, sid, fid, v) => {
    const i = interp(sid, fid, v);
    return i ? `${base} — ${lcFirst(i)}` : base;
  };
  const pair = (sid, id) => [get(sid, `${id}_g`), get(sid, `${id}_d`)];
  const pairTxt = (g, d, unit) => [isNum(g) ? `G ${num(g, unit)}` : '', isNum(d) ? `D ${num(d, unit)}` : ''].filter(Boolean).join(' / ');
  const asym = (g, d, min) => isNum(g) && isNum(d) && Math.abs(g - d) >= min;

  // --- Douleur
  const dl = A.data.douleur || {};
  const evaParts = [];
  if (isNum(dl.eva_actuelle)) evaParts.push(`EVA ${fr(dl.eva_actuelle)}/10`);
  const mm = [isNum(dl.eva_min) ? `min. ${fr(dl.eva_min)}/10` : '', isNum(dl.eva_max) ? `max. ${fr(dl.eva_max)}/10` : ''].filter(Boolean);
  if (mm.length) evaParts.push(`${evaParts.length ? '' : 'EVA '}${mm.join(', ')} sur 24 h`.trim());
  const anyPain = [dl.eva_actuelle, dl.eva_min, dl.eva_max].some(x => isNum(x) && x > 0);
  const types = Array.isArray(dl.type) ? dl.type.map(t => lcFirst(shortOpt(optLabel('douleur', 'type', t)))) : [];
  const hor = Array.isArray(dl.horaire) ? dl.horaire.map(t => lcFirst(optLabel('douleur', 'horaire', t))) : [];
  if (anyPain || types.length) {
    const bits = [];
    if (evaParts.length) bits.push(evaParts.join(' ; '));
    if (types.length) bits.push(`douleur ${types.join(', ')}`);
    if (hor.length) bits.push(`horaire : ${hor.join(', ')}`);
    if (filled(dl.irradiations)) bits.push(`irradiations : ${dl.irradiations.trim()}`);
    D.push(`Douleur : ${bits.join(' ; ')}`);
  }

  // --- Observation
  if (get('observation', 'oedeme') === true) {
    const bits = [filled(get('observation', 'oedeme_desc')) ? get('observation', 'oedeme_desc').trim() : ''];
    for (const p of ['perim1', 'perim2']) {
      const [g, d] = pair('observation', p);
      const t = pairTxt(g, d, 'cm');
      if (t) bits.push(`périmètre${filled(get('observation', `${p}_site`)) ? ` (${get('observation', `${p}_site`).trim()})` : ''} ${t}`);
    }
    D.push(`Œdème${bits.filter(Boolean).length ? ` : ${bits.filter(Boolean).join(' ; ')}` : ''}`);
  }
  if (get('observation', 'cicatrice') === true) {
    const c = get('observation', 'cicatrice_desc');
    D.push(filled(c) ? `Cicatrice : ${c.trim()}` : 'Cicatrice présente');
  }
  if (filled(get('observation', 'trophicite'))) D.push(`Trophicité : ${get('observation', 'trophicite').trim()}`);
  const peau = get('observation', 'peau');
  if (Array.isArray(peau) && peau.some(p => p !== 'normal')) {
    D.push(`État cutané : ${peau.filter(p => p !== 'normal').map(p => lcFirst(optLabel('observation', 'peau', p))).join(', ')}`);
  }

  // --- Rachis lombaire
  const dds = get('lombaire_mobilite', 'dds');
  if (isNum(dds) && dds > 10) D.push(withInterp(`Rachis lombaire — distance doigts-sol ${num(dds, 'cm', 0)}`, 'lombaire_mobilite', 'dds', dds));
  const sch = get('lombaire_mobilite', 'schober');
  if (isNum(sch) && sch < 5) D.push(withInterp(`Rachis lombaire — indice de Schober ${num(sch, 'cm')}`, 'lombaire_mobilite', 'schober', sch));
  const ext = get('lombaire_mobilite', 'extension');
  if (ext && ext !== 'complete') D.push(`Rachis lombaire — extension ${lcFirst(optLabel('lombaire_mobilite', 'extension', ext))}`);
  const [incG, incD] = pair('lombaire_mobilite', 'inclinaison');
  if (asym(incG, incD, 5)) D.push(`Rachis lombaire — inclinaison latérale asymétrique (distance majeur-sol ${pairTxt(incG, incD, 'cm')})`);
  for (const s of ['g', 'd']) {
    const l = get('lombaire_neuro', `lasegue_${s}`);
    if (isNum(l) && l < 60) D.push(`Rachis lombaire — Lasègue ${SIDE[s]} à ${fr(l, 0)}°`);
  }
  const sor = get('lombaire_tests', 'sorensen');
  if (isNum(sor) && sor < 176) D.push(`Rachis lombaire — endurance des extenseurs (Biering-Sørensen) ${num(sor, 's', 0)}`);

  // --- Rachis cervical
  const ccf = get('cervical_musculaire', 'flechisseurs_profonds');
  if (isNum(ccf) && ccf < 30) D.push(withInterp(`Rachis cervical — endurance des fléchisseurs profonds ${num(ccf, 's', 0)}`, 'cervical_musculaire', 'flechisseurs_profonds', ccf));

  // --- Épaule
  if (get('epaule_amplitudes', 'arc_douloureux') === true) D.push('Épaule — arc douloureux en abduction');
  for (const s of ['g', 'd']) {
    const lvl = get('epaule_amplitudes', `ri_main_dos_${s}`);
    if (['cuisse', 'fesse', 'sacrum', 'l5'].includes(lvl)) D.push(`Épaule — rotation interne main-dos ${SIDE[s]} limitée (${lcFirst(optLabel('epaule_amplitudes', `ri_main_dos_${s}`, lvl))})`);
  }

  // --- Coude, poignet, main
  for (const [id, label, unit, bad] of [
    ['kapandji', 'opposition du pouce (Kapandji)', '/10', v => v < 10],
    ['dpp', 'distance pulpe-pli palmaire', 'cm', v => v > 0],
  ]) {
    const [g, d] = pair('cpm_amplitudes', id);
    if ((isNum(g) && bad(g)) || (isNum(d) && bad(d))) D.push(`Coude, poignet, main — ${label} ${pairTxt(g, d, unit)}`);
  }
  for (const [id, label] of [['jamar', 'force de préhension'], ['pince', 'force de pince']]) {
    const [g, d] = pair('cpm_musculaire', id);
    if (isNum(g) && isNum(d) && Math.max(g, d) > 0 && Math.abs(g - d) / Math.max(g, d) >= 0.2) {
      D.push(`Coude, poignet, main — ${label} asymétrique : ${pairTxt(g, d, 'kg')} (écart ${Math.round((Math.abs(g - d) / Math.max(g, d)) * 100)} %)`);
    }
  }

  // --- Hanche
  const [lmG, lmD] = pair('hanche_tests', 'longueur_mi');
  if (asym(lmG, lmD, 1)) D.push(`Hanche — inégalité de longueur des membres inférieurs : ${pairTxt(lmG, lmD, 'cm')}`);

  // --- Genou
  for (const [id, label] of [['perim_rotule', 'périmètre à la pointe de la rotule'], ['perim_sus15', 'périmètre sus-rotulien + 15 cm'], ['perim_mollet', 'périmètre du mollet']]) {
    const [g, d] = pair('genou_amplitudes', id);
    if (asym(g, d, 1)) D.push(`Genou — ${label} asymétrique : ${pairTxt(g, d, 'cm')}`);
  }
  const [tfG, tfD] = pair('genou_amplitudes', 'talon_fesse');
  if ((isNum(tfG) && tfG > 10) || (isNum(tfD) && tfD > 10)) D.push(`Genou — distance talon-fesse ${pairTxt(tfG, tfD, 'cm')}`);
  if (get('genou_musculaire', 'quad_lag') === true) {
    const [g, d] = pair('genou_musculaire', 'extension_lag');
    const t = pairTxt(g, d, '°');
    D.push(`Genou — déficit d'extension active du quadriceps${t ? ` : ${t}` : ''}`);
  }

  // --- Cheville, pied
  const [luG, luD] = pair('cheville_amplitudes', 'lunge');
  if ((isNum(luG) && luG < 9) || (isNum(luD) && luD < 9) || asym(luG, luD, 1.5)) D.push(`Cheville — lunge test ${pairTxt(luG, luD, 'cm')} (flexion dorsale en charge)`);
  const [hrG, hrD] = pair('cheville_musculaire', 'heel_rise');
  if ((isNum(hrG) && hrG < 20) || (isNum(hrD) && hrD < 20)) D.push(`Cheville — heel rise test ${pairTxt(hrG, hrD, 'rép.')} (repère ≈ 25)`);

  // --- ATM
  for (const id of ['ouverture', 'propulsion']) {
    const v = get('atm_mobilite', id);
    const lim = id === 'ouverture' ? 40 : 7;
    if (isNum(v) && v < lim) D.push(withInterp(`ATM — ${lcFirst(A.field('atm_mobilite', id).label)} ${num(v, 'mm', 0)}`, 'atm_mobilite', id, v));
  }
  const [diG, diD] = pair('atm_mobilite', 'diduction');
  if ((isNum(diG) && diG < 7) || (isNum(diD) && diD < 7)) D.push(`ATM — diduction ${pairTxt(diG, diD, 'mm')}`);
  const traj = get('atm_mobilite', 'trajectoire');
  if (traj && traj !== 'rectiligne') D.push(`ATM — trajectoire d'ouverture : ${lcFirst(optLabel('atm_mobilite', 'trajectoire', traj))}`);
  const blocage = get('atm_examen', 'blocage');
  if (blocage && blocage !== 'aucun') D.push(`ATM — ${lcFirst(optLabel('atm_examen', 'blocage', blocage))}`);
  for (const s of ['g', 'd']) {
    const b = get('atm_examen', `bruits_${s}`);
    if (Array.isArray(b) && b.length) D.push(`ATM — bruits articulaires ${SIDE[s]} : ${b.map(x => lcFirst(optLabel('atm_examen', `bruits_${s}`, x))).join(', ')}`);
  }

  // --- Gériatrie
  for (const s of ['g', 'd']) {
    const u = get('geriatrie_tests', `unipodal_${s}`);
    if (isNum(u) && u < 5) D.push(`Équilibre — appui unipodal ${SIDE[s]} ${num(u, 's', 0)} (< 5 s)`);
  }
  const nb = get('geriatrie_chutes', 'nb_chutes');
  if (isNum(nb) && nb >= 1) L.push(withInterp(`Chutes : ${fr(nb, 0)} au cours des 12 derniers mois`, 'geriatrie_chutes', 'nb_chutes', nb));
  if (get('geriatrie_chutes', 'traumatisme') === true) L.push('Chute avec traumatisme');
  const peur = get('geriatrie_chutes', 'peur_tomber');
  if (peur === 'importante') R.push('Restriction d\'activités liée à la peur de tomber');
  else if (peur === 'legere' || peur === 'moderee') L.push(`Peur de tomber ${lcFirst(optLabel('geriatrie_chutes', 'peur_tomber', peur))}`);
  const tug = get('geriatrie_tests', 'tug');
  if (isNum(tug) && tug >= 13.5) L.push(withInterp(`Timed Up and Go ${num(tug, 's')}`, 'geriatrie_tests', 'tug', tug));
  const sts = get('geriatrie_tests', 'sts5');
  if (isNum(sts) && sts > 15) L.push(withInterp(`5 × assis-debout ${num(sts, 's')}`, 'geriatrie_tests', 'sts5', sts));
  if (get('geriatrie_tests', 'sts5_impossible') === true) L.push('Assis-debout sans les bras impossible');
  const vm = get('geriatrie_tests', 'vitesse_marche');
  if (isNum(vm) && vm < 1) L.push(withInterp(`Vitesse de marche ${fr(vm, 2)} m/s`, 'geriatrie_tests', 'vitesse_marche', vm));
  if (get('geriatrie_tests', 'releve_sol') === false) L.push('Ne se relève pas seul(e) du sol');
  if (get('geriatrie_tests', 'double_tache') === true) L.push('Arrêt de la marche en double tâche');

  // --- Neurologie
  const ash = [];
  for (const f of A.byId.neuro_tonus?.fields || []) {
    if (f.type !== 'select') continue;
    const v = get('neuro_tonus', f.id);
    if (v && v !== '0') ash.push(`${lcFirst(f.label)} ${v}`);
  }
  if (ash.length) D.push(`Neurologie — spasticité (Ashworth modifiée) : ${ash.join(', ')}`);
  const sens = [];
  for (const id of ['sens_sup_ms', 'sens_sup_mi', 'sens_prof_ms', 'sens_prof_mi']) {
    const v = get('neuro_sensibilite', id);
    if (v && v !== 'normale') sens.push(`${lcFirst(A.field('neuro_sensibilite', id).label)} : ${lcFirst(optLabel('neuro_sensibilite', id, v))}`);
  }
  if (sens.length) D.push(`Neurologie — ${sens.join(' ; ')}`);
  const refl = [];
  for (const f of A.byId.neuro_sensibilite?.fields || []) {
    if (!f.id.startsWith('rot_')) continue;
    const v = get('neuro_sensibilite', f.id);
    if (v === 'aboli' || v === 'polycinetique') refl.push(`${lcFirst(f.label.replace(/^Réflexe /, ''))} ${lcFirst(optLabel('neuro_sensibilite', f.id, v))}`);
  }
  if (refl.length) D.push(`Neurologie — réflexes : ${refl.join(', ')}`);
  const fac = get('neuro_marche', 'fac');
  if (fac !== undefined && fac !== '' && Number(fac) < 5) L.push(`Marche — FAC ${optLabel('neuro_marche', 'fac', fac)}`);
  const v10 = get('neuro_marche', 'vitesse_10m');
  if (isNum(v10) && v10 < 0.8) L.push(withInterp(`Vitesse de marche (10 m) ${fr(v10, 2)} m/s`, 'neuro_marche', 'vitesse_10m', v10));
  const aideN = get('neuro_marche', 'aide');
  if (aideN && aideN !== 'aucune') L.push(`Aide à la marche : ${lcFirst(optLabel('neuro_marche', 'aide', aideN))}`);

  // --- Respiratoire
  const frq = get('respiratoire_constantes', 'fr');
  if (isNum(frq) && (frq < 12 || frq > 20)) D.push(withInterp(`Fréquence respiratoire ${fr(frq, 0)}/min`, 'respiratoire_constantes', 'fr', frq));
  const spo = get('respiratoire_constantes', 'spo2_repos');
  if (isNum(spo) && spo < 95) D.push(withInterp(`SpO2 au repos ${fr(spo, 0)} %`, 'respiratoire_constantes', 'spo2_repos', spo));
  const fc = get('respiratoire_constantes', 'fc_repos');
  if (isNum(fc) && (fc > 100 || fc < 50)) D.push(withInterp(`Fréquence cardiaque de repos ${fr(fc, 0)} bpm`, 'respiratoire_constantes', 'fc_repos', fc));
  if (get('respiratoire_constantes', 'oxygene') === true) {
    const deb = get('respiratoire_constantes', 'o2_debit');
    D.push(`Oxygénothérapie${isNum(deb) ? ` (${fr(deb)} L/min)` : ''}`);
  }
  const borgR = get('respiratoire_dyspnee', 'borg_repos');
  if (isNum(borgR) && borgR > 0) D.push(`Dyspnée de repos : Borg ${fr(borgR)}/10`);
  const ausc = get('respiratoire_dyspnee', 'auscultation');
  if (Array.isArray(ausc) && ausc.some(a => a !== 'normale')) {
    D.push(`Auscultation : ${ausc.filter(a => a !== 'normale').map(a => lcFirst(optLabel('respiratoire_dyspnee', 'auscultation', a))).join(', ')}`);
  }
  const toux = get('respiratoire_dyspnee', 'toux');
  if (toux === 'peu_efficace' || toux === 'inefficace') D.push(`Toux ${lcFirst(optLabel('respiratoire_dyspnee', 'toux', toux))}`);
  const enc = get('respiratoire_dyspnee', 'encombrement');
  if (enc && enc !== 'absent') D.push(`Encombrement bronchique ${lcFirst(optLabel('respiratoire_dyspnee', 'encombrement', enc))}`);
  const dep = get('respiratoire_dyspnee', 'dep');
  const depTh = get('respiratoire_dyspnee', 'dep_theorique');
  if (isNum(dep) && isNum(depTh) && depTh > 0 && dep / depTh < 0.8) D.push(`DEP ${fr(dep, 0)} L/min (${Math.round((dep / depTh) * 100)} % de la référence)`);
  const mmrc = get('respiratoire_dyspnee', 'mmrc');
  if (mmrc !== undefined && mmrc !== '' && Number(mmrc) >= 1) L.push(`Dyspnée mMRC ${optLabel('respiratoire_dyspnee', 'mmrc', mmrc)}`);
  const dist = get('respiratoire_6mwt', 'distance');
  if (isNum(dist)) {
    const i = interp('respiratoire_6mwt', 'distance', dist);
    const low = dist < 350 || /en dessous/.test(i);
    if (low) L.push(`Test de marche de 6 minutes : ${fr(dist, 0)} m${i ? ` — ${lcFirst(i)}` : ''}`);
  }
  const spoMin = get('respiratoire_6mwt', 'spo2_min');
  if (isNum(spoMin) && spoMin < 90) D.push(withInterp(`SpO2 minimale à l'effort ${fr(spoMin, 0)} %`, 'respiratoire_6mwt', 'spo2_min', spoMin));
  const arrets = get('respiratoire_6mwt', 'arrets');
  if (isNum(arrets) && arrets > 0) L.push(`Test de marche de 6 minutes : ${fr(arrets, 0)} arrêt(s)`);

  // --- Pelvi-périnéologie
  for (const [id, label] of [['urinaires', 'Symptômes urinaires'], ['anorectaux', 'Symptômes ano-rectaux'], ['genitaux', 'Symptômes génito-sexuels']]) {
    const v = get('perineo_symptomes', id);
    if (Array.isArray(v) && v.length) D.push(`${label} : ${v.map(x => lcFirst(optLabel('perineo_symptomes', id, x))).join(', ')}`);
  }
  const mj = get('perineo_symptomes', 'mictions_jour');
  if (isNum(mj) && mj > 8) D.push(`Pollakiurie : ${fr(mj, 0)} mictions diurnes`);
  const ny = get('perineo_symptomes', 'nycturie');
  if (isNum(ny) && ny >= 2) D.push(`Nycturie : ${fr(ny, 0)} mictions par nuit`);
  const fj = get('perineo_symptomes', 'fuites_jour');
  if (isNum(fj) && fj > 0) L.push(`Fuites : ${fr(fj, 0)} épisode(s) par jour`);
  const prot = get('perineo_symptomes', 'protections');
  if (isNum(prot) && prot > 0) L.push(`Port de ${fr(prot, 0)} protection(s) par jour`);
  const ox = [];
  const force = get('perineo_testing', 'force');
  if (isNum(force) && force < 5) ox.push(`${fr(force, 0)}/5`);
  for (const s of ['g', 'd']) {
    const v = get('perineo_testing', `force_${s}`);
    if (v !== undefined && v !== '' && Number(v) < 5) ox.push(`releveur ${SIDE[s]} ${v}/5`);
  }
  if (ox.length) D.push(`Testing périnéal (Oxford modifiée) : ${ox.join(', ')}`);
  const endu = get('perineo_testing', 'endurance');
  if (isNum(endu) && endu < 10) D.push(withInterp(`Endurance périnéale ${num(endu, 's', 0)}`, 'perineo_testing', 'endurance', endu));
  const tonus = get('perineo_testing', 'tonus');
  if (tonus && tonus !== 'normal') D.push(`Tonus périnéal : ${lcFirst(optLabel('perineo_testing', 'tonus', tonus))}`);
  const rel = get('perineo_testing', 'relachement');
  if (rel === 'partiel' || rel === 'absent') D.push(`Relâchement périnéal ${lcFirst(optLabel('perineo_testing', 'relachement', rel))}`);
  if (get('perineo_testing', 'inversion') === true) D.push('Inversion de commande périnéale');
  if (get('perineo_testing', 'verrouillage') === false) D.push('Absence de verrouillage périnéal à la toux');
  const par = get('perineo_testing', 'parasites');
  if (Array.isArray(par) && par.length) D.push(`Contractions parasites : ${par.map(x => lcFirst(optLabel('perineo_testing', 'parasites', x))).join(', ')}`);
  const tro = get('perineo_testing', 'trophicite');
  if (tro && tro !== 'normale') D.push(`Trophicité muqueuse : ${lcFirst(optLabel('perineo_testing', 'trophicite', tro))}`);

  // --- Bilan fonctionnel (tronc commun)
  if (filled(get('fonctionnel', 'limitations'))) L.unshift(get('fonctionnel', 'limitations').trim());
  // V1.1 : activités limitées saisies en puces (bilan adaptatif).
  const actl = get('fonctionnel', 'activites_limitees');
  if (Array.isArray(actl) && actl.length) {
    L.push(`Activités limitées ou douloureuses : ${actl.map(a => lcFirst(optLabel('fonctionnel', 'activites_limitees', a))).join(', ')}`);
  }
  const perim = get('fonctionnel', 'perimetre_marche');
  if (isNum(perim)) L.push(`Périmètre de marche : ${fr(perim, 0)} m`);
  if (filled(get('fonctionnel', 'marche'))) L.push(`Marche : ${get('fonctionnel', 'marche').trim()}`);
  const esc = get('fonctionnel', 'escaliers');
  if (esc && esc !== 'normal') L.push(`Escaliers : ${lcFirst(optLabel('fonctionnel', 'escaliers', esc))}`);
  const aides = get('fonctionnel', 'aides');
  if (Array.isArray(aides) && aides.some(a => a !== 'aucune')) {
    L.push(`Aides techniques : ${aides.filter(a => a !== 'aucune').map(a => lcFirst(optLabel('fonctionnel', 'aides', a))).join(', ')}`);
  }
  const auto = get('fonctionnel', 'autonomie');
  if (auto === 'partielle' || auto === 'dependant') L.push(`Autonomie : ${lcFirst(optLabel('fonctionnel', 'autonomie', auto))}`);

  if (filled(get('fonctionnel', 'restrictions'))) R.unshift(get('fonctionnel', 'restrictions').trim());
  if (get('anamnese', 'arret_travail') === true && !R.some(r => /arr[êe]t de travail/i.test(r))) R.push('Arrêt de travail en cours');
  if (get('anamnese', 'arret_sport') === true) R.push('Activité sportive interrompue ou réduite');
}

/**
 * Brouillon du diagnostic kinésithérapique (CIF) à partir des seules données saisies.
 * -> { deficiences, limitations, restrictions, hypotheses } (une ligne par élément, '' si rien).
 */
export function draftDiagnostic(bilan, ctx = {}) {
  const out = { deficiences: [], limitations: [], restrictions: [], hypotheses: [] };
  if (bilan && typeof bilan === 'object') {
    const c = resolveCtx(bilan, ctx);
    const A = makeAccess(bilan, c);
    // Ordre : douleur et observation d'abord, puis mesures du schéma, puis spécifiques.
    const specific = { deficiences: [], limitations: [], restrictions: [], hypotheses: [] };
    specificPass(A, specific);
    genericPass(A, c, out);
    const painObs = specific.deficiences.filter(l => /^(Douleur|Œdème|Cicatrice|Trophicité|État cutané)/.test(l));
    out.deficiences = [...painObs, ...out.deficiences, ...specific.deficiences.filter(l => !painObs.includes(l))];
    // Limitations saisies d'abord, puis mesures, puis scores.
    out.limitations = [...specific.limitations, ...out.limitations];
    out.restrictions = specific.restrictions;
  }
  const join = list => [...new Set(list.map(sentence).filter(Boolean))].join('\n');
  return {
    deficiences: join(out.deficiences),
    limitations: join(out.limitations),
    restrictions: join(out.restrictions),
    hypotheses: join(out.hypotheses),
  };
}

// ---------------------------------------------------------------------------
// Synthèse / message au prescripteur
// ---------------------------------------------------------------------------

const lines = s => String(s || '').split('\n').map(x => x.trim().replace(/^[-–•]\s*/, '').replace(/[.;]$/, '')).filter(Boolean);

function evolutionText(bilan, ctx) {
  const prevs = Array.isArray(ctx?.previousBilans) ? ctx.previousBilans.filter(b => b && b.id !== bilan.id) : [];
  if (!prevs.length) return '';
  const prev = prevs[prevs.length - 1];
  let cur;
  let old;
  try {
    cur = extractIndicators(bilan, ctx);
    old = extractIndicators(prev, { ...ctx, bilan: prev });
  } catch {
    return '';
  }
  const oldBy = Object.fromEntries(old.map(i => [i.key, i]));
  const changes = [];
  for (const i of cur) {
    const o = oldBy[i.key];
    if (!o || o.value === i.value) continue;
    const rel = Math.abs(i.value - o.value) / Math.max(Math.abs(o.value), Math.abs(i.value), 1);
    const better = i.better === 'lower' ? i.value < o.value : i.value > o.value;
    const u = i.unit && !i.unit.startsWith('/') && i.unit !== '°' ? ` ${i.unit}` : i.unit;
    changes.push({ rel, better, text: `${i.label} ${fr(o.value)} → ${fr(i.value)}${u}` });
  }
  if (!changes.length) return '';
  changes.sort((a, b) => b.rel - a.rel);
  const top = changes.slice(0, 8);
  const up = top.filter(c => c.better).map(c => c.text);
  const down = top.filter(c => !c.better).map(c => c.text);
  const parts = [];
  if (up.length) parts.push(`amélioration : ${up.join(', ')}`);
  if (down.length) parts.push(`dégradation : ${down.join(', ')}`);
  return `Évolution depuis le bilan du ${formatDateFR(prev.date)} — ${parts.join(' ; ')}.`;
}

/**
 * Brouillon de conclusion / message au prescripteur. Reprend en priorité le diagnostic kinésithérapique
 * déjà rédigé par le praticien, sinon le brouillon automatique. ctx.previousBilans (optionnel) : évolution.
 */
export function draftSynthesisText(bilan, ctx = {}) {
  if (!bilan || typeof bilan !== 'object') return '';
  const c = resolveCtx(bilan, ctx);
  const A = makeAccess(bilan, c);
  const { get, optLabel } = A;
  const paras = [];

  // En-tête
  const sexe = c.patient?.sexe;
  const who = sexe === 'F' ? 'patiente' : sexe === 'M' ? 'patient' : 'patient(e)';
  const head = [`${BILAN_TYPES[bilan.type] || 'Bilan'}${bilan.date ? ` du ${formatDateFR(bilan.date)}` : ''}`];
  if (isNum(c.ageAns)) head[0] += ` — ${who} de ${c.ageAns} ans`;
  const intro = [sentence(head[0])];
  if (filled(get('prescription', 'motif'))) intro.push(sentence(`Motif de prise en charge : ${get('prescription', 'motif').trim()}`));
  else {
    // V1.1 : motifs saisis en puces seulement.
    const motifs = get('prescription', 'motifs');
    if (Array.isArray(motifs) && motifs.length) {
      intro.push(sentence(`Motif de prise en charge : ${motifs.map(m => lcFirst(optLabel('prescription', 'motifs', m))).join(', ')}`));
    }
  }
  if (filled(get('prescription', 'diagnostic_medical'))) intro.push(sentence(`Diagnostic médical : ${get('prescription', 'diagnostic_medical').trim()}`));
  if (get('anamnese', 'mode_debut') === 'postop') {
    const d = get('anamnese', 'date_debut');
    intro.push(sentence(`Contexte post-opératoire${d ? ` (intervention du ${formatDateFR(d)})` : ''}`));
  }
  paras.push(intro.join(' '));

  // Signes d'alerte
  const flags = detectRedFlags(bilan);
  if (flags.length) {
    let t = `Signes d'alerte relevés : ${flags.map(f => lcFirst(f.label)).join(' ; ')}.`;
    const conduite = [get('drapeaux', 'conduite'), get('perineo_symptomes', 'drapeaux_conduite')].filter(filled).map(s => s.trim());
    t += conduite.length ? ` ${sentence(`Conduite tenue : ${conduite.join(' ; ')}`)}` : ' Un avis médical est à discuter.';
    paras.push(t);
  }

  // Diagnostic (texte du praticien prioritaire)
  const draft = draftDiagnostic(bilan, c);
  const saved = A.data.diagnostic_kine || {};
  const pick = k => (filled(saved[k]) ? saved[k] : draft[k]);
  const block = (title, list, maxItems) => {
    if (!list.length) return;
    const shown = list.slice(0, maxItems).map(l => `– ${sentence(l)}`);
    if (list.length > maxItems) shown.push(`– … (${list.length - maxItems} autre${list.length - maxItems > 1 ? 's' : ''} élément${list.length - maxItems > 1 ? 's' : ''} au bilan)`);
    paras.push(`${title} :\n${shown.join('\n')}`);
  };
  block('Déficiences', lines(pick('deficiences')), 8);
  block('Limitations d\'activités', lines(pick('limitations')), 6);
  block('Restrictions de participation', lines(pick('restrictions')), 4);
  const hyp = lines(pick('hypotheses'));
  if (hyp.length) paras.push(hyp.map(sentence).join('\n'));
  if (filled(saved.pronostic)) paras.push(sentence(`Pronostic : ${saved.pronostic.trim()}`));

  const evo = evolutionText(bilan, c);
  if (evo) paras.push(evo);

  // Objectifs et plan
  const plan = [];
  if (filled(get('objectifs', 'court_terme'))) plan.push(sentence(`Objectifs à court terme : ${get('objectifs', 'court_terme').trim()}`));
  if (filled(get('objectifs', 'long_terme'))) plan.push(sentence(`Objectifs à moyen / long terme : ${get('objectifs', 'long_terme').trim()}`));
  const tech = get('plan_traitement', 'techniques');
  const pbits = [];
  if (Array.isArray(tech) && tech.length) pbits.push(tech.map(t => lcFirst(optLabel('plan_traitement', 'techniques', t))).join(', '));
  if (filled(get('plan_traitement', 'frequence'))) pbits.push(get('plan_traitement', 'frequence').trim());
  const nbs = get('plan_traitement', 'nb_seances');
  if (isNum(nbs) && nbs > 0) pbits.push(`${fr(nbs, 0)} séances envisagées`);
  const lieu = get('plan_traitement', 'lieu');
  if (lieu) pbits.push(lcFirst(optLabel('plan_traitement', 'lieu', lieu)));
  if (pbits.length) plan.push(`Prise en charge proposée : ${pbits.join(' ; ')}.`);
  const items = bilan.programme?.items;
  if (Array.isArray(items) && items.length) plan.push(`Programme d'auto-rééducation remis : ${items.length} exercice${items.length > 1 ? 's' : ''}.`);
  if (plan.length) paras.push(plan.join('\n'));

  // Bilan vide : pas de brouillon (seulement l'en-tête, sans date ni âge).
  if (paras.length === 1 && !bilan.date && !isNum(c.ageAns)) return '';
  return paras.filter(Boolean).join('\n\n');
}
