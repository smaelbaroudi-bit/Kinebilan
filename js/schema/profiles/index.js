// Profils cliniques du bilan adaptatif (V1.1) — contrat : docs/ARCHITECTURE.md, « Profils ».
// Pur (aucun DOM), importable en node. Détail clinique : docs/rapports/profils-cliniques-v1.1.md.
//
// Une référence de champ (`ref`) désigne un champ EXISTANT du schéma :
//   'section.champ'           champ entier
//   'section.champ:a,b'       sous-ensemble des mouvements (rom), muscles (mmt) ou tests (tests)
//   'section.champ|passif'    marqueur libre réservé (ignoré)
//   'section.base_*'          paire de champs côté G / côté D (base_g, base_d) : le résolveur ne garde que le
//                             côté atteint (orientation.cote), les deux si bilatéral, non précisé ou « comparer ».
// Les références d'un profil pointent vers le tronc commun ou vers le module de son articulation.

import { PROFILS_MEMBRE_SUP } from './membre-sup.js';
import { PROFILS_MEMBRE_INF } from './membre-inf.js';
import { PROFILS_RACHIS } from './rachis.js';
import { PROFILS_AUTRES } from './autres.js';

export const ZONES = [
  { id: 'membre_sup', label: 'Membre supérieur', articulations: ['epaule', 'coude', 'poignet_main'] },
  { id: 'membre_inf', label: 'Membre inférieur', articulations: ['hanche', 'genou', 'cheville_pied'] },
  { id: 'rachis', label: 'Rachis', articulations: ['cervical', 'dorsal', 'lombaire'] },
  { id: 'autres', label: 'Autres bilans', articulations: ['geriatrie', 'neuro', 'respiratoire', 'perineologie', 'atm'] },
];

const ALL = [...PROFILS_MEMBRE_SUP, ...PROFILS_MEMBRE_INF, ...PROFILS_RACHIS, ...PROFILS_AUTRES];

export const PROFILES = Object.fromEntries(ALL.map(pr => [pr.id, pr]));

const ids = art => ALL.filter(pr => pr.articulation === art).map(pr => pr.id);

/**
 * bilateral : l'éditeur demande le côté atteint une seule fois (orientation.cote).
 * screening : examen de dépistage (« Je ne sais pas encore ») ; score : questionnaire par défaut (ou null).
 */
export const ARTICULATIONS = {
  epaule: {
    id: 'epaule', label: 'Épaule', zone: 'membre_sup', module: 'epaule', bilateral: true,
    screening: [
      'epaule_interrogatoire.nuit',
      'epaule_amplitudes.actives:flexion,abduction,re1', 'epaule_amplitudes.passives:re1',
      'epaule_musculaire.testing:supra,infra,subscap',
      'epaule_tests.conflit:neer,hawkins', 'epaule_tests.coiffe:jobe,patte,belly_press', 'epaule_tests.instabilite:apprehension',
    ],
    score: 'epaule_scores.quickdash',
    profils: ids('epaule'),
  },
  coude: {
    id: 'coude', label: 'Coude', zone: 'membre_sup', module: 'coude_poignet_main', bilateral: true,
    screening: ['cpm_amplitudes.coude', 'cpm_musculaire.jamar_g', 'cpm_musculaire.jamar_d', 'cpm_tests.coude:cozen,golfer,tinel_coude'],
    score: 'cpm_questionnaire.quickdash',
    profils: ids('coude'),
  },
  poignet_main: {
    id: 'poignet_main', label: 'Poignet et main', zone: 'membre_sup', module: 'coude_poignet_main', bilateral: true,
    screening: [
      'cpm_amplitudes.poignet:flexion,extension', 'cpm_amplitudes.coude:pronation,supination',
      'cpm_musculaire.jamar_g', 'cpm_musculaire.jamar_d', 'cpm_tests.poignet_main:phalen,tinel_carpe,finkelstein,grind',
      'cpm_tests.sensibilite',
    ],
    score: 'cpm_questionnaire.quickdash',
    profils: ids('poignet_main'),
  },
  hanche: {
    id: 'hanche', label: 'Hanche', zone: 'membre_inf', module: 'hanche', bilateral: true,
    screening: [
      'hanche_amplitudes.passives:flexion,extension,abduction,ri,re', 'hanche_amplitudes.flessum',
      'hanche_musculaire.testing:moyen_fessier,grand_fessier', 'hanche_tests.tests:fadir,faber,trendelenburg,appui_tendineux',
    ],
    score: 'hanche_questionnaire.lequesne',
    profils: ids('hanche'),
  },
  genou: {
    id: 'genou', label: 'Genou', zone: 'membre_inf', module: 'genou', bilateral: true,
    screening: [
      'genou_amplitudes.amplitudes:flexion,flessum', 'genou_musculaire.testing:quadriceps,ischios',
      'genou_tests.epanchement:choc_rotulien,rabot', 'genou_tests.ligaments:lachman', 'genou_tests.menisques:mcmurray',
    ],
    score: 'genou_questionnaire.lysholm',
    profils: ids('genou'),
  },
  cheville_pied: {
    id: 'cheville_pied', label: 'Cheville et pied', zone: 'membre_inf', module: 'cheville_pied', bilateral: true,
    screening: [
      'cheville_tests.ottawa', 'cheville_amplitudes.amplitudes:flexion_dorsale,flexion_plantaire,inversion',
      'cheville_musculaire.testing:triceps_sural,fibulaires', 'cheville_tests.tests:tiroir_ant,thompson,windlass',
    ],
    score: 'cheville_questionnaire.cait',
    profils: ids('cheville_pied'),
  },
  cervical: {
    id: 'cervical', label: 'Rachis cervical', zone: 'rachis', module: 'rachis_cervical', bilateral: false,
    screening: [
      'rachis_cervical_interrogatoire.irradiation',
      'cervical_amplitudes.sagittal', 'cervical_amplitudes.lateral', 'cervical_musculaire.flechisseurs_profonds',
      'cervical_tests.tests:spurling,distraction',
    ],
    score: 'cervical_questionnaire.ndi',
    profils: ids('cervical'),
  },
  dorsal: {
    id: 'dorsal', label: 'Rachis dorsal', zone: 'rachis', module: 'rachis_dorsal', bilateral: false,
    screening: [
      'dorsal_mobilite.sagittal', 'dorsal_mobilite.lateral', 'dorsal_mobilite.ott', 'dorsal_examen.points_axiaux',
      'dorsal_examen.points_lateraux', 'dorsal_examen.tests:compression_thorax',
    ],
    score: null,
    profils: ids('dorsal'),
  },
  lombaire: {
    id: 'lombaire', label: 'Rachis lombaire', zone: 'rachis', module: 'rachis_lombaire', bilateral: false,
    screening: [
      'rachis_lombaire_interrogatoire.irradiation',
      'lombaire_mobilite.dds', 'lombaire_mobilite.extension', 'lombaire_neuro.tests:lasegue,slump',
      'lombaire_neuro.mmt:quadriceps,tibial_ant,ehl,triceps_sural',
    ],
    score: 'lombaire_questionnaire.odi',
    profils: ids('lombaire'),
  },
  geriatrie: {
    id: 'geriatrie', label: 'Gériatrie (équilibre, chutes)', zone: 'autres', module: 'geriatrie', bilateral: false,
    screening: ['geriatrie_chutes.nb_chutes', 'geriatrie_chutes.peur_tomber', 'geriatrie_tests.tug', 'geriatrie_tests.sts5',
      'geriatrie_tests.unipodal_g', 'geriatrie_tests.unipodal_d', 'geriatrie_tests.vitesse_protocole', 'geriatrie_tests.vitesse_marche'],
    score: 'geriatrie_tinetti.tinetti',
    profils: ids('geriatrie'),
  },
  neuro: {
    id: 'neuro', label: 'Neurologie', zone: 'autres', module: 'neuro', bilateral: true,
    screening: ['neuro_tonus.contexte', 'neuro_motricite.testing', 'neuro_sensibilite.sens_sup_ms', 'neuro_sensibilite.sens_sup_mi',
      'neuro_marche.fac', 'neuro_marche.aide'],
    score: 'neuro_equilibre.berg',
    profils: ids('neuro'),
  },
  respiratoire: {
    id: 'respiratoire', label: 'Respiratoire', zone: 'autres', module: 'respiratoire', bilateral: false,
    screening: ['respiratoire_constantes.pathologie', 'respiratoire_dyspnee.mmrc', 'respiratoire_constantes.spo2_repos',
      'respiratoire_constantes.fc_repos', 'respiratoire_constantes.fr', 'respiratoire_dyspnee.auscultation'],
    score: null,
    profils: ids('respiratoire'),
  },
  perineologie: {
    id: 'perineologie', label: 'Pelvi-périnéal', zone: 'autres', module: 'perineologie', bilateral: false,
    screening: ['perineo_symptomes.drapeaux', 'perineo_contexte.contexte', 'perineo_symptomes.urinaires',
      'perineo_testing.consentement', 'perineo_testing.force'],
    score: 'perineo_questionnaire.iciq',
    profils: ids('perineologie'),
  },
  atm: {
    id: 'atm', label: 'ATM / mâchoire', zone: 'autres', module: 'atm', bilateral: false,
    screening: ['atm_examen.blocage', 'atm_mobilite.ouverture', 'atm_mobilite.trajectoire', 'atm_examen.palpation'],
    score: null,
    profils: ids('atm'),
  },
};

/** Parse d'une référence -> { sectionId, fieldId, subs: string[]|null, sideWildcard: boolean, marker: string|null } | null */
export function parseRef(ref) {
  if (typeof ref !== 'string') return null;
  const m = /^([a-z0-9_]+)\.([a-z0-9_]+?)(_\*)?(?::([a-z0-9_,]+))?(?:\|([a-z0-9_]+))?$/i.exec(ref.trim());
  if (!m) return null;
  return {
    sectionId: m[1],
    fieldId: m[2],
    sideWildcard: !!m[3],
    subs: m[4] ? m[4].split(',').filter(Boolean) : null,
    marker: m[5] || null,
  };
}
