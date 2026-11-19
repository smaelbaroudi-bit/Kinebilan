// Tronc commun du bilan diagnostic kinésithérapique (BDK).
// position 'start' : avant les modules ; position 'end' : après les modules.

import { opts, pairNumbers } from './helpers.js';

const prescription = {
  id: 'prescription',
  title: 'Prescription',
  position: 'start',
  fields: [
    { id: 'motif', type: 'textarea', label: 'Motif de prise en charge', rows: 2, required: true },
    { id: 'prescripteur', type: 'text', label: 'Prescripteur', placeholder: 'Dr …, spécialité' },
    { id: 'date_prescription', type: 'date', label: 'Date de prescription' },
    { id: 'nb_seances', type: 'number', label: 'Nombre de séances prescrites', min: 0, max: 200, step: 1 },
    { id: 'diagnostic_medical', type: 'textarea', label: 'Diagnostic médical', rows: 2 },
    { id: 'mention', type: 'checkboxes', label: 'Mentions de l\'ordonnance', options: opts([
      ['domicile', 'À domicile'], ['urgent', 'Urgent'], ['ald', 'ALD / affection longue durée'],
      ['at', 'Accident du travail / maladie professionnelle'], ['bilan', '« Bilan et rééducation » (BDK)'],
    ]) },
  ],
};

const anamnese = {
  id: 'anamnese',
  title: 'Anamnèse',
  position: 'start',
  fields: [
    { id: 'histoire', type: 'textarea', label: 'Histoire de la maladie', rows: 4 },
    { id: 'date_debut', type: 'date', label: 'Date de début / de l\'accident / de l\'intervention' },
    { id: 'mode_debut', type: 'radio', label: 'Mode de début', options: opts([
      ['brutal', 'Brutal / traumatique'], ['progressif', 'Progressif / insidieux'], ['postop', 'Post-opératoire'],
    ]) },
    { id: 'mecanisme', type: 'textarea', label: 'Mécanisme lésionnel / intervention réalisée', rows: 2 },
    { id: 'consignes_chir', type: 'textarea', label: 'Consignes chirurgicales (appui, amplitudes autorisées, attelle, délais)', rows: 2,
      showIf: { field: 'mode_debut', equals: 'postop' } },
    { id: 'traitements', type: 'textarea', label: 'Traitements en cours', rows: 2, placeholder: 'Antalgiques, AINS, anticoagulants, infiltrations…' },
    { id: 'examens', type: 'textarea', label: 'Examens complémentaires (imagerie, biologie, EMG…)', rows: 2 },
    { id: 'atcd_medicaux', type: 'textarea', label: 'Antécédents médicaux', rows: 2 },
    { id: 'atcd_chirurgicaux', type: 'textarea', label: 'Antécédents chirurgicaux et traumatiques', rows: 2 },
    { id: 'reeducation_ant', type: 'textarea', label: 'Rééducations antérieures', rows: 2 },
    { id: 'info_vie', type: 'info', text: 'Contexte de vie' },
    { id: 'profession', type: 'text', label: 'Profession / situation professionnelle' },
    { id: 'arret_travail', type: 'bool', label: 'Arrêt de travail en cours' },
    { id: 'activite_physique', type: 'textarea', label: 'Activités physiques et sportives (type, fréquence, niveau)', rows: 2 },
    { id: 'lateralite', type: 'radio', label: 'Latéralité', options: opts([['droitier', 'Droitier'], ['gaucher', 'Gaucher'], ['ambidextre', 'Ambidextre']]) },
    { id: 'aides_techniques', type: 'checkboxes', label: 'Aides techniques', options: opts([
      ['aucune', 'Aucune'], ['canne', 'Canne simple'], ['cannes_anglaises', 'Cannes anglaises'], ['deambulateur', 'Déambulateur'],
      ['fauteuil', 'Fauteuil roulant'], ['orthese', 'Orthèse / attelle'], ['semelles', 'Semelles orthopédiques'], ['autre', 'Autre'],
    ]) },
    { id: 'environnement', type: 'textarea', label: 'Environnement de vie (logement, étages, escaliers, entourage, aides à domicile)', rows: 2 },
  ],
};

const drapeaux = {
  id: 'drapeaux',
  title: 'Drapeaux rouges et jaunes',
  position: 'start',
  description: 'Dépistage des signes d\'alerte nécessitant un avis médical et des facteurs psychosociaux de chronicisation.',
  fields: [
    { id: 'rouges', type: 'checkboxes', label: 'Drapeaux rouges', options: opts([
      ['perte_poids', 'Perte de poids inexpliquée'],
      ['fievre', 'Fièvre, frissons, altération de l\'état général'],
      ['douleur_nocturne', 'Douleur nocturne non mécanique, permanente, insomniante'],
      ['atcd_cancer', 'Antécédent de cancer'],
      ['sphincteriens', 'Troubles sphinctériens / anesthésie en selle'],
      ['deficit_neuro', 'Déficit neurologique progressif ou étendu'],
      ['traumatisme', 'Traumatisme majeur ou chute de hauteur'],
      ['osteoporose', 'Ostéoporose / corticothérapie prolongée'],
      ['immunodepression', 'Immunodépression, toxicomanie IV'],
      ['age', 'Début des symptômes avant 20 ans ou après 55 ans'],
      ['thoracique', 'Douleur thoracique, dyspnée inexpliquée'],
      ['vasculaire', 'Signes vasculaires (TVP : mollet chaud, douloureux, œdème unilatéral)'],
      ['cervical', 'Signes vertébro-basilaires / myélopathie (vertiges, diplopie, dysarthrie, dysphagie, drop attacks, troubles de la marche)'],
    ]) },
    { id: 'conduite', type: 'textarea', label: 'Conduite tenue (réorientation, contact du médecin…)', rows: 2,
      showIf: { field: 'rouges', notEmpty: true } },
    { id: 'jaunes', type: 'checkboxes', label: 'Drapeaux jaunes (facteurs psychosociaux)', options: opts([
      ['kinesiophobie', 'Kinésiophobie / peur-évitement du mouvement'],
      ['catastrophisme', 'Catastrophisme'],
      ['croyances', 'Croyances erronées sur la douleur (« le mal = la lésion »)'],
      ['anxiete', 'Anxiété, humeur dépressive'],
      ['passivite', 'Attentes passives vis-à-vis des soins'],
      ['isolement', 'Isolement social, faible soutien'],
      ['travail', 'Insatisfaction / conflit au travail, litige'],
      ['arret_long', 'Arrêt de travail prolongé'],
    ]) },
    { id: 'jaunes_notes', type: 'textarea', label: 'Précisions sur les facteurs psychosociaux', rows: 2,
      showIf: { field: 'jaunes', notEmpty: true } },
  ],
};

const douleur = {
  id: 'douleur',
  title: 'Douleur',
  position: 'start',
  fields: [
    { id: 'eva_actuelle', type: 'eva', label: 'EVA actuelle', min: 0, max: 10 },
    { id: 'eva_min', type: 'eva', label: 'EVA minimale (24 h)', min: 0, max: 10 },
    { id: 'eva_max', type: 'eva', label: 'EVA maximale (24 h)', min: 0, max: 10 },
    { id: 'localisation', type: 'bodychart', label: 'Localisation des symptômes' },
    { id: 'type', type: 'checkboxes', label: 'Type de douleur', options: opts([
      ['mecanique', 'Mécanique (aggravée par l\'activité, calmée par le repos)'],
      ['inflammatoire', 'Inflammatoire (nocturne, dérouillage matinal > 30 min)'],
      ['neuropathique', 'Neuropathique (brûlure, décharges, fourmillements)'],
      ['nociplastique', 'Nociplastique / sensibilisation centrale'],
    ]) },
    { id: 'horaire', type: 'checkboxes', label: 'Horaire', options: opts([
      ['matin', 'Matinale'], ['journee', 'Diurne / à l\'effort'], ['soir', 'En fin de journée'],
      ['nuit', 'Nocturne'], ['permanente', 'Permanente'],
    ]) },
    { id: 'aggravants', type: 'textarea', label: 'Facteurs aggravants', rows: 2 },
    { id: 'soulageants', type: 'textarea', label: 'Facteurs soulageants', rows: 2 },
    { id: 'irradiations', type: 'textarea', label: 'Irradiations / paresthésies (trajet, topographie)', rows: 2 },
    { id: 'evolution', type: 'radio', label: 'Évolution récente', options: opts([
      ['amelioration', 'En amélioration'], ['stable', 'Stable'], ['aggravation', 'En aggravation'], ['fluctuante', 'Fluctuante'],
    ]) },
  ],
};

const observation = {
  id: 'observation',
  title: 'Observation et palpation',
  position: 'start',
  fields: [
    { id: 'morphostatique', type: 'textarea', label: 'Examen morphostatique (posture, attitude antalgique, déformations, appui)', rows: 3 },
    { id: 'trophicite', type: 'textarea', label: 'Trophicité (amyotrophie, hypertrophie)', rows: 2 },
    { id: 'cicatrice', type: 'bool', label: 'Cicatrice' },
    { id: 'cicatrice_desc', type: 'textarea', label: 'Cicatrice : aspect, adhérences, sensibilité', rows: 2,
      showIf: { field: 'cicatrice', equals: true } },
    { id: 'oedeme', type: 'bool', label: 'Œdème' },
    { id: 'oedeme_desc', type: 'text', label: 'Œdème : localisation, godet, consistance', showIf: { field: 'oedeme', equals: true } },
    { id: 'perim1_site', type: 'text', label: 'Périmètre 1 — repère', placeholder: 'ex. interligne articulaire, malléoles…',
      showIf: { field: 'oedeme', equals: true } },
    ...pairNumbers('perim1', 'Périmètre 1', { unit: 'cm', min: 0, max: 150, step: 0.5, better: 'lower', indicatorLabelFrom: 'perim1_site', showIf: { field: 'oedeme', equals: true } }),
    { id: 'perim2_site', type: 'text', label: 'Périmètre 2 — repère', showIf: { field: 'oedeme', equals: true } },
    ...pairNumbers('perim2', 'Périmètre 2', { unit: 'cm', min: 0, max: 150, step: 0.5, better: 'lower', indicatorLabelFrom: 'perim2_site', showIf: { field: 'oedeme', equals: true } }),
    { id: 'peau', type: 'checkboxes', label: 'État cutané', options: opts([
      ['normal', 'Normal'], ['rougeur', 'Rougeur'], ['chaleur', 'Chaleur locale'], ['hematome', 'Hématome / ecchymose'],
      ['plaie', 'Plaie'], ['escarre', 'Escarre / rougeur d\'appui'], ['seche', 'Peau sèche / fragile'], ['troubles_vaso', 'Troubles vasomoteurs'],
    ]) },
    { id: 'palpation', type: 'textarea', label: 'Palpation (points douloureux, contractures, chaleur)', rows: 2 },
  ],
};

const fonctionnel = {
  id: 'fonctionnel',
  title: 'Bilan fonctionnel',
  position: 'start',
  fields: [
    { id: 'limitations', type: 'textarea', label: 'Limitations d\'activités (AVQ, transferts, habillage, toilette, préhension…)', rows: 3 },
    { id: 'restrictions', type: 'textarea', label: 'Restrictions de participation (travail, loisirs, sport, vie sociale)', rows: 2 },
    { id: 'perimetre_marche', type: 'number', label: 'Périmètre de marche', unit: 'm', min: 0, max: 50000, step: 10, better: 'higher' },
    { id: 'marche', type: 'textarea', label: 'Qualité de la marche (boiterie, esquive, aide)', rows: 2 },
    { id: 'escaliers', type: 'radio', label: 'Escaliers', options: opts([
      ['normal', 'Alternés sans aide'], ['rampe', 'Alternés avec rampe'], ['marche_par_marche', 'Marche par marche'], ['impossible', 'Impossibles'],
    ]) },
    { id: 'aides', type: 'checkboxes', label: 'Aides techniques utilisées', options: opts([
      ['aucune', 'Aucune'], ['canne', 'Canne simple'], ['cannes_anglaises', 'Cannes anglaises'], ['deambulateur', 'Déambulateur'],
      ['fauteuil', 'Fauteuil roulant'], ['autre', 'Autre'],
    ]) },
    { id: 'autonomie', type: 'radio', label: 'Autonomie globale', options: opts([
      ['autonome', 'Autonome'], ['partielle', 'Aide partielle'], ['dependant', 'Dépendant'],
    ]) },
  ],
};

const diagnostic_kine = {
  id: 'diagnostic_kine',
  title: 'Diagnostic kinésithérapique',
  position: 'end',
  description: 'Synthèse selon la CIF : déficiences, limitations d\'activités, restrictions de participation.',
  fields: [
    { id: 'deficiences', type: 'textarea', label: 'Déficiences (structures et fonctions)', rows: 3 },
    { id: 'limitations', type: 'textarea', label: 'Limitations d\'activités', rows: 2 },
    { id: 'restrictions', type: 'textarea', label: 'Restrictions de participation', rows: 2 },
    { id: 'facteurs', type: 'textarea', label: 'Facteurs personnels et environnementaux (favorisants / limitants)', rows: 2 },
    { id: 'hypotheses', type: 'textarea', label: 'Hypothèses diagnostiques kinésithérapiques', rows: 3 },
    { id: 'pronostic', type: 'textarea', label: 'Pronostic / éléments prédictifs', rows: 2 },
  ],
};

const objectifs = {
  id: 'objectifs',
  title: 'Objectifs',
  position: 'end',
  fields: [
    { id: 'patient', type: 'textarea', label: 'Objectifs et attentes du patient', rows: 2 },
    { id: 'court_terme', type: 'textarea', label: 'Objectifs thérapeutiques à court terme', rows: 3 },
    { id: 'long_terme', type: 'textarea', label: 'Objectifs thérapeutiques à moyen / long terme', rows: 3 },
  ],
};

const plan_traitement = {
  id: 'plan_traitement',
  title: 'Plan de traitement',
  position: 'end',
  fields: [
    { id: 'techniques', type: 'checkboxes', label: 'Techniques envisagées', options: opts([
      ['education', 'Éducation thérapeutique / conseils'],
      ['therapie_manuelle', 'Thérapie manuelle / mobilisations'],
      ['massage', 'Massage / techniques myotensives'],
      ['renforcement', 'Renforcement musculaire'],
      ['etirements', 'Étirements / assouplissements'],
      ['proprioception', 'Reprogrammation neuromotrice / proprioception'],
      ['equilibre', 'Travail de l\'équilibre / prévention des chutes'],
      ['marche', 'Rééducation de la marche'],
      ['reentrainement', 'Réentraînement à l\'effort'],
      ['respiratoire', 'Kinésithérapie respiratoire / désencombrement'],
      ['drainage', 'Drainage lymphatique / contention'],
      ['physiotherapie', 'Physiothérapie (électrothérapie, cryothérapie, thermothérapie)'],
      ['balneo', 'Balnéothérapie'],
      ['perineal', 'Rééducation périnéale (biofeedback, électrostimulation)'],
      ['autoreeducation', 'Programme d\'auto-rééducation'],
    ]) },
    { id: 'techniques_detail', type: 'textarea', label: 'Précisions sur les techniques', rows: 3 },
    { id: 'frequence', type: 'text', label: 'Fréquence des séances', placeholder: 'ex. 2 à 3 séances / semaine' },
    { id: 'nb_seances', type: 'number', label: 'Nombre de séances envisagées', min: 0, max: 200, step: 1 },
    { id: 'lieu', type: 'radio', label: 'Lieu', options: opts([['cabinet', 'Cabinet'], ['domicile', 'Domicile'], ['mixte', 'Cabinet et domicile']]) },
  ],
};

const conclusion = {
  id: 'conclusion',
  title: 'Conclusion',
  position: 'end',
  fields: [
    { id: 'conclusion', type: 'textarea', label: 'Conclusion / message au prescripteur', rows: 5 },
  ],
};

export const COMMON_SECTIONS = [
  prescription, anamnese, drapeaux, douleur, observation, fonctionnel,
  diagnostic_kine, objectifs, plan_traitement, conclusion,
];
