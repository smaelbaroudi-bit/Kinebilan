import { opts, Q } from '../helpers.js';

const ROM = [
  { id: 'flexion', label: 'Antépulsion / élévation antérieure (flexion)', norm: 180 },
  { id: 'extension', label: 'Rétropulsion (extension)', norm: 60 },
  { id: 'abduction', label: 'Abduction', norm: 180 },
  { id: 're1', label: 'Rotation latérale coude au corps (RL1 / RE1)', norm: 60 },
  { id: 're2', label: 'Rotation latérale à 90° d\'abduction (RL2 / RE2)', norm: 90 },
  { id: 'ri2', label: 'Rotation médiale à 90° d\'abduction (RM2 / RI2)', norm: 70 },
];

const RI_LEVELS = opts([
  ['', '—'], ['cuisse', 'Face latérale de la cuisse'], ['fesse', 'Fesse'], ['sacrum', 'Sacrum'],
  ['l5', 'L5'], ['l3', 'L3'], ['t12', 'T12'], ['t7', 'T7 (pointe de l\'omoplate)'],
]);

export default {
  id: 'epaule',
  title: 'Épaule',
  category: 'Musculo-squelettique',
  sections: [
    {
      // V1.1 — Questions propres aux profils cliniques (bilan adaptatif). Imprimées seulement si renseignées.
      id: 'epaule_interrogatoire',
      title: 'Épaule — Interrogatoire spécifique',
      fields: [
        { id: 'nuit', type: 'radio', label: 'Douleur nocturne', options: opts([
          ['non', 'Non'], ['decubitus', 'Seulement couché(e) sur l\'épaule'], ['reveils', 'Réveils nocturnes fréquents'],
        ]) },
        { id: 'bras_leves', type: 'bool', label: 'Activité répétée bras au-dessus de l\'horizontale (travail, sport)', pdfLabel: 'Activité bras levés' },
        Q.infiltrations(),
        { id: 'perte_force', type: 'bool', label: 'Perte de force / difficulté à lever le bras', pdfLabel: 'Perte de force' },
        { id: 'projet', type: 'radio', label: 'Projet thérapeutique', options: opts([
          ['conservateur', 'Traitement conservateur'], ['avis_chir', 'Avis chirurgical en attente'], ['chir_programmee', 'Chirurgie programmée'],
        ]) },
        { id: 'capsulite_phase', type: 'radio', label: 'Phase de la capsulite', pdfLabel: 'Phase', options: opts([
          ['douloureuse', 'Phase douloureuse (« freezing »)'], ['raide', 'Phase d\'enraidissement (« frozen »)'], ['recuperation', 'Phase de récupération (« thawing »)'],
        ]) },
        { id: 'capsulite_contexte', type: 'checkboxes', label: 'Facteurs associés à la capsulite', pdfLabel: 'Facteurs associés', options: opts([
          ['immobilisation', 'Immobilisation / traumatisme récent'], ['chirurgie', 'Chirurgie récente (sein, thorax, cœur…)'],
          ['diabete', 'Diabète (voir antécédents)'], ['dysthyroidie', 'Dysthyroïdie'], ['aucun_connu', 'Aucun facteur connu'],
        ]) },
        { id: 'nb_luxations', type: 'number', label: 'Nombre d\'épisodes de luxation / subluxation', pdfLabel: 'Épisodes d\'instabilité', min: 0, max: 100, step: 1 },
        { id: 'age_premier_episode', type: 'number', label: 'Âge au premier épisode', unit: 'ans', min: 0, max: 100, step: 1 },
        { id: 'reduction', type: 'radio', label: 'Réduction de la luxation', pdfLabel: 'Réduction', options: opts([
          ['spontanee', 'Spontanée / par le patient'], ['medicale', 'Médicale (urgences)'], ['subluxation', 'Subluxations seulement'],
        ]) },
        { id: 'apprehension_vq', type: 'bool', label: 'Appréhension dans certains gestes (armé du bras, sommeil)', pdfLabel: 'Appréhension au quotidien' },
        { id: 'sport_risque', type: 'checkboxes', label: 'Sport à risque d\'instabilité', pdfLabel: 'Sport à risque', options: opts([
          ['contact', 'Sport de contact / collision'], ['arme', 'Sport avec armé du bras (lancer, raquette, natation)'], ['competition', 'Compétition'],
        ]) },
        { id: 'chir_type', type: 'radio', label: 'Type d\'intervention', pdfLabel: 'Intervention', options: opts([
          ['coiffe', 'Réparation de la coiffe des rotateurs'], ['acromioplastie', 'Acromioplastie / geste sur le biceps'],
          ['stabilisation', 'Stabilisation (Bankart, Latarjet)'], ['prothese_anat', 'Prothèse anatomique'], ['prothese_inv', 'Prothèse inversée'],
          ['autre', 'Autre'],
        ]) },
        Q.traitementTrauma([['prothese', 'Prothèse']]),
        { id: 'immobilisation', type: 'radio', label: 'Immobilisation', options: opts([
          ['coude_corps', 'Attelle coude au corps'], ['abduction', 'Coussin d\'abduction'], ['echarpe', 'Écharpe simple'], ['aucune', 'Aucune / sevrée'],
        ]) },
        Q.immobilisation(),
        Q.mobilisation([['rl_limitee', 'Rotation latérale limitée'], ['pendulaires', 'Pendulaires seulement']]),
        Q.consolidation(),
      ],
    },
    {
      id: 'epaule_amplitudes',
      title: 'Épaule — Amplitudes',
      description: 'Mobilité si autorisée : passive (P) et active contre pesanteur (A). Un mouvement laissé vide est considéré comme non recherché (NR).',
      fields: [
        { id: 'actives', type: 'rom', label: 'Amplitudes actives', shortLabel: 'actif', bilateral: true, movements: ROM },
        { id: 'passives', type: 'rom', label: 'Amplitudes passives', shortLabel: 'passif', bilateral: true, movements: ROM },
        { id: 'ri_main_dos_g', type: 'select', label: 'Rotation médiale main-dos G (niveau atteint)', pdfLabel: 'RM main-dos G', options: RI_LEVELS },
        { id: 'ri_main_dos_d', type: 'select', label: 'Rotation médiale main-dos D (niveau atteint)', pdfLabel: 'RM main-dos D', options: RI_LEVELS },
        { id: 'arc_douloureux', type: 'bool', label: 'Arc douloureux (60–120° d\'abduction)' },
        { id: 'rythme', type: 'textarea', label: 'Rythme scapulo-huméral, dyskinésie scapulaire', pdfLabel: 'Rythme scapulo-huméral', rows: 2 },
        { id: 'non_recherche', type: 'text', label: 'Mouvements non recherchés (NR) ou non autorisés', pdfLabel: 'Non recherchés (NR)',
          placeholder: 'ex. RL2 non autorisée (consignes chirurgicales)' },
      ],
    },
    {
      id: 'epaule_musculaire',
      title: 'Épaule — Bilan musculaire',
      fields: [
        { id: 'testing', type: 'mmt', label: 'Testing musculaire', bilateral: true, muscles: [
          { id: 'deltoide_ant', label: 'Deltoïde antérieur' },
          { id: 'deltoide_moy', label: 'Deltoïde moyen' },
          { id: 'supra', label: 'Supra-épineux' },
          { id: 'infra', label: 'Infra-épineux / petit rond' },
          { id: 'subscap', label: 'Subscapulaire' },
          { id: 'dentele', label: 'Dentelé antérieur' },
          { id: 'trapeze_moy', label: 'Trapèze moyen' },
          { id: 'trapeze_inf', label: 'Trapèze inférieur' },
          { id: 'biceps', label: 'Biceps brachial' },
        ] },
        { id: 'tonicite', type: 'checkboxes', label: 'Tonicité', options: opts([
          ['normale', 'Normale'], ['hypotonie', 'Hypotonie (H)'], ['contractures', 'Contractures (C)'],
        ]) },
        { id: 'tonicite_localisation', type: 'text', label: 'Tonicité : localisation (hypotonie, contractures)', pdfLabel: 'Localisation (tonicité)',
          placeholder: 'ex. C trapèze supérieur, H deltoïde', showIf: { field: 'tonicite', notEmpty: true } },
        { id: 'endurance', type: 'text', label: 'Endurance musculaire', placeholder: 'ex. fatigue après 2 min bras en élévation' },
      ],
    },
    {
      id: 'epaule_tests',
      title: 'Épaule — Tests spécifiques',
      fields: [
        { id: 'conflit', type: 'tests', label: 'Conflit sous-acromial', bilateral: true, tests: [
          { id: 'neer', label: 'Neer', help: 'Élévation passive en rotation interne, scapula stabilisée : douleur antéro-supérieure.' },
          { id: 'hawkins', label: 'Hawkins-Kennedy', help: 'Flexion 90°, coude fléchi, rotation interne forcée : douleur.' },
          { id: 'yocum', label: 'Yocum', help: 'Main sur l\'épaule controlatérale, élévation du coude contre résistance.' },
        ] },
        { id: 'coiffe', type: 'tests', label: 'Coiffe des rotateurs', bilateral: true, tests: [
          { id: 'jobe', label: 'Jobe', help: 'Abduction 90° dans le plan de la scapula, rotation interne, contre résistance : douleur et/ou faiblesse (supra-épineux).' },
          { id: 'empty_can', label: 'Empty can / full can', help: 'Variante du Jobe ; full can (pouce vers le haut) moins douloureux.' },
          { id: 'patte', label: 'Patte', help: 'Rotation externe contre résistance à 90° d\'abduction (infra-épineux).' },
          { id: 're_lag', label: 'Lag sign en rotation externe', help: 'Incapacité à maintenir la RE passive : rupture postéro-supérieure.' },
          { id: 'drop_arm', label: 'Drop arm', help: 'Chute du bras lors de la descente depuis 90° d\'abduction.' },
          { id: 'lift_off', label: 'Lift-off (Gerber)', help: 'Décoller la main du dos (subscapulaire).' },
          { id: 'belly_press', label: 'Belly press', help: 'Pression de la main sur l\'abdomen, coude en avant (subscapulaire).' },
          { id: 'clairon', label: 'Signe du clairon', help: 'Abduction compensatrice pour porter la main à la bouche (petit rond / infra-épineux).' },
        ] },
        { id: 'instabilite', type: 'tests', label: 'Instabilité et labrum', bilateral: true, tests: [
          { id: 'apprehension', label: 'Appréhension (armé du bras)', help: 'Abduction-RE : appréhension d\'une luxation antérieure.' },
          { id: 'relocation', label: 'Relocation', help: 'Disparition de l\'appréhension par poussée postérieure sur la tête humérale.' },
          { id: 'sulcus', label: 'Sulcus sign', help: 'Traction axiale : sillon sous-acromial (laxité inférieure).' },
          { id: 'tiroir_ant', label: 'Tiroir antérieur / postérieur' },
          { id: 'obrien', label: 'O\'Brien (SLAP)' },
        ] },
        { id: 'autres', type: 'tests', label: 'Acromio-claviculaire et biceps', bilateral: true, tests: [
          { id: 'cross_arm', label: 'Cross-arm (adduction horizontale)', help: 'Douleur acromio-claviculaire.' },
          { id: 'palm_up', label: 'Palm-up test (Speed)', help: 'Flexion contre résistance, avant-bras en supination : douleur de la longue portion du biceps.' },
          { id: 'yergason', label: 'Yergason' },
        ] },
      ],
    },
    {
      id: 'epaule_scores',
      title: 'Épaule — Scores fonctionnels',
      fields: [
        { id: 'cote', type: 'radio', label: 'Côté évalué', options: opts([['g', 'Gauche'], ['d', 'Droit']]) },
        { id: 'quickdash', type: 'questionnaire', label: 'QuickDASH', scale: 'quickdash' },
        { id: 'constant', type: 'questionnaire', label: 'Score de Constant-Murley', scale: 'constant' },
      ],
    },
  ],
};
