// Signes d'alerte : drapeaux rouges cochés + valeurs d'alerte saisies. Règles locales uniquement.
// Contrat : detectRedFlags(bilan) -> [{ label, sectionId }] (docs/ARCHITECTURE.md, V1).
// Seules les sections actives du bilan (tronc commun + modules activés) sont examinées.

import { getSectionsForBilan } from '../schema/index.js';
import { mmtToNumber } from '../schema/indicators.js';
import { fr } from '../schema/helpers.js';

const isNum = v => typeof v === 'number' && Number.isFinite(v);
const SIDE = { g: 'G', d: 'D', v: '' };

function posSides(val) {
  if (!val || typeof val !== 'object') return [];
  return ['g', 'd', 'v'].filter(k => val[k] === 'pos');
}
const sidesTxt = s => {
  const l = s.map(k => SIDE[k]).filter(Boolean);
  return l.length ? ` (${l.join(', ')})` : '';
};

/**
 * -> [{ label, sectionId }] dans l'ordre du bilan. Sans doublon de libellé.
 */
export function detectRedFlags(bilan) {
  if (!bilan || typeof bilan !== 'object') return [];
  const data = bilan.data || {};
  const sections = getSectionsForBilan(bilan);
  const byId = Object.fromEntries(sections.map(s => [s.id, s]));
  const get = (sid, fid) => (byId[sid] ? data[sid]?.[fid] : undefined);
  const out = [];
  const seen = new Set();
  const add = (label, sectionId) => {
    if (seen.has(label)) return;
    seen.add(label);
    out.push({ label, sectionId });
  };

  // 1) Cases « drapeaux rouges » cochées (tronc commun et périnéologie) : libellés du schéma.
  const checked = (sid, fid, prefix = '') => {
    const field = byId[sid]?.fields.find(f => f.id === fid);
    const v = get(sid, fid);
    if (!field || !Array.isArray(v)) return;
    for (const opt of field.options || []) {
      if (opt.value === 'aucun' || opt.exclusive) continue; // « Aucun … retrouvé » n'est pas une alerte
      if (v.includes(opt.value)) add(prefix + opt.label, sid);
    }
  };
  checked('drapeaux', 'rouges');
  checked('perineo_symptomes', 'drapeaux');
  checked('suivi', 'evolution_inattendue', 'Évolution inattendue : ');

  // 2) Douleur : allure non mécanique (nocturne / permanente + inflammatoire), si non déjà cochée.
  const type = get('douleur', 'type');
  const horaire = get('douleur', 'horaire');
  const rouges = get('drapeaux', 'rouges');
  if (Array.isArray(type) && type.includes('inflammatoire') && Array.isArray(horaire)
    && (horaire.includes('nuit') || horaire.includes('permanente'))
    && !(Array.isArray(rouges) && rouges.includes('douleur_nocturne'))) {
    add('Douleur nocturne ou permanente d\'allure inflammatoire : rechercher une cause non mécanique', 'douleur');
  }
  const eva = get('douleur', 'eva_actuelle');
  if (isNum(eva) && eva >= 8 && get('douleur', 'evolution') === 'aggravation') {
    add(`Douleur intense en aggravation (EVA ${fr(eva)}/10)`, 'douleur');
  }

  // 3) Respiratoire : constantes de repos et test de marche.
  const spo2 = get('respiratoire_constantes', 'spo2_repos');
  if (isNum(spo2) && spo2 < 90) add(`SpO2 au repos ${fr(spo2, 0)} % (< 90 %)`, 'respiratoire_constantes');
  const fc = get('respiratoire_constantes', 'fc_repos');
  if (isNum(fc) && fc > 120) add(`Fréquence cardiaque de repos ${fr(fc, 0)} bpm (> 120)`, 'respiratoire_constantes');
  if (isNum(fc) && fc < 40) add(`Fréquence cardiaque de repos ${fr(fc, 0)} bpm (< 40)`, 'respiratoire_constantes');
  const frq = get('respiratoire_constantes', 'fr');
  if (isNum(frq) && frq > 25) add(`Fréquence respiratoire ${fr(frq, 0)}/min (> 25 : signe de gravité)`, 'respiratoire_constantes');
  const borg = get('respiratoire_dyspnee', 'borg_repos');
  if (isNum(borg) && borg >= 7) add(`Dyspnée de repos sévère (Borg ${fr(borg)}/10)`, 'respiratoire_dyspnee');
  const spoMin = get('respiratoire_6mwt', 'spo2_min');
  if (isNum(spoMin) && spoMin < 85) add(`Désaturation sévère à l'effort (SpO2 min ${fr(spoMin, 0)} % < 85 %)`, 'respiratoire_6mwt');

  // 4) Rachis cervical : tests de sécurité et signe d'atteinte centrale.
  const axiaux = get('cervical_tests', 'tests_axiaux');
  const AXIAUX = { sharp_purser: 'Sharp-Purser positif (instabilité C1-C2)', lig_alaires: 'Test des ligaments alaires positif', vbi: 'Signes vertébro-basilaires positifs' };
  for (const [id, label] of Object.entries(AXIAUX)) if (posSides(axiaux?.[id]).length) add(label, 'cervical_tests');
  const ct = get('cervical_tests', 'tests');
  const hoff = posSides(ct?.hoffmann);
  if (hoff.length) add(`Signe de Hoffmann positif${sidesTxt(hoff)} : atteinte centrale possible`, 'cervical_tests');

  // 5) Rachis lombaire : déficit moteur < 3/5 (radiculalgie paralysante).
  const mmt = get('lombaire_neuro', 'mmt');
  if (mmt && typeof mmt === 'object') {
    const field = byId.lombaire_neuro.fields.find(f => f.id === 'mmt');
    const weak = [];
    for (const mu of field?.muscles || []) {
      for (const s of ['g', 'd', 'v']) {
        const n = mmtToNumber(mmt[mu.id]?.[s]);
        if (n !== null && n < 3) weak.push(`${mu.label}${SIDE[s] ? ` ${SIDE[s]}` : ''} ${mmt[mu.id][s]}/5`);
      }
    }
    if (weak.length) add(`Déficit moteur < 3/5 : ${weak.join(', ')}`, 'lombaire_neuro');
  }

  // 6) Cheville : Ottawa, rupture du tendon calcanéen.
  const ottawa = get('cheville_tests', 'ottawa');
  if (Array.isArray(ottawa) && ottawa.length) add('Critère(s) d\'Ottawa présent(s) : radiographie à discuter', 'cheville_tests');
  const thompson = posSides(get('cheville_tests', 'tests')?.thompson);
  if (thompson.length) add(`Thompson positif${sidesTxt(thompson)} : rupture du tendon calcanéen suspectée`, 'cheville_tests');

  // 7) Gériatrie : chute avec station au sol prolongée.
  if (get('geriatrie_chutes', 'station_sol') === true) add('Station au sol prolongée (> 1 h) lors d\'une chute', 'geriatrie_chutes');

  return out;
}
