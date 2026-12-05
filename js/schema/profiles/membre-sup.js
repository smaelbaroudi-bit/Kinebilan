// Profils cliniques V1.1 — membre supérieur (épaule, coude, poignet-main).
// Format : docs/ARCHITECTURE.md, section « V1.1 — Profils ». Références de champ :
//   'section.champ'               champ entier
//   'section.champ:a,b'           sous-ensemble (mouvements, muscles, tests)
//   'section.base_*'              paire de champs G/D (base_g / base_d) : seul le côté atteint est proposé
// Les objectifs et techniques sont des SUGGESTIONS que le praticien coche ou non.

const OBS_POSTOP = ['observation.cicatrice', 'observation.oedeme'];
const LAT = 'anamnese.lateralite';

const p = articulation => (id, label, shortLabel, def) => ({ id, articulation, label, shortLabel, essentiel: [], ...def });

const ep = p('epaule');
const co = p('coude');
const pm = p('poignet_main');

export const PROFILS_MEMBRE_SUP = [
  // ------------------------------------------------------------------ Épaule
  ep('epaule_tendinopathie', 'Tendinopathie de la coiffe / conflit sous-acromial', 'Tendinopathie / conflit', {
    interrogatoire: ['epaule_interrogatoire.nuit', 'epaule_interrogatoire.bras_leves', 'epaule_interrogatoire.infiltrations'],
    essentiel: [LAT],
    examen: [
      'epaule_amplitudes.actives:flexion,abduction,re1', 'epaule_amplitudes.ri_main_dos_*', 'epaule_amplitudes.arc_douloureux',
      'epaule_musculaire.testing:supra,infra,subscap',
      'epaule_tests.conflit:neer,hawkins', 'epaule_tests.coiffe:jobe,patte,belly_press',
    ],
    score: 'epaule_scores.quickdash',
    objectifs: [
      'Diminuer la douleur (EVA ≤ 3/10) et retrouver un sommeil sans réveil',
      'Récupérer une élévation active complète et indolore',
      'Renforcer la coiffe des rotateurs et les stabilisateurs de la scapula',
      'Reprendre progressivement les gestes bras levés (travail, sport)',
      'Rendre le patient autonome dans la gestion de la charge et l\'auto-rééducation',
    ],
    techniques: ['education', 'renforcement', 'therapie_manuelle', 'etirements', 'autoreeducation'],
  }),
  ep('epaule_rupture_coiffe', 'Rupture de la coiffe des rotateurs (traitement conservateur)', 'Rupture de coiffe', {
    interrogatoire: ['epaule_interrogatoire.perte_force', 'epaule_interrogatoire.nuit', 'epaule_interrogatoire.projet',
      'epaule_interrogatoire.infiltrations'],
    essentiel: [LAT],
    examen: [
      'epaule_amplitudes.actives:flexion,abduction,re1', 'epaule_amplitudes.passives:flexion,re1',
      'epaule_musculaire.testing:deltoide_ant,supra,infra,subscap',
      'epaule_tests.coiffe:jobe,re_lag,belly_press,clairon',
    ],
    score: 'epaule_scores.quickdash',
    objectifs: [
      'Soulager la douleur, en particulier nocturne',
      'Préserver ou récupérer les amplitudes passives',
      'Renforcer le deltoïde antérieur et les rotateurs restants (compensation)',
      'Retrouver une élévation active fonctionnelle (gestes au-dessus de l\'épaule)',
      'Informer le patient et préparer, si besoin, l\'avis chirurgical',
    ],
    techniques: ['education', 'renforcement', 'therapie_manuelle', 'autoreeducation'],
  }),
  ep('epaule_capsulite', 'Capsulite rétractile', 'Capsulite', {
    interrogatoire: ['epaule_interrogatoire.capsulite_phase', 'epaule_interrogatoire.capsulite_contexte', 'epaule_interrogatoire.nuit',
      'epaule_interrogatoire.infiltrations'],
    essentiel: [LAT],
    // Pas de test spécifique : la perte de rotation latérale passive (RL1) est le signe clé.
    examen: [
      'epaule_amplitudes.actives:flexion,abduction,re1', 'epaule_amplitudes.passives:flexion,abduction,re1,ri2',
      'epaule_amplitudes.ri_main_dos_*', 'epaule_musculaire.testing:deltoide_moy,infra',
    ],
    score: 'epaule_scores.quickdash',
    objectifs: [
      'Soulager la douleur sans forcer les amplitudes en phase douloureuse',
      'Expliquer l\'évolution naturelle et ses phases (éducation, réassurance)',
      'Récupérer progressivement les amplitudes passives (RL1 en priorité)',
      'Retrouver les gestes du quotidien (se coiffer, main dans le dos)',
      'Rendre le patient autonome avec un programme d\'auto-mobilisation pluriquotidien',
    ],
    techniques: ['education', 'therapie_manuelle', 'autoreeducation', 'physiotherapie', 'balneo'],
  }),
  ep('epaule_instabilite', 'Instabilité / luxation de l\'épaule', 'Instabilité', {
    interrogatoire: ['epaule_interrogatoire.nb_luxations', 'epaule_interrogatoire.age_premier_episode', 'epaule_interrogatoire.reduction',
      'epaule_interrogatoire.apprehension_vq', 'epaule_interrogatoire.sport_risque'],
    essentiel: [LAT],
    examen: [
      'epaule_amplitudes.actives:flexion,abduction,re1,re2',
      'epaule_musculaire.testing:subscap,infra,dentele,deltoide_moy',
      'epaule_tests.instabilite:apprehension,relocation,sulcus,tiroir_ant',
    ],
    score: 'epaule_scores.quickdash',
    objectifs: [
      'Restaurer la stabilité active (coiffe des rotateurs, stabilisateurs de la scapula)',
      'Améliorer le contrôle neuromusculaire en position d\'armé',
      'Supprimer l\'appréhension dans les gestes du quotidien',
      'Reprendre le sport progressivement, sur critères objectifs',
      'Prévenir les récidives (éducation, programme d\'entretien)',
    ],
    techniques: ['renforcement', 'proprioception', 'education', 'autoreeducation'],
  }),
  ep('epaule_postop', 'Épaule opérée (coiffe, prothèse, stabilisation)', 'Post-opératoire', {
    interrogatoire: ['epaule_interrogatoire.chir_type', 'epaule_interrogatoire.immobilisation', 'epaule_interrogatoire.immobilisation_semaines',
      'epaule_interrogatoire.mobilisation_autorisee'],
    essentiel: [LAT, ...OBS_POSTOP],
    // Tests de provocation non indiqués en phase de cicatrisation.
    examen: [
      'epaule_amplitudes.passives:flexion,abduction,re1,ri2', 'epaule_amplitudes.actives:flexion,abduction,re1',
      'epaule_amplitudes.non_recherche', 'epaule_musculaire.testing:deltoide_ant,deltoide_moy',
    ],
    score: 'epaule_scores.quickdash',
    objectifs: [
      'Protéger la réparation en respectant les consignes chirurgicales',
      'Contrôler la douleur et l\'inflammation post-opératoires',
      'Récupérer les amplitudes passives autorisées, puis actives',
      'Restaurer progressivement la force selon les délais de cicatrisation',
      'Retrouver l\'autonomie dans les activités quotidiennes, puis professionnelles',
    ],
    techniques: ['therapie_manuelle', 'physiotherapie', 'education', 'autoreeducation', 'renforcement'],
  }),
  ep('epaule_fracture', 'Fracture de l\'extrémité proximale de l\'humérus', 'Fracture humérus proximal', {
    interrogatoire: ['epaule_interrogatoire.traitement_trauma', 'epaule_interrogatoire.immobilisation_semaines',
      'epaule_interrogatoire.consolidation', 'epaule_interrogatoire.mobilisation_autorisee'],
    essentiel: [LAT, ...OBS_POSTOP],
    examen: [
      'epaule_amplitudes.passives:flexion,abduction,re1', 'epaule_amplitudes.actives:flexion,abduction,re1',
      'epaule_amplitudes.non_recherche', 'epaule_musculaire.testing:deltoide_ant,deltoide_moy',
    ],
    score: 'epaule_scores.quickdash',
    objectifs: [
      'Respecter les délais de consolidation et les consignes médicales',
      'Lutter contre la douleur, l\'œdème et l\'enraidissement',
      'Récupérer les amplitudes passives puis actives',
      'Renforcer progressivement le deltoïde et la coiffe',
      'Retrouver l\'autonomie (habillage, toilette) et prévenir une nouvelle chute',
    ],
    techniques: ['therapie_manuelle', 'physiotherapie', 'renforcement', 'autoreeducation', 'education'],
  }),

  // ------------------------------------------------------------------ Coude
  co('coude_epicondylalgie', 'Épicondylalgie latérale (tennis elbow)', 'Épicondylalgie latérale', {
    interrogatoire: ['coude_poignet_main_interrogatoire.gestes_repetes', 'coude_poignet_main_interrogatoire.infiltrations',
      'coude_poignet_main_interrogatoire.cervical_associe'],
    essentiel: [LAT],
    examen: [
      'cpm_amplitudes.coude:deficit_ext', 'cpm_amplitudes.poignet:flexion',
      'cpm_musculaire.jamar_g', 'cpm_musculaire.jamar_d', 'cpm_musculaire.testing:ext_poignet',
      'cpm_tests.coude:cozen,mill,maudsley',
    ],
    score: 'cpm_questionnaire.quickdash',
    objectifs: [
      'Diminuer la douleur épicondylienne à la préhension',
      'Adapter la charge (gestes, outils, ergonomie) et informer sur l\'évolution',
      'Restaurer une force de préhension indolore',
      'Renforcer progressivement les extenseurs du poignet',
      'Reprendre les activités professionnelles et sportives',
    ],
    techniques: ['education', 'renforcement', 'therapie_manuelle', 'autoreeducation'],
  }),
  co('coude_epitrochlealgie', 'Épicondylalgie médiale (épitrochléalgie)', 'Épitrochléalgie', {
    interrogatoire: ['coude_poignet_main_interrogatoire.gestes_repetes', 'coude_poignet_main_interrogatoire.infiltrations',
      'coude_poignet_main_interrogatoire.paresthesies_ulnaires'],
    essentiel: [LAT],
    examen: [
      'cpm_amplitudes.coude:deficit_ext', 'cpm_amplitudes.poignet:extension',
      'cpm_musculaire.jamar_g', 'cpm_musculaire.jamar_d', 'cpm_musculaire.testing:flech_poignet',
      'cpm_tests.coude:golfer,tinel_coude,flexion_coude,valgus',
    ],
    score: 'cpm_questionnaire.quickdash',
    objectifs: [
      'Diminuer la douleur épitrochléenne',
      'Adapter la charge (gestes répétés, lancer, outils)',
      'Restaurer la force des fléchisseurs-pronateurs et de la préhension',
      'Surveiller les signes d\'atteinte du nerf ulnaire',
      'Reprendre les activités professionnelles et sportives',
    ],
    techniques: ['education', 'renforcement', 'therapie_manuelle', 'autoreeducation'],
  }),
  co('coude_raideur', 'Raideur du coude post-traumatique / fracture', 'Raideur post-traumatique', {
    interrogatoire: ['coude_poignet_main_interrogatoire.traitement_trauma', 'coude_poignet_main_interrogatoire.immobilisation_semaines',
      'coude_poignet_main_interrogatoire.consolidation', 'coude_poignet_main_interrogatoire.mobilisation_autorisee'],
    essentiel: [LAT, ...OBS_POSTOP],
    examen: [
      'cpm_amplitudes.coude:flexion,deficit_ext,pronation,supination',
      'cpm_musculaire.testing:biceps,triceps', 'cpm_tests.coude:tinel_coude',
    ],
    score: 'cpm_questionnaire.quickdash',
    objectifs: [
      'Récupérer la flexion-extension et la prono-supination',
      'Contrôler la douleur et l\'œdème',
      'Atteindre l\'arc fonctionnel (flexion-extension 30–130°, pronation et supination 50°)',
      'Renforcer les fléchisseurs et extenseurs du coude',
      'Retrouver l\'usage du membre supérieur dans les activités quotidiennes',
    ],
    techniques: ['therapie_manuelle', 'autoreeducation', 'physiotherapie', 'renforcement', 'education'],
  }),

  // ------------------------------------------------------------------ Poignet-main
  pm('main_canal_carpien', 'Syndrome du canal carpien', 'Canal carpien', {
    interrogatoire: ['coude_poignet_main_interrogatoire.paresthesies_nocturnes', 'coude_poignet_main_interrogatoire.territoire',
      'coude_poignet_main_interrogatoire.maladresse', 'coude_poignet_main_interrogatoire.orthese'],
    essentiel: [LAT],
    examen: [
      'cpm_musculaire.pince_g', 'cpm_musculaire.pince_d', 'cpm_musculaire.testing:opposant',
      'cpm_tests.poignet_main:phalen,tinel_carpe,durkan', 'cpm_tests.sensibilite',
    ],
    score: 'cpm_questionnaire.quickdash',
    objectifs: [
      'Diminuer les paresthésies nocturnes (orthèse de repos, positions)',
      'Adapter les gestes et postures du poignet',
      'Préserver la force de pince et l\'opposition du pouce',
      'Favoriser le glissement des tendons et du nerf médian',
      'Surveiller l\'évolution sensitive et motrice (réorientation si déficit)',
    ],
    techniques: ['education', 'autoreeducation', 'therapie_manuelle'],
  }),
  pm('main_de_quervain', 'Ténosynovite de De Quervain', 'De Quervain', {
    interrogatoire: ['coude_poignet_main_interrogatoire.gestes_repetes', 'coude_poignet_main_interrogatoire.post_partum',
      'coude_poignet_main_interrogatoire.orthese', 'coude_poignet_main_interrogatoire.infiltrations'],
    essentiel: [LAT],
    examen: [
      'cpm_amplitudes.poignet:inc_radiale,inc_ulnaire', 'cpm_amplitudes.kapandji_*',
      'cpm_musculaire.pince_g', 'cpm_musculaire.pince_d', 'cpm_tests.poignet_main:finkelstein,grind',
    ],
    score: 'cpm_questionnaire.quickdash',
    objectifs: [
      'Diminuer la douleur de la styloïde radiale',
      'Mettre le pouce au repos relatif (orthèse, adaptation du portage et des gestes)',
      'Retrouver une préhension et une pince indolores',
      'Renforcer progressivement les muscles du pouce et du poignet',
      'Reprendre les activités quotidiennes et le portage',
    ],
    techniques: ['education', 'autoreeducation', 'physiotherapie', 'renforcement', 'massage'],
  }),
  pm('main_fracture_radius', 'Fracture du radius distal / suites d\'immobilisation', 'Fracture radius distal', {
    interrogatoire: ['coude_poignet_main_interrogatoire.traitement_trauma', 'coude_poignet_main_interrogatoire.immobilisation_semaines',
      'coude_poignet_main_interrogatoire.consolidation', 'coude_poignet_main_interrogatoire.sdrc'],
    essentiel: [LAT, ...OBS_POSTOP],
    examen: [
      'cpm_amplitudes.poignet:flexion,extension,inc_ulnaire', 'cpm_amplitudes.coude:pronation,supination', 'cpm_amplitudes.dpp_*',
      'cpm_musculaire.jamar_g', 'cpm_musculaire.jamar_d',
    ],
    score: 'cpm_questionnaire.quickdash',
    objectifs: [
      'Contrôler la douleur et l\'œdème',
      'Récupérer les amplitudes du poignet et la prono-supination',
      'Préserver ou récupérer la mobilité des doigts',
      'Restaurer la force de préhension',
      'Dépister et prévenir un syndrome douloureux régional complexe',
      'Retrouver l\'autonomie dans les activités quotidiennes',
    ],
    techniques: ['therapie_manuelle', 'drainage', 'autoreeducation', 'renforcement', 'physiotherapie', 'education'],
  }),
  pm('main_rhizarthrose', 'Rhizarthrose', 'Rhizarthrose', {
    interrogatoire: ['coude_poignet_main_interrogatoire.orthese', 'coude_poignet_main_interrogatoire.infiltrations',
      'coude_poignet_main_interrogatoire.atteinte_bilaterale'],
    essentiel: [LAT],
    examen: [
      'cpm_amplitudes.kapandji_*', 'cpm_musculaire.pince_g', 'cpm_musculaire.pince_d', 'cpm_musculaire.testing:opposant',
      'cpm_tests.poignet_main:grind,finkelstein',
    ],
    score: 'cpm_questionnaire.quickdash',
    objectifs: [
      'Diminuer la douleur à la pince',
      'Protéger l\'articulation trapézo-métacarpienne (orthèse, économie articulaire, aides techniques)',
      'Préserver l\'ouverture de la première commissure',
      'Renforcer les muscles stabilisateurs du pouce',
      'Maintenir l\'autonomie dans les gestes fins',
    ],
    techniques: ['education', 'autoreeducation', 'renforcement', 'physiotherapie'],
  }),
  pm('main_doigt', 'Doigt : entorse, lésion tendineuse', 'Doigt (entorse, tendon)', {
    interrogatoire: ['coude_poignet_main_interrogatoire.doigts_atteints', 'coude_poignet_main_interrogatoire.lesion_doigt',
      'coude_poignet_main_interrogatoire.protocole', 'coude_poignet_main_interrogatoire.immobilisation_semaines'],
    essentiel: [LAT, ...OBS_POSTOP],
    // Force de préhension non testée tant que le protocole tendineux la contre-indique.
    examen: ['cpm_amplitudes.doigts', 'cpm_amplitudes.dpp_*', 'cpm_musculaire.testing:fds,fdp,edc'],
    score: 'cpm_questionnaire.quickdash',
    objectifs: [
      'Protéger la réparation ou l\'entorse selon le protocole prescrit',
      'Contrôler l\'œdème du doigt',
      'Récupérer les amplitudes des articulations digitales (MCP, IPP, IPD)',
      'Limiter les adhérences tendineuses',
      'Retrouver une préhension fonctionnelle',
    ],
    techniques: ['therapie_manuelle', 'drainage', 'autoreeducation', 'education', 'renforcement'],
  }),
];
