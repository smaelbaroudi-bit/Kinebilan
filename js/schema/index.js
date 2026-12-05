// Schéma clinique KinéBilan — exports du contrat (docs/ARCHITECTURE.md).

import { COMMON_SECTIONS } from './common.js';
import { SCALES } from './scales.js';
import rachis_cervical from './modules/rachis_cervical.js';
import rachis_dorsal from './modules/rachis_dorsal.js';
import rachis_lombaire from './modules/rachis_lombaire.js';
import epaule from './modules/epaule.js';
import coude_poignet_main from './modules/coude_poignet_main.js';
import hanche from './modules/hanche.js';
import genou from './modules/genou.js';
import cheville_pied from './modules/cheville_pied.js';
import atm from './modules/atm.js';
import geriatrie from './modules/geriatrie.js';
import neuro from './modules/neuro.js';
import respiratoire from './modules/respiratoire.js';
import perineologie from './modules/perineologie.js';

export { COMMON_SECTIONS, SCALES };

export const CATEGORIES = ['Musculo-squelettique', 'Gériatrie', 'Neurologique', 'Respiratoire', 'Pelvi-périnéal'];

export const MODULES = [
  rachis_cervical, rachis_dorsal, rachis_lombaire, epaule, coude_poignet_main, hanche, genou, cheville_pied, atm,
  geriatrie, neuro, respiratoire, perineologie,
];

const MODULE_BY_ID = Object.fromEntries(MODULES.map(m => [m.id, m]));

export function getModule(id) {
  return MODULE_BY_ID[id] || null;
}

/** Tronc commun 'start' + sections des modules actifs (ordre de MODULES) + tronc commun 'end'. */
export function getSectionsForBilan(bilan) {
  const active = new Set(bilan?.modules || []);
  const forType = s => !s.bilanTypes || !bilan?.type || s.bilanTypes.includes(bilan.type);
  const start = COMMON_SECTIONS.filter(s => s.position !== 'end' && forType(s));
  const end = COMMON_SECTIONS.filter(s => s.position === 'end' && forType(s));
  const mods = MODULES.filter(m => active.has(m.id)).flatMap(m => m.sections);
  return [...start, ...mods, ...end];
}

/**
 * Rythme réglementaire des BDK (NGAP, titre XIV, chap. I, section 2 — version 2019, à revérifier) :
 * - cas général : un BDK entre la 1re et la 10e séance, puis à la 30e, puis toutes les 20 séances (50, 70…) ;
 * - affections neurologiques et musculaires (hors atteintes périphériques radiculaires ou tronculaires) :
 *   entre la 1re et la 10e séance, puis à la 60e, puis toutes les 50 séances (110, 160…).
 * `nbSeancesEffectuees` = séances déjà réalisées (celle du dernier BDK incluse). Renvoie le numéro de séance
 * du prochain BDK attendu (10 pour le bilan initial tant que moins de 10 séances sont faites), ou null si
 * l'entrée n'est pas un nombre ≥ 0. Fonction pure.
 */
export function nextBdkDue(nbSeancesEffectuees, { neuro = false } = {}) {
  const n = nbSeancesEffectuees === null || nbSeancesEffectuees === undefined || nbSeancesEffectuees === ''
    ? 0 : Number(nbSeancesEffectuees);
  if (!Number.isFinite(n) || n < 0) return null;
  const done = Math.floor(n);
  const first = neuro ? 60 : 30;
  const step = neuro ? 50 : 20;
  if (done < 10) return 10;
  if (done < first) return first;
  return first + (Math.floor((done - first) / step) + 1) * step;
}

/** Section lookup by id (tronc commun + tous les modules). */
export function getSection(id) {
  for (const s of COMMON_SECTIONS) if (s.id === id) return s;
  for (const m of MODULES) for (const s of m.sections) if (s.id === id) return s;
  return null;
}
