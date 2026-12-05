// STUB TEMPORAIRE — remplacé à l'intégration (version réelle : agent Expert métier, docs/ARCHITECTURE.md § V1.1).
// Contenu minimal pour développer et tester l'éditeur guidé : Épaule › tendinopathie, Genou › gonarthrose.
// Les autres articulations n'ont pas de profil : le résolveur retombe sur le dépistage ou les sections des modules.

export const ZONES = [
  { id: 'membre_sup', label: 'Membre supérieur', articulations: ['epaule', 'coude', 'poignet_main'] },
  { id: 'membre_inf', label: 'Membre inférieur', articulations: ['hanche', 'genou', 'cheville_pied'] },
  { id: 'rachis', label: 'Rachis', articulations: ['cervical', 'dorsal', 'lombaire'] },
  { id: 'autres', label: 'Autres bilans', articulations: ['geriatrie', 'neuro', 'respiratoire', 'perineologie', 'atm'] },
];

const art = (id, label, zone, module, bilateral, extra = {}) =>
  ({ id, label, zone, module, bilateral, screening: [], score: null, profils: [], ...extra });

export const ARTICULATIONS = {
  epaule: art('epaule', 'Épaule', 'membre_sup', 'epaule', true, {
    screening: ['epaule_amplitudes.actives:flexion,abduction,re1', 'epaule_tests.coiffe:jobe,patte', 'epaule_tests.conflit:neer,hawkins'],
    score: 'epaule_scores.quickdash',
    profils: ['epaule_tendinopathie', 'epaule_capsulite'],
  }),
  coude: art('coude', 'Coude', 'membre_sup', 'coude_poignet_main', true, {
    screening: ['cpm_amplitudes.coude'], score: 'cpm_questionnaire.quickdash' }),
  poignet_main: art('poignet_main', 'Poignet et main', 'membre_sup', 'coude_poignet_main', true, {
    screening: ['cpm_amplitudes.poignet'], score: 'cpm_questionnaire.quickdash' }),
  hanche: art('hanche', 'Hanche', 'membre_inf', 'hanche', true, {
    screening: ['hanche_amplitudes.passives'], score: 'hanche_questionnaire.lequesne' }),
  genou: art('genou', 'Genou', 'membre_inf', 'genou', true, {
    screening: ['genou_amplitudes.amplitudes', 'genou_musculaire.testing:quadriceps,ischios', 'genou_tests.epanchement:choc_rotulien'],
    score: 'genou_questionnaire.lysholm',
    profils: ['genou_gonarthrose', 'genou_lca'],
  }),
  cheville_pied: art('cheville_pied', 'Cheville et pied', 'membre_inf', 'cheville_pied', true, {
    screening: ['cheville_amplitudes.amplitudes'], score: 'cheville_questionnaire.cait' }),
  cervical: art('cervical', 'Rachis cervical', 'rachis', 'rachis_cervical', false, {
    screening: ['cervical_amplitudes.sagittal', 'cervical_amplitudes.lateral'], score: 'cervical_questionnaire.ndi' }),
  dorsal: art('dorsal', 'Rachis dorsal', 'rachis', 'rachis_dorsal', false),
  lombaire: art('lombaire', 'Rachis lombaire', 'rachis', 'rachis_lombaire', false, {
    screening: ['lombaire_mobilite.amplitudes_sagittales'], score: 'lombaire_questionnaire.odi' }),
  geriatrie: art('geriatrie', 'Gériatrie / chutes', 'autres', 'geriatrie', false),
  neuro: art('neuro', 'Neurologie', 'autres', 'neuro', false),
  respiratoire: art('respiratoire', 'Respiratoire', 'autres', 'respiratoire', false),
  perineologie: art('perineologie', 'Pelvi-périnéologie', 'autres', 'perineologie', false),
  atm: art('atm', 'ATM (mâchoire)', 'autres', 'atm', false),
};

export const PROFILES = {
  epaule_tendinopathie: {
    id: 'epaule_tendinopathie', articulation: 'epaule', label: 'Tendinopathie de la coiffe',
    interrogatoire: ['anamnese.mode_debut', 'douleur.horaire'],
    examen: [
      'epaule_amplitudes.actives:flexion,abduction,re1,ri2',
      'epaule_amplitudes.arc_douloureux',
      'epaule_musculaire.testing:supra,infra,subscap',
      'epaule_tests.conflit:neer,hawkins',
      'epaule_tests.coiffe:jobe,patte,lift_off',
    ],
    score: 'epaule_scores.quickdash',
    objectifs: [
      'Diminuer la douleur (EVA < 3)',
      'Récupérer une élévation complète et indolore',
      'Renforcer la coiffe des rotateurs',
      'Recentrer la tête humérale',
      'Reprendre les gestes au-dessus de la tête',
    ],
    techniques: ['education', 'therapie_manuelle', 'renforcement', 'autoreeducation'],
    essentiel: ['anamnese.lateralite'],
  },
  epaule_capsulite: {
    id: 'epaule_capsulite', articulation: 'epaule', label: 'Capsulite rétractile',
    interrogatoire: ['anamnese.date_debut', 'douleur.horaire'],
    examen: ['epaule_amplitudes.actives:flexion,abduction,re1', 'epaule_amplitudes.passives:flexion,abduction,re1'],
    score: 'epaule_scores.quickdash',
    objectifs: ['Diminuer la douleur nocturne', 'Récupérer la rotation latérale', 'Conserver l\'autonomie pour l\'habillage'],
    techniques: ['education', 'therapie_manuelle', 'physiotherapie', 'autoreeducation'],
  },
  genou_gonarthrose: {
    id: 'genou_gonarthrose', articulation: 'genou', label: 'Gonarthrose',
    interrogatoire: ['fonctionnel.perimetre_marche', 'fonctionnel.escaliers'],
    examen: [
      'genou_amplitudes.amplitudes:flexion,flessum',
      'genou_musculaire.testing:quadriceps,ischios,moyen_fessier',
      'genou_tests.epanchement:choc_rotulien,rabot',
    ],
    score: 'genou_questionnaire.lequesne',
    objectifs: [
      'Diminuer la douleur à la marche',
      'Augmenter le périmètre de marche',
      'Renforcer le quadriceps',
      'Monter et descendre les escaliers sans aide',
    ],
    techniques: ['education', 'renforcement', 'marche', 'reentrainement', 'autoreeducation'],
    essentiel: ['fonctionnel.aides'],
  },
  genou_lca: {
    id: 'genou_lca', articulation: 'genou', label: 'Ligamentoplastie du LCA',
    interrogatoire: ['anamnese.mecanisme', 'anamnese.consignes_chir'],
    examen: ['genou_amplitudes.amplitudes:flexion,flessum', 'genou_musculaire.quad_lag', 'genou_tests.ligaments:lachman'],
    score: 'genou_questionnaire.lysholm',
    objectifs: ['Récupérer l\'extension complète', 'Verrouiller activement le genou', 'Marcher sans cannes'],
    techniques: ['education', 'renforcement', 'proprioception', 'marche', 'physiotherapie'],
  },
};
