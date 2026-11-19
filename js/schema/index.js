// Schéma clinique KinéBilan — exports du contrat (docs/ARCHITECTURE.md).

import { COMMON_SECTIONS } from './common.js';
import { SCALES } from './scales.js';
import rachis_cervical from './modules/rachis_cervical.js';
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
  rachis_cervical, rachis_lombaire, epaule, coude_poignet_main, hanche, genou, cheville_pied, atm,
  geriatrie, neuro, respiratoire, perineologie,
];

const MODULE_BY_ID = Object.fromEntries(MODULES.map(m => [m.id, m]));

export function getModule(id) {
  return MODULE_BY_ID[id] || null;
}

/** Tronc commun 'start' + sections des modules actifs (ordre de MODULES) + tronc commun 'end'. */
export function getSectionsForBilan(bilan) {
  const active = new Set(bilan?.modules || []);
  const start = COMMON_SECTIONS.filter(s => s.position !== 'end');
  const end = COMMON_SECTIONS.filter(s => s.position === 'end');
  const mods = MODULES.filter(m => active.has(m.id)).flatMap(m => m.sections);
  return [...start, ...mods, ...end];
}

/** Section lookup by id (tronc commun + tous les modules). */
export function getSection(id) {
  for (const s of COMMON_SECTIONS) if (s.id === id) return s;
  for (const m of MODULES) for (const s of m.sections) if (s.id === id) return s;
  return null;
}
