// Profils cliniques V1.1 — rachis (cervical, dorsal, lombaire). Format : voir membre-sup.js.

const p = articulation => (id, label, shortLabel, def) => ({ id, articulation, label, shortLabel, essentiel: [], ...def });

const ce = p('cervical');
const ds = p('dorsal');
const lo = p('lombaire');

const CI = 'rachis_cervical_interrogatoire';
const LI = 'rachis_lombaire_interrogatoire';
const MYOTOMES_L = 'lombaire_neuro.mmt:quadriceps,tibial_ant,ehl,triceps_sural';

export const PROFILS_RACHIS = [
  // ------------------------------------------------------------------ Cervical
  ce('cervical_commune', 'Cervicalgie commune', 'Cervicalgie commune', {
    interrogatoire: [`${CI}.irradiation`, `${CI}.posture_travail`, `${CI}.sommeil`],
    essentiel: ['observation.palpation'],
    examen: [
      'cervical_amplitudes.sagittal', 'cervical_amplitudes.lateral',
      'cervical_musculaire.flechisseurs_profonds', 'cervical_tests.tests:spurling,distraction',
    ],
    score: 'cervical_questionnaire.ndi',
    objectifs: [
      'Diminuer la douleur et rassurer (évolution le plus souvent favorable)',
      'Restaurer la mobilité cervicale',
      'Améliorer l\'endurance des fléchisseurs profonds et des muscles scapulaires',
      'Adapter le poste de travail et les postures prolongées',
      'Rendre le patient autonome avec un programme d\'exercices',
    ],
    techniques: ['education', 'therapie_manuelle', 'renforcement', 'autoreeducation', 'massage'],
  }),
  ce('cervical_ncb', 'Névralgie cervico-brachiale (radiculalgie cervicale)', 'Névralgie cervico-brachiale', {
    interrogatoire: [`${CI}.irradiation`, `${CI}.territoire`, `${CI}.toux`, `${CI}.myelopathie`],
    examen: [
      'cervical_amplitudes.sagittal:extension', 'cervical_amplitudes.lateral',
      'cervical_musculaire.testing:deltoide,biceps,ext_poignet,triceps,flech_doigts',
      'cervical_tests.tests:spurling,distraction,ultt_median,bakody,hoffmann', 'cervical_tests.neuro',
    ],
    score: 'cervical_questionnaire.ndi',
    objectifs: [
      'Soulager la douleur radiculaire (positions antalgiques, éducation)',
      'Surveiller l\'évolution neurologique (force, sensibilité, réflexes) et réorienter en cas d\'aggravation',
      'Restaurer la mobilité cervicale sans majorer l\'irradiation',
      'Mobiliser le système nerveux (neurodynamique) selon la tolérance',
      'Reprendre progressivement les activités et le travail',
    ],
    techniques: ['education', 'therapie_manuelle', 'autoreeducation', 'renforcement'],
  }),
  ce('cervical_entorse', 'Entorse cervicale (« coup du lapin »)', 'Entorse cervicale', {
    interrogatoire: [`${CI}.circonstances`, `${CI}.apparition`, `${CI}.collier`, `${CI}.irradiation`],
    examen: [
      'cervical_questionnaire.whiplash', 'cervical_amplitudes.sagittal', 'cervical_amplitudes.lateral',
      'cervical_musculaire.flechisseurs_profonds',
      'cervical_tests.tests_axiaux:sharp_purser,lig_alaires', 'cervical_tests.tests:spurling',
    ],
    score: 'cervical_questionnaire.ndi',
    objectifs: [
      'Rassurer et encourager la reprise précoce des activités (éviter le collier prolongé)',
      'Diminuer la douleur',
      'Restaurer la mobilité cervicale',
      'Améliorer le contrôle moteur et l\'endurance des muscles profonds du cou',
      'Prévenir la chronicisation (repérage des drapeaux jaunes)',
    ],
    techniques: ['education', 'therapie_manuelle', 'renforcement', 'proprioception', 'autoreeducation'],
  }),
  ce('cervical_cephalees', 'Cervicalgie avec céphalées (céphalées cervicogéniques)', 'Céphalées cervicogéniques', {
    interrogatoire: [`${CI}.cephalees_frequence`, `${CI}.cephalees_localisation`, `${CI}.cephalees_cou`, `${CI}.signes_migraine`],
    examen: [
      'cervical_amplitudes.sagittal', 'cervical_amplitudes.lateral:rotation', 'cervical_amplitudes.flexion_rotation',
      'cervical_musculaire.flechisseurs_profonds', 'cervical_musculaire.contractures',
    ],
    score: 'cervical_questionnaire.ndi',
    objectifs: [
      'Diminuer la fréquence et l\'intensité des céphalées',
      'Restaurer la mobilité cervicale haute (C1-C2)',
      'Améliorer l\'endurance des fléchisseurs profonds du cou',
      'Adapter les postures et l\'hygiène de vie (sommeil, écrans)',
      'Réorienter vers le médecin si les céphalées ne semblent pas d\'origine cervicale',
    ],
    techniques: ['therapie_manuelle', 'renforcement', 'education', 'autoreeducation', 'massage'],
  }),

  // ------------------------------------------------------------------ Dorsal
  ds('dorsal_commune', 'Dorsalgie commune', 'Dorsalgie commune', {
    interrogatoire: ['rachis_dorsal_interrogatoire.posture_travail', 'rachis_dorsal_interrogatoire.respiration',
      'rachis_dorsal_interrogatoire.ceinture', 'rachis_dorsal_interrogatoire.terrain'],
    examen: [
      'dorsal_mobilite.sagittal', 'dorsal_mobilite.lateral', 'dorsal_mobilite.ott',
      'dorsal_examen.points_axiaux', 'dorsal_examen.points_lateraux', 'dorsal_examen.tests:compression_thorax,adams',
    ],
    score: null, // aucun score propre au rachis dorsal dans l'application
    objectifs: [
      'Diminuer la douleur',
      'Restaurer la mobilité du rachis thoracique et du gril costal',
      'Améliorer la posture et l\'endurance des extenseurs du tronc et des muscles scapulaires',
      'Adapter le poste de travail et les postures prolongées',
      'Rendre le patient autonome avec un programme d\'exercices',
    ],
    techniques: ['therapie_manuelle', 'education', 'renforcement', 'etirements', 'autoreeducation', 'massage'],
  }),

  // ------------------------------------------------------------------ Lombaire
  lo('lombaire_aigue', 'Lombalgie commune aiguë', 'Lombalgie aiguë', {
    interrogatoire: [`${LI}.episodes`, `${LI}.irradiation`, `${LI}.aggravation`],
    examen: [
      'lombaire_mobilite.dds', 'lombaire_mobilite.extension', 'lombaire_mobilite.mouvements_repetes',
      'lombaire_neuro.tests:lasegue',
    ],
    score: 'lombaire_questionnaire.odi',
    objectifs: [
      'Rassurer et expliquer le caractère bénin (rester actif)',
      'Diminuer la douleur et la peur du mouvement',
      'Restaurer la mobilité lombaire',
      'Reprendre rapidement les activités quotidiennes et le travail',
      'Prévenir la récidive et la chronicisation (activité physique régulière)',
    ],
    techniques: ['education', 'autoreeducation', 'therapie_manuelle', 'renforcement'],
  }),
  lo('lombaire_chronique', 'Lombalgie chronique', 'Lombalgie chronique', {
    interrogatoire: [`${LI}.irradiation`, `${LI}.aggravation`, `${LI}.prises_en_charge`, `${LI}.activite_maintenue`],
    examen: [
      'lombaire_mobilite.dds', 'lombaire_mobilite.schober',
      'lombaire_tests.sorensen', 'lombaire_tests.shirado', 'lombaire_tests.tests_autres:flexion_aberrante,instabilite_prone',
      'lombaire_neuro.tests:lasegue',
    ],
    score: 'lombaire_questionnaire.odi',
    objectifs: [
      'Réduire l\'incapacité fonctionnelle et la peur du mouvement',
      'Restaurer la condition physique (endurance, force du tronc et des membres inférieurs)',
      'Reprendre progressivement les activités évitées (exposition graduée)',
      'Favoriser le maintien ou le retour au travail',
      'Rendre le patient acteur et autonome (activité physique régulière, auto-rééducation)',
    ],
    techniques: ['education', 'renforcement', 'reentrainement', 'autoreeducation', 'etirements'],
  }),
  lo('lombaire_radiculalgie', 'Radiculalgie (sciatique, cruralgie)', 'Radiculalgie', {
    interrogatoire: [`${LI}.irradiation`, `${LI}.trajet`, `${LI}.douleur_dominante`, `${LI}.faiblesse`],
    examen: [
      'lombaire_neuro.tests:lasegue,lasegue_croise,slump,leri', MYOTOMES_L, 'lombaire_neuro.reflexes',
      'lombaire_mobilite.mouvements_repetes',
    ],
    score: 'lombaire_questionnaire.odi',
    objectifs: [
      'Soulager la douleur radiculaire (positions antalgiques, préférence directionnelle)',
      'Surveiller l\'évolution neurologique ; réorienter en urgence si déficit moteur ou troubles sphinctériens',
      'Maintenir les activités compatibles et la marche',
      'Mobiliser le système nerveux selon la tolérance',
      'Reprendre progressivement le travail et les activités',
    ],
    techniques: ['education', 'therapie_manuelle', 'autoreeducation', 'renforcement'],
  }),
  lo('lombaire_postop', 'Rachis lombaire opéré (hernie discale, arthrodèse)', 'Post-opératoire', {
    interrogatoire: [`${LI}.chir_type`, `${LI}.niveau_opere`, `${LI}.consignes_postop`, `${LI}.douleur_residuelle`],
    essentiel: ['observation.cicatrice'],
    examen: [MYOTOMES_L, 'lombaire_neuro.tests:lasegue,slump', 'lombaire_neuro.reflexes'],
    score: 'lombaire_questionnaire.odi',
    objectifs: [
      'Respecter les consignes chirurgicales et rassurer',
      'Contrôler la douleur et surveiller l\'évolution neurologique',
      'Reprendre progressivement la marche et les positions (assis, debout)',
      'Renforcer les muscles du tronc et des membres inférieurs',
      'Préparer la reprise du travail et des activités physiques',
    ],
    techniques: ['education', 'renforcement', 'marche', 'autoreeducation', 'reentrainement'],
  }),
  lo('lombaire_canal_etroit', 'Canal lombaire étroit', 'Canal lombaire étroit', {
    interrogatoire: [`${LI}.claudication`, `${LI}.soulagement_flexion`, `${LI}.irradiation`],
    essentiel: ['fonctionnel.perimetre_marche', 'fonctionnel.aides', 'fonctionnel.troubles_equilibre'],
    examen: ['lombaire_mobilite.extension', MYOTOMES_L, 'lombaire_neuro.reflexes', 'lombaire_neuro.tests:slump'],
    score: 'lombaire_questionnaire.odi',
    objectifs: [
      'Augmenter le périmètre de marche (marche fractionnée, vélo)',
      'Diminuer la douleur des membres inférieurs (positions en flexion, éducation)',
      'Renforcer les muscles du tronc et des membres inférieurs',
      'Améliorer l\'équilibre et prévenir les chutes',
      'Maintenir une activité physique régulière et l\'autonomie',
    ],
    techniques: ['reentrainement', 'renforcement', 'education', 'equilibre', 'marche', 'autoreeducation'],
  }),
];
