// Profils cliniques V1.1 — « autres bilans » (gériatrie, neurologie, respiratoire, pelvi-périnéal, ATM).
// Pour ces modules, les questions et l'examen essentiels sont choisis parmi les champs EXISTANTS du module
// (pas de section d'interrogatoire dédiée). Format : voir membre-sup.js.

const p = articulation => (id, label, shortLabel, def) => ({ id, articulation, label, shortLabel, essentiel: [], ...def });

const ge = p('geriatrie');
const ne = p('neuro');
const re = p('respiratoire');
const pe = p('perineologie');
const at = p('atm');

const GC = 'geriatrie_chutes';
const GT = 'geriatrie_tests';

export const PROFILS_AUTRES = [
  // ------------------------------------------------------------------ Gériatrie
  ge('geriatrie_chuteur', 'Prévention des chutes / patient chuteur', 'Chuteur / prévention des chutes', {
    interrogatoire: [`${GC}.nb_chutes`, `${GC}.traumatisme`, `${GC}.peur_tomber`, `${GC}.facteurs`],
    essentiel: ['fonctionnel.aides', 'fonctionnel.autonomie'],
    examen: [`${GT}.tug`, `${GT}.unipodal_g`, `${GT}.unipodal_d`, `${GT}.sts5`, `${GT}.vitesse_protocole`, `${GT}.vitesse_marche`,
      `${GT}.double_tache`, `${GT}.releve_sol`],
    score: 'geriatrie_tinetti.tinetti',
    objectifs: [
      'Diminuer le risque de chute (équilibre, force des membres inférieurs)',
      'Améliorer la vitesse et la sécurité de la marche',
      'Apprendre à se relever du sol',
      'Adapter l\'environnement et les aides techniques',
      'Maintenir une activité physique régulière (programme à domicile)',
    ],
    techniques: ['equilibre', 'renforcement', 'marche', 'education', 'autoreeducation'],
  }),
  ge('geriatrie_post_chute', 'Syndrome post-chute / peur de tomber', 'Syndrome post-chute', {
    interrogatoire: [`${GC}.nb_chutes`, `${GC}.station_sol`, `${GC}.traumatisme`, `${GC}.peur_tomber`],
    essentiel: ['fonctionnel.aides'],
    examen: [`${GT}.releve_sol`, `${GT}.tug`, `${GT}.sts5`, `${GT}.romberg_yo`],
    score: `${GC}.fes`,
    objectifs: [
      'Restaurer la confiance et diminuer la peur de tomber',
      'Réapprendre à se relever du sol et à gérer une chute',
      'Reprendre la marche en sécurité, à l\'intérieur puis à l\'extérieur',
      'Renforcer les membres inférieurs et améliorer l\'équilibre',
      'Prévenir la perte d\'autonomie (aides techniques, téléassistance, entourage)',
    ],
    techniques: ['equilibre', 'marche', 'renforcement', 'education'],
  }),
  ge('geriatrie_deconditionnement', 'Déconditionnement / perte d\'autonomie', 'Déconditionnement', {
    interrogatoire: [`${GC}.nb_chutes`, `${GC}.peur_tomber`, `${GC}.facteurs`],
    essentiel: ['fonctionnel.autonomie', 'fonctionnel.aides', 'fonctionnel.perimetre_marche'],
    examen: [`${GT}.sts5`, `${GT}.sts5_impossible`, `${GT}.vitesse_protocole`, `${GT}.vitesse_marche`, `${GT}.tug`, `${GT}.releve_sol`],
    score: 'geriatrie_tinetti.tinetti',
    objectifs: [
      'Restaurer la force des membres inférieurs et l\'endurance',
      'Améliorer les transferts et la marche',
      'Retrouver l\'autonomie dans les activités quotidiennes',
      'Prévenir les chutes',
      'Mettre en place un programme d\'activité physique adapté',
    ],
    techniques: ['renforcement', 'reentrainement', 'marche', 'equilibre', 'autoreeducation'],
  }),

  // ------------------------------------------------------------------ Neurologie
  ne('neuro_avc', 'AVC / hémiplégie', 'AVC / hémiplégie', {
    interrogatoire: ['neuro_tonus.contexte', 'fonctionnel.troubles_equilibre', 'fonctionnel.autonomie'],
    examen: [
      'neuro_tonus.flech_coude_*', 'neuro_tonus.flech_poignet_*', 'neuro_tonus.triceps_sural_*',
      'neuro_motricite.testing:abd_epaule,flech_coude,ext_poignet,prehension,flech_hanche,ext_genou,releveurs',
      'neuro_sensibilite.sens_prof_ms', 'neuro_sensibilite.sens_prof_mi', 'neuro_sensibilite.cognition',
      'neuro_motricite.transferts', 'neuro_marche.fac', 'neuro_marche.aide', 'neuro_marche.vitesse_10m',
    ],
    score: 'neuro_equilibre.berg',
    objectifs: [
      'Favoriser la récupération motrice et la commande sélective',
      'Prévenir les complications (rétractions, spasticité gênante, épaule douloureuse)',
      'Améliorer les transferts et l\'équilibre assis puis debout',
      'Restaurer une marche sécurisée, avec ou sans aide',
      'Retrouver l\'autonomie dans les activités quotidiennes (implication de l\'entourage)',
    ],
    techniques: ['renforcement', 'equilibre', 'marche', 'etirements', 'proprioception', 'education'],
  }),
  ne('neuro_parkinson', 'Maladie de Parkinson', 'Parkinson', {
    interrogatoire: ['neuro_tonus.contexte', 'fonctionnel.troubles_equilibre', 'fonctionnel.aides'],
    examen: ['neuro_tonus.autres', 'neuro_motricite.transferts', 'neuro_marche.fac', 'neuro_marche.vitesse_10m', 'neuro_marche.description'],
    score: 'neuro_equilibre.berg',
    objectifs: [
      'Améliorer la marche (longueur du pas, demi-tours, indiçage)',
      'Prévenir les chutes (équilibre, stratégies de sécurité)',
      'Entretenir les amplitudes et la posture (lutte contre la flexion du tronc)',
      'Faciliter les transferts et les retournements',
      'Maintenir une activité physique régulière et soutenue',
    ],
    techniques: ['marche', 'equilibre', 'renforcement', 'etirements', 'education', 'autoreeducation'],
  }),
  ne('neuro_sep', 'Sclérose en plaques', 'SEP', {
    interrogatoire: ['neuro_tonus.contexte', 'fonctionnel.troubles_equilibre', 'fonctionnel.perimetre_marche'],
    examen: [
      'neuro_motricite.testing:flech_hanche,ext_genou,flech_genou,releveurs,flech_plantaires',
      'neuro_tonus.quadriceps_*', 'neuro_tonus.triceps_sural_*', 'neuro_sensibilite.sens_prof_mi',
      'neuro_sensibilite.signes:doigt_nez,talon_genou', 'neuro_marche.aide', 'neuro_marche.vitesse_10m',
    ],
    score: 'neuro_equilibre.berg',
    objectifs: [
      'Maintenir la force et l\'endurance en respectant la fatigue',
      'Améliorer l\'équilibre et la marche',
      'Limiter la spasticité gênante (étirements, postures)',
      'Préserver l\'autonomie dans les activités quotidiennes',
      'Éduquer à la gestion de la fatigue et de la chaleur',
    ],
    techniques: ['renforcement', 'equilibre', 'etirements', 'marche', 'reentrainement', 'education'],
  }),
  ne('neuro_peripherique', 'Atteinte nerveuse périphérique (paralysie, neuropathie)', 'Atteinte périphérique', {
    interrogatoire: ['neuro_tonus.contexte', 'fonctionnel.troubles_equilibre'],
    examen: ['neuro_motricite.testing', 'neuro_sensibilite.sens_sup_ms', 'neuro_sensibilite.sens_sup_mi', 'neuro_sensibilite.sens_desc',
      'neuro_marche.orthese'],
    score: null, // pas d'échelle dédiée : testing analytique et sensibilité font foi
    objectifs: [
      'Entretenir les amplitudes et prévenir les rétractions',
      'Stimuler la récupération motrice (renforcement adapté à la cotation)',
      'Rééduquer la sensibilité et protéger les zones hypoesthésiques',
      'Compenser le déficit (orthèse, aides techniques)',
      'Retrouver l\'autonomie dans les activités quotidiennes',
    ],
    techniques: ['renforcement', 'physiotherapie', 'etirements', 'proprioception', 'education'],
  }),

  // ------------------------------------------------------------------ Respiratoire
  re('respi_bpco', 'BPCO / réhabilitation respiratoire', 'BPCO / réhabilitation', {
    interrogatoire: ['respiratoire_constantes.pathologie', 'respiratoire_constantes.oxygene', 'respiratoire_dyspnee.mmrc'],
    examen: [
      'respiratoire_constantes.spo2_repos', 'respiratoire_constantes.fc_repos', 'respiratoire_constantes.fr',
      'respiratoire_dyspnee.borg_repos', 'respiratoire_6mwt.distance', 'respiratoire_6mwt.spo2_min', 'respiratoire_6mwt.fc_max',
      'respiratoire_6mwt.borg_fin',
    ],
    score: null, // mMRC (champ de l'interrogatoire) et test de marche de 6 minutes font office de critères
    objectifs: [
      'Réduire la dyspnée et améliorer la tolérance à l\'effort',
      'Réentraîner à l\'effort (endurance, renforcement des membres)',
      'Améliorer le désencombrement bronchique si nécessaire',
      'Éduquer (inhalateurs, signes d\'exacerbation, activité physique)',
      'Améliorer la qualité de vie et l\'autonomie',
    ],
    techniques: ['reentrainement', 'renforcement', 'respiratoire', 'education', 'autoreeducation'],
  }),
  re('respi_encombrement', 'Encombrement bronchique', 'Encombrement', {
    interrogatoire: ['respiratoire_constantes.pathologie', 'respiratoire_dyspnee.toux', 'respiratoire_dyspnee.expectorations'],
    examen: ['respiratoire_dyspnee.auscultation', 'respiratoire_dyspnee.encombrement', 'respiratoire_constantes.spo2_repos',
      'respiratoire_constantes.fr'],
    score: null,
    objectifs: [
      'Désencombrer les voies aériennes',
      'Rendre la toux efficace',
      'Surveiller les signes de gravité (SpO2, fréquence respiratoire, fièvre)',
      'Éduquer le patient et l\'entourage aux techniques de désencombrement',
      'Maintenir l\'activité physique',
    ],
    techniques: ['respiratoire', 'education', 'autoreeducation'],
  }),
  re('respi_deconditionnement', 'Déconditionnement à l\'effort (post-COVID, post-réanimation)', 'Déconditionnement / post-COVID', {
    interrogatoire: ['respiratoire_constantes.pathologie', 'respiratoire_dyspnee.mmrc', 'fonctionnel.autonomie'],
    examen: [
      'respiratoire_constantes.spo2_repos', 'respiratoire_constantes.fc_repos', 'respiratoire_6mwt.distance', 'respiratoire_6mwt.spo2_min',
      'respiratoire_6mwt.fc_max', 'respiratoire_6mwt.borg_fin', 'respiratoire_6mwt.borg_jambes',
    ],
    score: null,
    objectifs: [
      'Réentraîner progressivement à l\'effort en respectant la tolérance (fatigue, malaise après l\'effort)',
      'Améliorer la dyspnée et la ventilation',
      'Renforcer les muscles des membres',
      'Reprendre les activités quotidiennes et professionnelles',
      'Éduquer à la gestion de l\'énergie (fractionnement des activités)',
    ],
    techniques: ['reentrainement', 'renforcement', 'respiratoire', 'education'],
  }),

  // ------------------------------------------------------------------ Pelvi-périnéal
  pe('perineo_iue', 'Incontinence urinaire d\'effort', 'IU d\'effort', {
    interrogatoire: ['perineo_symptomes.drapeaux', 'perineo_symptomes.urinaires', 'perineo_symptomes.protections',
      'perineo_symptomes.fuites_jour', 'perineo_contexte.facteurs', 'perineo_obstetrique.parite'],
    examen: ['perineo_testing.consentement', 'perineo_testing.force', 'perineo_testing.endurance', 'perineo_testing.verrouillage'],
    score: 'perineo_questionnaire.iciq',
    objectifs: [
      'Diminuer ou supprimer les fuites à l\'effort',
      'Renforcer les muscles du plancher pelvien (force, endurance)',
      'Automatiser le verrouillage périnéal à l\'effort (toux, port de charges)',
      'Corriger les facteurs favorisants (constipation, poussées, toux, surpoids)',
      'Rendre autonome avec un programme d\'exercices à domicile',
    ],
    techniques: ['perineal', 'renforcement', 'education', 'autoreeducation'],
  }),
  pe('perineo_urgenturie', 'Urgenturie / incontinence mixte', 'Urgenturie / IU mixte', {
    interrogatoire: ['perineo_symptomes.drapeaux', 'perineo_symptomes.urinaires', 'perineo_symptomes.mictions_jour',
      'perineo_symptomes.nycturie', 'perineo_symptomes.boissons'],
    examen: ['perineo_testing.consentement', 'perineo_testing.force', 'perineo_testing.endurance', 'perineo_testing.relachement'],
    score: 'perineo_questionnaire.iciq',
    objectifs: [
      'Diminuer la fréquence des urgences et des fuites',
      'Rééduquer le comportement mictionnel (catalogue, apports hydriques)',
      'Apprendre à inhiber l\'urgence par la contraction périnéale',
      'Renforcer le plancher pelvien',
      'Rendre autonome avec un programme à domicile',
    ],
    techniques: ['perineal', 'education', 'autoreeducation', 'renforcement'],
  }),
  pe('perineo_post_partum', 'Rééducation du post-partum', 'Post-partum', {
    interrogatoire: ['perineo_symptomes.drapeaux', 'perineo_contexte.contexte', 'perineo_obstetrique.parite',
      'perineo_symptomes.urinaires', 'perineo_symptomes.anorectaux', 'perineo_symptomes.genitaux'],
    examen: ['perineo_testing.consentement', 'perineo_testing.cicatrice', 'perineo_testing.tonus', 'perineo_testing.force',
      'perineo_testing.verrouillage', 'perineo_testing.inversion'],
    score: 'perineo_questionnaire.iciq',
    objectifs: [
      'Prendre conscience du périnée et du verrouillage à l\'effort',
      'Renforcer le plancher pelvien (force, endurance)',
      'Traiter les fuites et les troubles ano-rectaux éventuels',
      'Assouplir la cicatrice périnéale si besoin',
      'Préparer la reprise progressive du sport (sans impact, puis avec impact)',
    ],
    techniques: ['perineal', 'education', 'renforcement', 'autoreeducation', 'massage'],
  }),
  pe('perineo_prostatectomie', 'Incontinence après prostatectomie', 'Post-prostatectomie', {
    interrogatoire: ['perineo_symptomes.drapeaux', 'perineo_contexte.contexte', 'perineo_symptomes.urinaires',
      'perineo_symptomes.protections', 'perineo_symptomes.fuites_jour'],
    examen: ['perineo_testing.consentement', 'perineo_testing.force', 'perineo_testing.endurance', 'perineo_testing.verrouillage',
      'perineo_testing.sphincter_anal'],
    score: 'perineo_questionnaire.iciq',
    objectifs: [
      'Diminuer les fuites urinaires et le nombre de protections',
      'Renforcer le sphincter strié et le plancher pelvien',
      'Automatiser le verrouillage à l\'effort (toux, lever, changement de position)',
      'Adapter les apports hydriques et les habitudes mictionnelles',
      'Rendre le patient autonome (programme à domicile)',
    ],
    techniques: ['perineal', 'education', 'renforcement', 'autoreeducation'],
  }),

  // ------------------------------------------------------------------ ATM
  at('atm_myogene', 'Dysfonction myogène de l\'ATM (myalgies, bruxisme)', 'Dysfonction myogène', {
    interrogatoire: ['atm_contexte.parafonctions', 'atm_contexte.stress', 'atm_contexte.cephalees'],
    examen: ['atm_mobilite.ouverture', 'atm_examen.palpation:masseter,temporal,pterygoidien_lat,pterygoidien_med'],
    score: null,
    objectifs: [
      'Diminuer les douleurs des muscles masticateurs',
      'Réduire les parafonctions (prise de conscience, position de repos mandibulaire)',
      'Retrouver une ouverture buccale indolore',
      'Gérer le stress et les facteurs aggravants (éducation)',
      'Rendre autonome (auto-massages, exercices)',
    ],
    techniques: ['education', 'massage', 'therapie_manuelle', 'autoreeducation'],
  }),
  at('atm_articulaire', 'Dysfonction articulaire de l\'ATM (bruits, blocages)', 'Dysfonction articulaire', {
    interrogatoire: ['atm_examen.blocage', 'atm_contexte.otologiques', 'atm_contexte.parafonctions'],
    examen: ['atm_mobilite.ouverture', 'atm_mobilite.trajectoire', 'atm_examen.bruits_g', 'atm_examen.bruits_d',
      'atm_examen.palpation:atm_lat,atm_post'],
    score: null,
    objectifs: [
      'Diminuer la douleur articulaire',
      'Améliorer le contrôle de la trajectoire d\'ouverture',
      'Réduire les contraintes articulaires (parafonctions, alimentation)',
      'Prévenir les blocages',
      'Rendre autonome (exercices de contrôle mandibulaire)',
    ],
    techniques: ['education', 'therapie_manuelle', 'proprioception', 'autoreeducation'],
  }),
  at('atm_limitation', 'Limitation d\'ouverture buccale', 'Limitation d\'ouverture', {
    interrogatoire: ['atm_examen.blocage', 'atm_contexte.parafonctions', 'atm_contexte.stress'],
    examen: ['atm_mobilite.ouverture', 'atm_mobilite.ouverture_passive', 'atm_mobilite.propulsion', 'atm_mobilite.diduction_g',
      'atm_mobilite.diduction_d', 'atm_mobilite.trajectoire'],
    score: null,
    objectifs: [
      'Augmenter l\'ouverture buccale (objectif ≥ 40 mm)',
      'Diminuer la douleur à l\'ouverture et à la mastication',
      'Restaurer une propulsion et des diductions symétriques',
      'Retrouver une alimentation normale',
      'Rendre autonome (auto-mobilisations quotidiennes)',
    ],
    techniques: ['therapie_manuelle', 'autoreeducation', 'education', 'massage'],
  }),
];
