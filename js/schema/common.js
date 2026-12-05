// Tronc commun du bilan diagnostic kinésithérapique (BDK).
// position 'start' : avant les modules ; position 'end' : après les modules.
// pdfLabel (optionnel) : libellé court destiné au PDF quand `label` est long (aide à la saisie).
// Option `exclusive: true` (optionnel) sur une case à cocher : choix incompatible avec les autres
// (ex. « Aucun drapeau rouge retrouvé ») — le formulaire peut décocher les autres cases.
// V1.1 — Options filtrables (bilan adaptatif, js/schema/adaptive.js) : une option de `checkboxes` peut porter
// `zones: ['rachis', …]` et/ou `articulations: ['epaule', …]` (ids de js/schema/profiles/index.js). Le moteur ne
// propose alors l'option que pour ces orientations (plus les options déjà cochées). Option sans étiquette = toujours proposée.

import { opts, pairNumbers } from './helpers.js';

const prescription = {
  id: 'prescription',
  title: 'Prescription',
  position: 'start',
  fields: [
    { id: 'acces_direct', type: 'bool', label: 'Accès direct (sans prescription médicale)', pdfLabel: 'Accès direct',
      help: 'Accès direct sans prescription (loi Rist du 19 mai 2023, exercice coordonné) : nombre de séances limité, compte rendu adressé au médecin traitant.' },
    { id: 'motifs', type: 'checkboxes', label: 'Motif(s) de consultation', pdfLabel: 'Motifs', options: opts([
      ['douleur', 'Douleur'], ['raideur', 'Raideur / perte de mobilité'], ['faiblesse', 'Faiblesse / perte de force'],
      ['instabilite', 'Instabilité / dérobements'], ['postop', 'Rééducation post-opératoire'],
      ['post_trauma', 'Suites de traumatisme / fracture / immobilisation'], ['fonction', 'Difficultés fonctionnelles / perte d\'autonomie'],
      ['chutes', 'Chutes / troubles de l\'équilibre'], ['neuro', 'Déficit neurologique'], ['respiratoire', 'Essoufflement / encombrement'],
      ['pelvi', 'Troubles pelvi-périnéaux (fuites, post-partum…)'], ['reprise', 'Reprise du sport / du travail'],
      ['prevention', 'Prévention / entretien'], ['autre', 'Autre'],
    ]) },
    { id: 'motif', type: 'textarea', label: 'Motif de prise en charge (précisions)', pdfLabel: 'Motif de prise en charge', rows: 2 },
    { id: 'prescripteur', type: 'text', label: 'Prescripteur', placeholder: 'Dr …, spécialité' },
    { id: 'medecin_traitant', type: 'text', label: 'Médecin traitant', placeholder: 'Dr …, commune' },
    { id: 'date_prescription', type: 'date', label: 'Date de prescription' },
    { id: 'nb_seances', type: 'number', label: 'Nombre de séances prescrites', min: 0, max: 200, step: 1 },
    { id: 'diagnostic_medical', type: 'textarea', label: 'Diagnostic médical', rows: 2 },
    { id: 'mention', type: 'checkboxes', label: 'Mentions de l\'ordonnance', options: opts([
      ['domicile', 'À domicile'], ['urgent', 'Urgent'], ['ald', 'ALD / affection longue durée'],
      ['at', 'Accident du travail / maladie professionnelle'], ['bilan', '« Bilan et rééducation » (BDK)'],
    ]) },
  ],
};

// Bilans intermédiaire et final : « Traitement déjà effectué » (fiche de synthèse HAS) et éléments
// « enrichis au fil du traitement » (NGAP). Les moyens mis en œuvre (individuel / en groupe, lieu,
// balnéothérapie, techniques) ont une seule source : la section « Plan de traitement » (protocole).
const suivi = {
  id: 'suivi',
  title: 'Traitement effectué et évolution',
  position: 'start',
  bilanTypes: ['intermediaire', 'final'], // section absente des bilans initiaux
  description: 'À remplir pour les bilans intermédiaire et final. Les moyens mis en œuvre (individuel / en groupe, lieu, techniques) se renseignent dans le Plan de traitement.',
  fields: [
    { id: 'nb_seances_effectuees', type: 'number', label: 'Nombre de séances effectuées', pdfLabel: 'Séances effectuées', min: 0, max: 500, step: 1 },
    { id: 'date_point', type: 'date', label: 'À la date du' },
    { id: 'evolution_inattendue', type: 'checkboxes', label: 'Signes évoquant une évolution inattendue', pdfLabel: 'Évolution inattendue', options: [
      { value: 'aucun', label: 'Aucun signe d\'évolution inattendue', exclusive: true },
      ...opts([
        ['fievre', 'Fièvre'],
        ['douleur', 'Réapparition ou augmentation de la douleur'],
        ['inflammation', 'Réaction inflammatoire'],
        ['amplitudes', 'Stagnation ou régression des amplitudes articulaires'],
        ['paralysie', 'Sidération ou paralysie'],
        ['sensitif', 'Atteinte sensitive'],
        ['instabilite', 'Instabilité articulaire ou prothétique'],
      ]),
    ] },
    { id: 'evolution_precision', type: 'textarea', label: 'Précisions (localisation de la paralysie, de l\'atteinte sensitive, conduite tenue…)',
      pdfLabel: 'Précisions', rows: 2, showIf: { field: 'evolution_inattendue', notEmpty: true } },
    { id: 'evenements', type: 'textarea', label: 'Événements ayant justifié une modification ou l\'interruption du traitement', pdfLabel: 'Événements', rows: 2 },
    { id: 'resultats', type: 'textarea', label: 'Résultats obtenus, en termes anatomiques et fonctionnels, par rapport à l\'objectif initial',
      pdfLabel: 'Résultats obtenus', rows: 3 },
  ],
};

const anamnese = {
  id: 'anamnese',
  title: 'Anamnèse',
  position: 'start',
  fields: [
    { id: 'histoire', type: 'textarea', label: 'Histoire de la maladie', rows: 4 },
    { id: 'date_debut', type: 'date', label: 'Date de début / de l\'accident / de l\'intervention', pdfLabel: 'Date de début' },
    { id: 'mode_debut', type: 'radio', label: 'Mode de début', options: opts([
      ['brutal', 'Brutal / traumatique'], ['progressif', 'Progressif / insidieux'], ['postop', 'Post-opératoire'],
    ]) },
    { id: 'anciennete', type: 'radio', label: 'Ancienneté des symptômes', pdfLabel: 'Ancienneté', options: opts([
      ['aigu', 'Moins de 6 semaines (aiguë)'], ['subaigu', '6 semaines à 3 mois (subaiguë)'], ['chronique', 'Plus de 3 mois (chronique)'],
    ]) },
    { id: 'mecanisme', type: 'textarea', label: 'Mécanisme lésionnel / intervention réalisée', pdfLabel: 'Mécanisme / intervention', rows: 2 },
    { id: 'consignes_chir', type: 'textarea', label: 'Consignes chirurgicales (appui, amplitudes autorisées, attelle, délais)', pdfLabel: 'Consignes chirurgicales', rows: 2,
      showIf: { field: 'mode_debut', equals: 'postop' } },
    { id: 'traitements', type: 'textarea', label: 'Traitements en cours', rows: 2, placeholder: 'Antalgiques, AINS, anticoagulants, infiltrations…' },
    { id: 'examens', type: 'textarea', label: 'Examens complémentaires (imagerie, biologie, EMG…)', pdfLabel: 'Examens complémentaires', rows: 2 },
    { id: 'antecedents', type: 'checkboxes', label: 'Antécédents et terrain', pdfLabel: 'Antécédents (terrain)', options: [
      { value: 'aucun', label: 'Aucun antécédent notable', exclusive: true },
      ...opts([
        ['cardiopathie', 'Cardiopathie / insuffisance cardiaque'], ['hta', 'Hypertension artérielle'], ['diabete', 'Diabète'],
        ['osteoporose', 'Ostéoporose'], ['cancer', 'Cancer (en cours ou antécédent)'], ['anticoagulants', 'Anticoagulants / antiagrégants'],
        ['corticoides', 'Corticothérapie prolongée'], ['thrombose', 'Antécédent de phlébite / embolie pulmonaire'],
        ['respiratoire', 'Pathologie respiratoire chronique (asthme, BPCO)'], ['neuro', 'Pathologie neurologique'],
        ['rhumatisme', 'Rhumatisme inflammatoire'], ['dysthyroidie', 'Dysthyroïdie'], ['obesite', 'Surpoids / obésité'],
        ['tabac', 'Tabagisme'], ['chirurgie_zone', 'Chirurgie antérieure de la zone'], ['autre', 'Autre (préciser ci-dessous)'],
      ]),
    ] },
    { id: 'atcd_medicaux', type: 'textarea', label: 'Antécédents médicaux', rows: 2 },
    { id: 'atcd_chirurgicaux', type: 'textarea', label: 'Antécédents chirurgicaux et traumatiques', pdfLabel: 'Antécédents chirurgicaux', rows: 2 },
    { id: 'reeducation_ant', type: 'textarea', label: 'Rééducations antérieures', rows: 2 },
    { id: 'info_vie', type: 'info', text: 'Contexte de vie' },
    { id: 'profession', type: 'text', label: 'Profession / situation professionnelle', pdfLabel: 'Profession' },
    { id: 'arret_travail', type: 'bool', label: 'Arrêt de travail en cours' },
    { id: 'arret_sport', type: 'bool', label: 'Activité sportive interrompue ou réduite', pdfLabel: 'Sport interrompu / réduit' },
    { id: 'activite_physique', type: 'textarea', label: 'Activités physiques et sportives (type, fréquence, niveau)', pdfLabel: 'Activités sportives', rows: 2 },
    { id: 'loisirs', type: 'text', label: 'Loisirs' },
    { id: 'lateralite', type: 'radio', label: 'Latéralité', options: opts([['droitier', 'Droitier'], ['gaucher', 'Gaucher'], ['ambidextre', 'Ambidextre']]) },
    { id: 'aides_techniques', type: 'checkboxes', label: 'Aides techniques', options: opts([
      ['aucune', 'Aucune'], ['canne', 'Canne simple'], ['cannes_anglaises', 'Cannes anglaises'], ['deambulateur', 'Déambulateur'],
      ['fauteuil', 'Fauteuil roulant'], ['orthese', 'Orthèse / attelle'], ['semelles', 'Semelles orthopédiques'], ['autre', 'Autre'],
    ]) },
    { id: 'environnement', type: 'textarea', label: 'Environnement de vie (logement, étages, escaliers, entourage, aides à domicile)', pdfLabel: 'Environnement de vie', rows: 2 },
  ],
};

const drapeaux = {
  id: 'drapeaux',
  title: 'Drapeaux rouges et jaunes',
  position: 'start',
  description: 'Dépistage des signes d\'alerte nécessitant un avis médical et des facteurs psychosociaux de chronicisation.',
  fields: [
    { id: 'rouges', type: 'checkboxes', label: 'Drapeaux rouges', options: [
      { value: 'aucun', label: 'Aucun drapeau rouge retrouvé', exclusive: true },
      ...opts([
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
    ]),
      // V1.1 — options propres à une orientation (proposées seulement pour celle-ci, voir l'en-tête du fichier).
      { value: 'rachis_deformation', label: 'Déformation structurale importante et récente du rachis', zones: ['rachis'] },
      { value: 'rachis_inflammatoire', label: 'Rachialgie d\'horaire inflammatoire (réveils en 2e partie de nuit, raideur matinale > 30 min, sujet jeune)', zones: ['rachis'] },
      { value: 'rachis_dorsale', label: 'Douleur dorsale (thoracique) non mécanique ou associée à une douleur thoracique', zones: ['rachis'], articulations: ['dorsal'] },
      { value: 'cervical_trauma', label: 'Traumatisme cervical à haut risque (≥ 65 ans, mécanisme dangereux, paresthésies des extrémités — règle canadienne)', articulations: ['cervical'] },
      { value: 'impotence_trauma', label: 'Impotence fonctionnelle totale ou déformation après un traumatisme (fracture, luxation à éliminer)', zones: ['membre_sup', 'membre_inf'] },
    ] },
    { id: 'conduite', type: 'textarea', label: 'Conduite tenue (réorientation, contact du médecin…)', pdfLabel: 'Conduite tenue', rows: 2,
      showIf: { field: 'rouges', notEmpty: true } },
    { id: 'jaunes', type: 'checkboxes', label: 'Drapeaux jaunes (facteurs psychosociaux)', pdfLabel: 'Drapeaux jaunes', options: [
      { value: 'aucun', label: 'Aucun drapeau jaune retrouvé', exclusive: true },
      ...opts([
      ['kinesiophobie', 'Kinésiophobie / peur-évitement du mouvement'],
      ['catastrophisme', 'Catastrophisme'],
      ['croyances', 'Croyances erronées sur la douleur (« le mal = la lésion »)'],
      ['anxiete', 'Anxiété, humeur dépressive'],
      ['passivite', 'Attentes passives vis-à-vis des soins'],
      ['isolement', 'Isolement social, faible soutien'],
      ['travail', 'Insatisfaction / conflit au travail, litige'],
      ['arret_long', 'Arrêt de travail prolongé'],
    ])] },
    { id: 'jaunes_notes', type: 'textarea', label: 'Précisions sur les facteurs psychosociaux', pdfLabel: 'Facteurs psychosociaux', rows: 2,
      showIf: { field: 'jaunes', notEmpty: true } },
  ],
};

const douleur = {
  id: 'douleur',
  title: 'Douleur',
  position: 'start',
  fields: [
    { id: 'echelle', type: 'select', label: 'Échelle d\'intensité utilisée', pdfLabel: 'Échelle', options: opts([
      ['', '—'], ['eva', 'EVA (échelle visuelle analogique)'], ['en', 'EN (échelle numérique)'],
      ['evs', 'EVS (échelle verbale simple)'], ['autre', 'Autre échelle validée'],
    ]), help: 'Les intensités ci-dessous sont cotées de 0 à 10 (EVA ou EN). Avec une EVS ou une autre échelle, préciser l\'équivalence retenue.' },
    { id: 'echelle_autre', type: 'text', label: 'Échelle : précision', showIf: { field: 'echelle', equals: ['evs', 'autre'] } },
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
    { id: 'irradiations', type: 'textarea', label: 'Irradiations / paresthésies (trajet, topographie)', pdfLabel: 'Irradiations / paresthésies', rows: 2 },
    { id: 'evolution', type: 'radio', label: 'Évolution récente', options: opts([
      ['amelioration', 'En amélioration'], ['stable', 'Stable'], ['aggravation', 'En aggravation'], ['fluctuante', 'Fluctuante'],
    ]) },
    { id: 'controlee_traitement', type: 'bool', label: 'Douleur contrôlée par le traitement', pdfLabel: 'Contrôlée par le traitement' },
  ],
};

const observation = {
  id: 'observation',
  title: 'Observation et palpation',
  position: 'start',
  fields: [
    { id: 'morphostatique', type: 'textarea', label: 'Examen morphostatique (posture, attitude antalgique, déformations, appui)', pdfLabel: 'Morphostatique', rows: 3 },
    { id: 'trophicite', type: 'textarea', label: 'Trophicité (amyotrophie, hypertrophie)', pdfLabel: 'Trophicité', rows: 2 },
    { id: 'info_peau', type: 'info', text: 'Fonction de la peau : état cutané et cicatriciel.' },
    { id: 'cicatrice', type: 'bool', label: 'Cicatrice' },
    { id: 'cicatrice_desc', type: 'textarea', label: 'Cicatrice : aspect, adhérences, sensibilité', pdfLabel: 'Aspect de la cicatrice', rows: 2,
      showIf: { field: 'cicatrice', equals: true } },
    { id: 'oedeme', type: 'bool', label: 'Œdème' },
    { id: 'oedeme_desc', type: 'text', label: 'Œdème : localisation, godet, consistance', pdfLabel: 'Description de l\'œdème', showIf: { field: 'oedeme', equals: true } },
    { id: 'perim1_site', type: 'text', label: 'Périmètre 1 — repère', placeholder: 'ex. interligne articulaire, malléoles…',
      showIf: { field: 'oedeme', equals: true } },
    ...pairNumbers('perim1', 'Périmètre 1', { unit: 'cm', min: 0, max: 150, step: 0.5, better: 'lower', indicatorLabelFrom: 'perim1_site', showIf: { field: 'oedeme', equals: true } }),
    { id: 'perim2_site', type: 'text', label: 'Périmètre 2 — repère', showIf: { field: 'oedeme', equals: true } },
    ...pairNumbers('perim2', 'Périmètre 2', { unit: 'cm', min: 0, max: 150, step: 0.5, better: 'lower', indicatorLabelFrom: 'perim2_site', showIf: { field: 'oedeme', equals: true } }),
    { id: 'peau', type: 'checkboxes', label: 'État cutané', options: opts([
      ['normal', 'Normal'], ['rougeur', 'Rougeur'], ['chaleur', 'Chaleur locale'], ['hematome', 'Hématome / ecchymose'],
      ['plaie', 'Plaie'], ['escarre', 'Escarre / rougeur d\'appui'], ['seche', 'Peau sèche / fragile'], ['troubles_vaso', 'Troubles vasomoteurs'],
    ]) },
    { id: 'peau_desc', type: 'textarea', label: 'État cutané : localisation, précisions', pdfLabel: 'État cutané : précisions', rows: 2,
      showIf: { field: 'peau', notEmpty: true } },
    { id: 'palpation', type: 'textarea', label: 'Palpation (points douloureux, contractures, chaleur)', pdfLabel: 'Palpation', rows: 2 },
  ],
};

// V1.1 — Activités limitées en puces, étiquetées par zone / articulation (le moteur adaptatif ne propose que
// les activités pertinentes ; « Travail » , « Sport » et « Autre » sont toujours proposées).
const MS = 'membre_sup';
const MI = 'membre_inf';
const act = (value, label, zones = [], articulations = []) => ({ value, label,
  ...(zones.length ? { zones } : {}), ...(articulations.length ? { articulations } : {}) });
const ACTIVITES = [
  act('travail', 'Activité professionnelle habituelle'),
  act('sport', 'Activité sportive habituelle'),
  act('porter', 'Porter un objet (sac, courses, enfant)', [MS, 'rachis'], ['geriatrie']),
  act('charges', 'Soulever / porter des charges lourdes', [MS, MI, 'rachis'], ['perineologie']),
  act('habiller', 'S\'habiller', [MS], ['hanche', 'lombaire', 'geriatrie', 'neuro']),
  act('chaussage', 'Mettre ses chaussettes / chaussures', [MI], ['lombaire', 'geriatrie', 'neuro']),
  act('coiffer', 'Se coiffer / se laver les cheveux', [], ['epaule', 'coude']),
  act('bras_leves', 'Attraper en hauteur / travailler bras levés', [], ['epaule', 'cervical']),
  act('main_dos', 'Mettre la main dans le dos (habillage, toilette)', [], ['epaule']),
  act('dormir_cote', 'Dormir sur le côté atteint', [MS], ['hanche']),
  act('prehension', 'Saisir, serrer, ouvrir un bocal, tourner une clé', [], ['coude', 'poignet_main', 'neuro']),
  act('ecrire', 'Écrire / clavier, souris, téléphone', [], ['coude', 'poignet_main', 'cervical', 'neuro']),
  act('appui_main', 'Prendre appui sur la main (se relever, pompes)', [], ['coude', 'poignet_main', 'epaule']),
  act('ecran', 'Travail sur écran / tête penchée', [], ['cervical', 'dorsal']),
  act('tourner_tete', 'Tourner la tête (conduite, marche arrière)', [], ['cervical']),
  act('conduire', 'Conduire', [MI, 'rachis'], ['epaule']),
  act('marcher', 'Marcher (distance, terrain irrégulier)', [MI], ['lombaire', 'geriatrie', 'neuro', 'respiratoire']),
  act('escaliers', 'Monter / descendre les escaliers', [MI], ['lombaire', 'geriatrie', 'neuro', 'respiratoire']),
  act('accroupir', 'S\'accroupir / se mettre à genoux', [MI], ['lombaire']),
  act('courir', 'Courir / sauter', [MI], ['lombaire', 'perineologie']),
  act('pivot', 'Pivoter / changer de direction', [], ['genou', 'cheville_pied']),
  act('station_debout', 'Rester debout longtemps', [MI, 'rachis'], ['perineologie']),
  act('assis', 'Rester assis longtemps', ['rachis'], ['hanche', 'genou']),
  act('pencher', 'Se pencher en avant / ramasser un objet au sol', ['rachis'], ['hanche', 'geriatrie']),
  act('se_lever', 'Se lever d\'une chaise / sortir du lit', [MI, 'rachis'], ['geriatrie', 'neuro']),
  act('transferts', 'Transferts (lit, fauteuil, relevé du sol)', [], ['geriatrie', 'neuro']),
  act('toilette', 'Toilette / douche', [], ['epaule', 'geriatrie', 'neuro']),
  act('menage', 'Tâches ménagères / jardinage', [MS, 'rachis'], ['geriatrie', 'respiratoire']),
  act('effort', 'Efforts physiques (essoufflement à la montée, marche rapide)', [], ['respiratoire']),
  act('mastiquer', 'Mastiquer, croquer, ouvrir grand la bouche', [], ['atm']),
  act('parler', 'Parler longtemps / chanter', [], ['atm', 'respiratoire']),
  act('rapports', 'Rapports sexuels', [], ['perineologie']),
  act('autre', 'Autre (préciser ci-dessous)'),
];

const fonctionnel = {
  id: 'fonctionnel',
  title: 'Bilan fonctionnel',
  position: 'start',
  fields: [
    { id: 'activites_limitees', type: 'checkboxes', label: 'Activités limitées ou douloureuses', pdfLabel: 'Activités limitées', options: ACTIVITES },
    { id: 'limitations', type: 'textarea', label: 'Limitations d\'activités (AVQ, transferts, habillage, toilette, préhension…)', pdfLabel: 'Limitations d\'activités', rows: 3 },
    { id: 'gestes_professionnels', type: 'textarea', label: 'Gestes de la vie professionnelle (postes, gestes limités ou douloureux)', pdfLabel: 'Gestes professionnels', rows: 2 },
    { id: 'restrictions', type: 'textarea', label: 'Restrictions de participation (travail, loisirs, sport, vie sociale)', pdfLabel: 'Restrictions de participation', rows: 2 },
    { id: 'activites_importantes', type: 'textarea', label: 'Activités importantes pour le patient', pdfLabel: 'Activités importantes', rows: 2,
      placeholder: 'Activités que le patient souhaite retrouver en priorité' },
    { id: 'perimetre_marche', type: 'number', label: 'Périmètre de marche', unit: 'm', min: 0, max: 50000, step: 10, better: 'higher' },
    { id: 'marche', type: 'textarea', label: 'Qualité de la marche (boiterie, esquive, aide)', pdfLabel: 'Qualité de la marche', rows: 2 },
    { id: 'troubles_equilibre', type: 'bool', label: 'Troubles de l\'équilibre / des déplacements', pdfLabel: 'Troubles de l\'équilibre',
      help: 'Si oui : évaluer le risque de chute (module Gériatrie : TUG, Tinetti, appui unipodal, Romberg).' },
    { id: 'escaliers', type: 'radio', label: 'Escaliers', options: opts([
      ['normal', 'Alternés sans aide'], ['rampe', 'Alternés avec rampe'], ['marche_par_marche', 'Marche par marche'], ['impossible', 'Impossibles'],
    ]) },
    { id: 'aides', type: 'checkboxes', label: 'Aides techniques utilisées', options: opts([
      ['aucune', 'Aucune'], ['canne', 'Canne simple'], ['cannes_anglaises', 'Cannes anglaises'], ['deambulateur', 'Déambulateur'],
      ['fauteuil', 'Fauteuil roulant'], ['autre', 'Autre'],
    ]) },
    { id: 'autonomie', type: 'radio', label: 'Autonomie pour les activités de la vie quotidienne (AVQ)', pdfLabel: 'Autonomie (AVQ)',
      help: '« Autonome » = indépendant pour les AVQ (fiche de synthèse HAS).', options: opts([
      ['autonome', 'Autonome'], ['partielle', 'Aide partielle'], ['dependant', 'Dépendant'],
    ]) },
    { id: 'cardio_respiratoire', type: 'textarea', label: 'Fonction cardio-respiratoire (si reprise sportive ou professionnelle envisagée)',
      pdfLabel: 'Fonction cardio-respiratoire', rows: 2, placeholder: 'FC, SpO2, dyspnée (Borg), tolérance à l\'effort…' },
  ],
};

const diagnostic_kine = {
  id: 'diagnostic_kine',
  title: 'Diagnostic kinésithérapique',
  position: 'end',
  description: 'Synthèse selon la CIF : déficiences, limitations d\'activités, restrictions de participation.',
  fields: [
    { id: 'deficiences', type: 'textarea', label: 'Déficiences (structures et fonctions)', pdfLabel: 'Déficiences', rows: 3 },
    { id: 'limitations', type: 'textarea', label: 'Limitations d\'activités', rows: 2 },
    { id: 'restrictions', type: 'textarea', label: 'Restrictions de participation', rows: 2 },
    { id: 'facteurs', type: 'textarea', label: 'Facteurs personnels et environnementaux (favorisants / limitants)', pdfLabel: 'Facteurs contextuels', rows: 2 },
    { id: 'hypotheses', type: 'textarea', label: 'Hypothèses diagnostiques kinésithérapiques', pdfLabel: 'Hypothèses diagnostiques', rows: 3 },
    { id: 'pronostic', type: 'textarea', label: 'Pronostic / éléments prédictifs', pdfLabel: 'Pronostic', rows: 2 },
  ],
};

const objectifs = {
  id: 'objectifs',
  title: 'Objectifs',
  position: 'end',
  fields: [
    { id: 'patient', type: 'textarea', label: 'Projet du patient (attentes, objectifs)', pdfLabel: 'Projet du patient', rows: 2 },
    { id: 'court_terme', type: 'textarea', label: 'Objectifs thérapeutiques à court terme', pdfLabel: 'Objectifs à court terme', rows: 3 },
    { id: 'long_terme', type: 'textarea', label: 'Objectifs thérapeutiques à moyen / long terme', pdfLabel: 'Objectifs à moyen / long terme', rows: 3 },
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
    { id: 'frequence', type: 'text', label: 'Rythme des séances', pdfLabel: 'Rythme', placeholder: 'ex. 2 à 3 séances / semaine' },
    { id: 'nb_seances', type: 'number', label: 'Nombre de séances envisagées', min: 0, max: 200, step: 1 },
    { id: 'lieu', type: 'radio', label: 'Lieu de traitement', pdfLabel: 'Lieu', options: opts([
      ['cabinet', 'Cabinet'], ['domicile', 'Domicile'], ['mixte', 'Cabinet et domicile'],
      ['etablissement', 'Établissement (EHPAD, SSR, structure de soins)'], ['piscine', 'Piscine / balnéothérapie'],
    ]) },
    { id: 'modalite', type: 'checkboxes', label: 'Traitement individuel et/ou en groupe', pdfLabel: 'Modalité', options: opts([
      ['individuel', 'Individuel'], ['groupe', 'En groupe (collectif)'],
    ]) },
  ],
};

const conclusion = {
  id: 'conclusion',
  title: 'Conclusion',
  position: 'end',
  fields: [
    { id: 'conseils_donnes', type: 'textarea', label: 'Conseils donnés au patient', pdfLabel: 'Conseils donnés', rows: 2,
      placeholder: 'Hygiène de vie, ergonomie, gestion de la douleur, programme d\'exercices remis…' },
    { id: 'propositions', type: 'checkboxes', label: 'Propositions consécutives / projet thérapeutique à venir', pdfLabel: 'Propositions', options: opts([
      ['poursuite', 'Poursuite du traitement proposée'],
      ['entretien', 'Exercices d\'entretien (auto-rééducation)'],
      ['prevention', 'Prévention'],
      ['arret', 'Arrêt / fin du traitement'],
      ['reorientation', 'Réorientation vers le médecin'],
    ]) },
    { id: 'motif_arret', type: 'textarea', label: 'Motif de l\'arrêt du traitement', pdfLabel: 'Motif de l\'arrêt', rows: 2,
      showIf: { field: 'propositions', equals: 'arret' } },
    { id: 'motif_reorientation', type: 'textarea', label: 'Motif de la réorientation médicale', pdfLabel: 'Motif de la réorientation', rows: 2,
      showIf: { field: 'propositions', equals: 'reorientation' } },
    { id: 'prolongation_nb_seances', type: 'number', label: 'Nombre de séances supplémentaires proposées', pdfLabel: 'Séances proposées',
      min: 0, max: 200, step: 1, showIf: { field: 'propositions', equals: 'poursuite' } },
    { id: 'prolongation_motifs', type: 'textarea', label: 'Motifs de la proposition de prolongation', pdfLabel: 'Motifs de la prolongation', rows: 2,
      help: 'Requis dans la fiche de fin d\'un traitement de 10 séances ou plus (NGAP), avec nouvelle prescription et DAP.',
      showIf: { field: 'propositions', equals: 'poursuite' } },
    { id: 'prolongation_modalites', type: 'textarea', label: 'Modalités de la prolongation (rythme, techniques, lieu)', pdfLabel: 'Modalités de la prolongation',
      rows: 2, showIf: { field: 'propositions', equals: 'poursuite' } },
    { id: 'conclusion', type: 'textarea', label: 'Conclusion / message au prescripteur', pdfLabel: 'Conclusion', rows: 5 },
  ],
};

export const COMMON_SECTIONS = [
  prescription, suivi, anamnese, drapeaux, douleur, observation, fonctionnel,
  diagnostic_kine, objectifs, plan_traitement, conclusion,
];
