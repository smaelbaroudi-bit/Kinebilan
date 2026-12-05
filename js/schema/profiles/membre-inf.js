// Profils cliniques V1.1 — membre inférieur (hanche, genou, cheville-pied). Format : voir membre-sup.js.

const OBS_POSTOP = ['observation.cicatrice', 'observation.oedeme'];
const AIDES = 'fonctionnel.aides';
const PERIMETRE = 'fonctionnel.perimetre_marche';

const p = articulation => (id, label, shortLabel, def) => ({ id, articulation, label, shortLabel, essentiel: [], ...def });

const ha = p('hanche');
const ge = p('genou');
const ch = p('cheville_pied');

export const PROFILS_MEMBRE_INF = [
  // ------------------------------------------------------------------ Hanche
  ha('hanche_coxarthrose', 'Coxarthrose', 'Coxarthrose', {
    interrogatoire: ['hanche_interrogatoire.localisation', 'hanche_interrogatoire.projet_chir', 'hanche_interrogatoire.infiltrations'],
    essentiel: [PERIMETRE, AIDES],
    examen: [
      'hanche_amplitudes.passives:flexion,extension,abduction,ri', 'hanche_amplitudes.flessum',
      'hanche_musculaire.testing:moyen_fessier,grand_fessier,quadriceps',
      'hanche_tests.tests:trendelenburg,faber',
    ],
    score: 'hanche_questionnaire.lequesne',
    objectifs: [
      'Diminuer la douleur et la gêne fonctionnelle',
      'Entretenir les amplitudes (extension, rotation médiale, abduction)',
      'Renforcer les abducteurs et extenseurs de hanche',
      'Améliorer le périmètre et la qualité de la marche',
      'Encourager une activité physique régulière et adaptée (éducation, contrôle du poids)',
    ],
    techniques: ['education', 'renforcement', 'etirements', 'marche', 'autoreeducation', 'balneo'],
  }),
  ha('hanche_pth', 'Prothèse totale de hanche', 'PTH', {
    interrogatoire: ['hanche_interrogatoire.voie_abord', 'hanche_interrogatoire.appui', 'hanche_interrogatoire.precautions',
      'hanche_interrogatoire.suites'],
    essentiel: [AIDES, ...OBS_POSTOP],
    examen: [
      'hanche_amplitudes.passives:flexion,extension,abduction',
      'hanche_musculaire.testing:moyen_fessier,quadriceps,psoas',
      'hanche_tests.tests:trendelenburg', 'hanche_tests.longueur_mi_g', 'hanche_tests.longueur_mi_d',
    ],
    score: 'hanche_questionnaire.lequesne',
    objectifs: [
      'Respecter les précautions post-opératoires et prévenir la luxation',
      'Contrôler la douleur et l\'œdème',
      'Récupérer les amplitudes utiles (flexion, abduction, extension)',
      'Renforcer le moyen fessier et le quadriceps',
      'Sevrer progressivement les aides à la marche',
      'Retrouver l\'autonomie (escaliers, transferts, voiture)',
    ],
    techniques: ['renforcement', 'marche', 'education', 'therapie_manuelle', 'equilibre', 'autoreeducation'],
  }),
  ha('hanche_laterale', 'Douleur latérale de hanche (tendinopathie glutéale)', 'Tendinopathie glutéale', {
    interrogatoire: ['hanche_interrogatoire.localisation', 'hanche_interrogatoire.decubitus_lateral', 'hanche_interrogatoire.posture_hanchee',
      'hanche_interrogatoire.infiltrations'],
    examen: [
      'hanche_amplitudes.passives:flexion,adduction',
      'hanche_musculaire.testing:moyen_fessier,grand_fessier', 'hanche_musculaire.pont_unipodal_g', 'hanche_musculaire.pont_unipodal_d',
      'hanche_tests.tests:appui_tendineux,trendelenburg,ober',
    ],
    score: 'hanche_questionnaire.lequesne',
    objectifs: [
      'Diminuer la douleur trochantérienne (gestion de la charge, éviter les positions de compression)',
      'Renforcer progressivement les abducteurs de hanche',
      'Améliorer le contrôle du bassin en appui unipodal',
      'Reprendre la marche prolongée et les escaliers sans douleur',
      'Informer sur les postures à éviter (jambes croisées, hanché, couché sur le côté douloureux)',
    ],
    techniques: ['education', 'renforcement', 'autoreeducation'],
  }),
  ha('hanche_cfa', 'Conflit fémoro-acétabulaire', 'Conflit fémoro-acétabulaire', {
    interrogatoire: ['hanche_interrogatoire.localisation', 'hanche_interrogatoire.blocages', 'hanche_interrogatoire.sport_flexion'],
    examen: [
      'hanche_amplitudes.passives:flexion,ri,re',
      'hanche_musculaire.testing:moyen_fessier,grand_fessier,psoas',
      'hanche_tests.tests:fadir,faber,scour',
    ],
    score: 'hanche_questionnaire.lequesne',
    objectifs: [
      'Diminuer la douleur inguinale',
      'Adapter les activités en flexion-rotation (éducation)',
      'Améliorer le contrôle moteur lombo-pelvien et la force des muscles de hanche',
      'Entretenir les amplitudes sans reproduire le conflit',
      'Reprendre progressivement le sport',
    ],
    techniques: ['education', 'renforcement', 'proprioception', 'autoreeducation', 'therapie_manuelle'],
  }),

  // ------------------------------------------------------------------ Genou
  ge('genou_gonarthrose', 'Gonarthrose', 'Gonarthrose', {
    interrogatoire: ['genou_interrogatoire.epanchements', 'genou_interrogatoire.derobements', 'genou_interrogatoire.projet_chir',
      'genou_interrogatoire.infiltrations'],
    essentiel: [PERIMETRE, AIDES],
    examen: [
      'genou_amplitudes.amplitudes:flexion,flessum', 'genou_amplitudes.perim_rotule_g', 'genou_amplitudes.perim_rotule_d',
      'genou_musculaire.testing:quadriceps,ischios,moyen_fessier', 'genou_musculaire.quad_lag',
      'genou_tests.epanchement:choc_rotulien,rabot', 'genou_tests.menisques:interligne',
    ],
    score: 'genou_questionnaire.lequesne',
    objectifs: [
      'Diminuer la douleur et la gêne fonctionnelle',
      'Récupérer ou entretenir l\'extension complète et la flexion',
      'Renforcer le quadriceps et les muscles de la hanche',
      'Améliorer la marche (périmètre, escaliers)',
      'Encourager une activité physique régulière et le contrôle du poids (éducation)',
    ],
    techniques: ['education', 'renforcement', 'marche', 'autoreeducation', 'balneo', 'physiotherapie'],
  }),
  ge('genou_ptg', 'Prothèse totale de genou', 'PTG', {
    interrogatoire: ['genou_interrogatoire.appui', 'genou_interrogatoire.attelle', 'genou_interrogatoire.suites'],
    essentiel: [AIDES, ...OBS_POSTOP],
    examen: [
      'genou_amplitudes.amplitudes:flexion,flessum', 'genou_amplitudes.perim_rotule_g', 'genou_amplitudes.perim_rotule_d',
      'genou_musculaire.testing:quadriceps,ischios', 'genou_musculaire.quad_lag',
    ],
    score: 'genou_questionnaire.lequesne',
    objectifs: [
      'Contrôler la douleur et l\'œdème',
      'Obtenir l\'extension complète et une flexion fonctionnelle (≥ 90° puis ≥ 110°)',
      'Restaurer le verrouillage actif du quadriceps',
      'Sevrer les aides à la marche et retrouver les escaliers',
      'Retrouver l\'autonomie dans les activités quotidiennes',
    ],
    techniques: ['therapie_manuelle', 'renforcement', 'drainage', 'physiotherapie', 'marche', 'autoreeducation'],
  }),
  ge('genou_lca', 'Entorse du genou / ligamentoplastie du LCA', 'LCA', {
    interrogatoire: ['genou_interrogatoire.lca_statut', 'genou_interrogatoire.greffe', 'genou_interrogatoire.gestes_associes',
      'genou_interrogatoire.appui', 'genou_interrogatoire.sport_pivot'],
    essentiel: [...OBS_POSTOP],
    examen: [
      'genou_amplitudes.amplitudes:flexion,flessum', 'genou_amplitudes.perim_sus15_g', 'genou_amplitudes.perim_sus15_d',
      'genou_musculaire.testing:quadriceps,ischios', 'genou_musculaire.quad_lag',
      'genou_tests.epanchement:choc_rotulien', 'genou_tests.ligaments:lachman,ressaut', 'genou_tests.laxite_ant',
    ],
    score: 'genou_questionnaire.lysholm',
    objectifs: [
      'Contrôler l\'épanchement et la douleur',
      'Récupérer l\'extension complète et la flexion',
      'Restaurer la force du quadriceps et des ischio-jambiers (symétrie ≥ 90 %)',
      'Rééduquer le contrôle neuromusculaire et la proprioception',
      'Reprendre la course puis le sport sur critères objectifs (tests de saut)',
    ],
    techniques: ['renforcement', 'proprioception', 'therapie_manuelle', 'physiotherapie', 'autoreeducation', 'education'],
  }),
  ge('genou_menisque', 'Lésion méniscale', 'Ménisque', {
    interrogatoire: ['genou_interrogatoire.blocages', 'genou_interrogatoire.epanchements', 'genou_interrogatoire.menisque_statut',
      'genou_interrogatoire.appui'],
    examen: [
      'genou_amplitudes.amplitudes:flexion,flessum',
      'genou_musculaire.testing:quadriceps,ischios',
      'genou_tests.epanchement:balayage', 'genou_tests.menisques:mcmurray,thessaly,interligne',
    ],
    score: 'genou_questionnaire.lysholm',
    objectifs: [
      'Contrôler la douleur et l\'épanchement',
      'Récupérer des amplitudes complètes (en respectant le protocole en cas de suture)',
      'Renforcer le quadriceps et les ischio-jambiers',
      'Améliorer le contrôle neuromusculaire du membre inférieur',
      'Reprendre progressivement les activités en charge et le sport',
    ],
    techniques: ['renforcement', 'proprioception', 'physiotherapie', 'autoreeducation', 'education'],
  }),
  ge('genou_femoro_patellaire', 'Syndrome douloureux fémoro-patellaire', 'Fémoro-patellaire', {
    interrogatoire: ['genou_interrogatoire.luxation_rotule', 'genou_interrogatoire.charge_recente', 'genou_interrogatoire.derobements'],
    examen: [
      'genou_amplitudes.amplitudes:flexion',
      'genou_musculaire.testing:quadriceps,vaste_medial,moyen_fessier',
      'genou_tests.epanchement:rabot,smillie,clarke',
    ],
    score: 'genou_questionnaire.lysholm',
    objectifs: [
      'Diminuer la douleur antérieure du genou (gestion de la charge)',
      'Renforcer le quadriceps et les muscles de la hanche',
      'Améliorer le contrôle dynamique du genou (valgus dynamique)',
      'Reprendre escaliers, accroupissement et course sans douleur',
      'Rendre le patient autonome dans son programme d\'exercices',
    ],
    techniques: ['renforcement', 'education', 'proprioception', 'etirements', 'autoreeducation'],
  }),
  ge('genou_tendinopathie_patellaire', 'Tendinopathie patellaire', 'Tendinopathie patellaire', {
    interrogatoire: ['genou_interrogatoire.charge_recente', 'genou_interrogatoire.sport_saut', 'genou_interrogatoire.douleur_effort',
      'genou_interrogatoire.infiltrations'],
    essentiel: ['observation.palpation'],
    // Pas de test de provocation dédié dans le schéma : palpation du tendon (observation) et testing.
    examen: [
      'genou_amplitudes.amplitudes:flexion', 'genou_amplitudes.talon_fesse_*',
      'genou_musculaire.testing:quadriceps,triceps_sural', 'genou_musculaire.hop',
    ],
    score: 'genou_questionnaire.lysholm',
    objectifs: [
      'Diminuer la douleur tendineuse en adaptant la charge',
      'Renforcer progressivement le tendon (isométrique, lent et lourd, puis pliométrie)',
      'Améliorer la souplesse du quadriceps et du triceps sural',
      'Reprendre les sauts et le sport avec une douleur tolérable (≤ 3/10)',
      'Prévenir les récidives (planification de l\'entraînement)',
    ],
    techniques: ['renforcement', 'education', 'etirements', 'autoreeducation'],
  }),

  // ------------------------------------------------------------------ Cheville-pied
  ch('cheville_entorse', 'Entorse latérale de cheville', 'Entorse latérale', {
    interrogatoire: ['cheville_pied_interrogatoire.craquement', 'cheville_pied_interrogatoire.appui_immediat',
      'cheville_pied_interrogatoire.nb_entorses', 'cheville_pied_interrogatoire.contention'],
    essentiel: ['observation.oedeme'],
    examen: [
      'cheville_tests.ottawa',
      'cheville_amplitudes.amplitudes:flexion_dorsale,flexion_plantaire,inversion',
      'cheville_musculaire.testing:fibulaires,triceps_sural', 'cheville_musculaire.unipodal_g', 'cheville_musculaire.unipodal_d',
      'cheville_tests.tests:tiroir_ant,talar_tilt,squeeze',
    ],
    score: 'cheville_questionnaire.cait',
    objectifs: [
      'Contrôler la douleur et l\'œdème',
      'Récupérer la flexion dorsale et une marche sans boiterie',
      'Renforcer les fibulaires et le triceps sural',
      'Restaurer la proprioception et l\'équilibre unipodal',
      'Reprendre le sport et prévenir la récidive (programme proprioceptif)',
    ],
    techniques: ['proprioception', 'renforcement', 'physiotherapie', 'drainage', 'education', 'autoreeducation'],
  }),
  ch('cheville_instabilite', 'Instabilité chronique de cheville', 'Instabilité chronique', {
    interrogatoire: ['cheville_pied_interrogatoire.nb_entorses', 'cheville_pied_interrogatoire.derobements',
      'cheville_pied_interrogatoire.contention'],
    examen: [
      'cheville_amplitudes.amplitudes:flexion_dorsale,inversion', 'cheville_amplitudes.lunge_*',
      'cheville_musculaire.testing:fibulaires', 'cheville_musculaire.unipodal_g', 'cheville_musculaire.unipodal_d',
      'cheville_musculaire.proprioception', 'cheville_tests.tests:tiroir_ant,talar_tilt',
    ],
    score: 'cheville_questionnaire.cait',
    objectifs: [
      'Restaurer le contrôle neuromusculaire et l\'équilibre unipodal',
      'Renforcer les éverseurs (fibulaires) et les muscles de la cheville',
      'Récupérer une flexion dorsale complète',
      'Reprendre le sport en sécurité, sur critères fonctionnels',
      'Prévenir les récidives (programme proprioceptif, contention si besoin)',
    ],
    techniques: ['proprioception', 'renforcement', 'equilibre', 'autoreeducation', 'education'],
  }),
  ch('cheville_achille', 'Tendinopathie d\'Achille', 'Tendinopathie d\'Achille', {
    interrogatoire: ['cheville_pied_interrogatoire.charge_recente', 'cheville_pied_interrogatoire.raideur_matinale',
      'cheville_pied_interrogatoire.localisation_achille', 'cheville_pied_interrogatoire.fluoroquinolones'],
    essentiel: ['observation.palpation'],
    examen: [
      'cheville_amplitudes.amplitudes:flexion_dorsale,flexion_dorsale_flechi',
      'cheville_musculaire.testing:triceps_sural', 'cheville_musculaire.heel_rise_g', 'cheville_musculaire.heel_rise_d',
      'cheville_tests.tests:thompson',
    ],
    score: null, // aucun questionnaire validé propre à la cheville / au tendon dans l'application (proposition : VISA-A, LEFS)
    objectifs: [
      'Diminuer la douleur en adaptant la charge (éducation)',
      'Renforcer progressivement le triceps sural (isométrique, excentrique, lent et lourd)',
      'Restaurer l\'endurance du mollet (montées sur pointe)',
      'Reprendre la course et les sauts avec une douleur tolérable',
      'Prévenir les récidives (planification de l\'entraînement, chaussage)',
    ],
    techniques: ['renforcement', 'education', 'autoreeducation', 'etirements'],
  }),
  ch('cheville_fracture', 'Fracture de cheville / suites d\'immobilisation', 'Fracture / post-immobilisation', {
    interrogatoire: ['cheville_pied_interrogatoire.fracture_type', 'cheville_pied_interrogatoire.traitement_trauma',
      'cheville_pied_interrogatoire.immobilisation_semaines', 'cheville_pied_interrogatoire.appui', 'cheville_pied_interrogatoire.consolidation'],
    essentiel: [AIDES, ...OBS_POSTOP],
    examen: [
      'cheville_amplitudes.amplitudes:flexion_dorsale,flexion_plantaire,inversion,eversion', 'cheville_amplitudes.lunge_*',
      'cheville_musculaire.testing:triceps_sural,tibial_ant,fibulaires',
    ],
    score: null, // proposition : Olerud-Molander / LEFS (non disponibles)
    objectifs: [
      'Contrôler l\'œdème et la douleur',
      'Récupérer les amplitudes, en priorité la flexion dorsale',
      'Reprendre l\'appui et sevrer les aides techniques',
      'Renforcer le triceps sural et les muscles de la cheville',
      'Restaurer l\'équilibre et une marche sans boiterie',
    ],
    techniques: ['therapie_manuelle', 'drainage', 'renforcement', 'marche', 'proprioception', 'autoreeducation'],
  }),
  ch('pied_fasciapathie', 'Fasciapathie plantaire', 'Fasciapathie plantaire', {
    interrogatoire: ['cheville_pied_interrogatoire.raideur_matinale', 'cheville_pied_interrogatoire.charge_recente',
      'cheville_pied_interrogatoire.semelles'],
    essentiel: ['observation.palpation'],
    examen: [
      'cheville_amplitudes.amplitudes:flexion_dorsale,flexion_dorsale_flechi,hallux_ext',
      'cheville_musculaire.heel_rise_*', 'cheville_tests.tests:windlass,tinel_tarsien', 'cheville_tests.statique',
    ],
    score: null, // proposition : FFI / LEFS (non disponibles)
    objectifs: [
      'Diminuer la douleur aux premiers pas',
      'Adapter la charge (station debout, course) et le chaussage',
      'Assouplir le triceps sural et l\'aponévrose plantaire',
      'Renforcer les muscles intrinsèques du pied et le triceps sural',
      'Reprendre la marche prolongée et la course sans douleur',
    ],
    techniques: ['education', 'etirements', 'renforcement', 'autoreeducation', 'therapie_manuelle'],
  }),
];
