import { opts, ASHWORTH_OPTIONS } from '../helpers.js';

const ASHWORTH_GROUPS = [
  ['flech_coude', 'Fléchisseurs du coude'],
  ['ext_coude', 'Extenseurs du coude'],
  ['pronateurs', 'Pronateurs'],
  ['flech_poignet', 'Fléchisseurs du poignet et des doigts'],
  ['adducteurs', 'Adducteurs de hanche'],
  ['quadriceps', 'Quadriceps'],
  ['ischios', 'Ischio-jambiers'],
  ['triceps_sural', 'Triceps sural'],
];
const ashworthFields = ASHWORTH_GROUPS.flatMap(([id, label]) => [
  { id: `${id}_g`, type: 'select', label: `${label} G`, options: [{ value: '', label: '—' }, ...ASHWORTH_OPTIONS] },
  { id: `${id}_d`, type: 'select', label: `${label} D`, options: [{ value: '', label: '—' }, ...ASHWORTH_OPTIONS] },
]);

const SENS = opts([['', '—'], ['normale', 'Normale'], ['diminuee', 'Diminuée'], ['abolie', 'Abolie'], ['augmentee', 'Hyperesthésie / allodynie']]);
const REFLEX = opts([['', '—'], ['aboli', 'Aboli'], ['diminue', 'Diminué'], ['normal', 'Normal'], ['vif', 'Vif'], ['polycinetique', 'Vif, diffusé, polycinétique']]);
const REFLEXES = [['bicipital', 'Bicipital (C5)'], ['styloradial', 'Stylo-radial (C6)'], ['tricipital', 'Tricipital (C7)'], ['rotulien', 'Rotulien (L4)'], ['achilleen', 'Achilléen (S1)']];

export default {
  id: 'neuro',
  title: 'Neurologie',
  category: 'Neurologique',
  sections: [
    {
      id: 'neuro_tonus',
      title: 'Neurologie — Tonus (Ashworth modifiée)',
      description: 'Échelle d\'Ashworth modifiée (Bohannon & Smith 1987), mobilisation passive rapide.',
      fields: [
        { id: 'contexte', type: 'textarea', label: 'Pathologie neurologique, côté atteint, date de l\'événement', rows: 2 },
        ...ashworthFields,
        { id: 'autres', type: 'textarea', label: 'Autres troubles du tonus (rigidité, dystonie, clonus, hypotonie)', rows: 2 },
      ],
    },
    {
      id: 'neuro_sensibilite',
      title: 'Neurologie — Sensibilité, réflexes, coordination',
      fields: [
        { id: 'sens_sup_ms', type: 'select', label: 'Sensibilité superficielle — membre supérieur atteint', options: SENS },
        { id: 'sens_sup_mi', type: 'select', label: 'Sensibilité superficielle — membre inférieur atteint', options: SENS },
        { id: 'sens_prof_ms', type: 'select', label: 'Sensibilité profonde (position, kinesthésie) — membre supérieur atteint', options: SENS },
        { id: 'sens_prof_mi', type: 'select', label: 'Sensibilité profonde (position, kinesthésie) — membre inférieur atteint', options: SENS },
        { id: 'sens_desc', type: 'textarea', label: 'Topographie des troubles sensitifs', rows: 2 },
        ...REFLEXES.flatMap(([id, label]) => [
          { id: `rot_${id}_g`, type: 'select', label: `Réflexe ${label} G`, options: REFLEX },
          { id: `rot_${id}_d`, type: 'select', label: `Réflexe ${label} D`, options: REFLEX },
        ]),
        { id: 'signes', type: 'tests', label: 'Signes et coordination (positif = anormal)', bilateral: true, tests: [
          { id: 'babinski', label: 'Signe de Babinski' },
          { id: 'hoffmann', label: 'Signe de Hoffmann' },
          { id: 'clonus', label: 'Clonus de la cheville' },
          { id: 'doigt_nez', label: 'Épreuve doigt-nez (dysmétrie)' },
          { id: 'talon_genou', label: 'Épreuve talon-genou' },
          { id: 'marionnettes', label: 'Marionnettes (adiadococinésie)' },
        ] },
        { id: 'romberg', type: 'tests', label: 'Romberg', bilateral: false, tests: [
          { id: 'romberg', label: 'Romberg (pieds joints, yeux fermés)', help: 'Positif si chute ou oscillations majorées à la fermeture des yeux : atteinte proprioceptive.' },
        ] },
        { id: 'cognition', type: 'textarea', label: 'Fonctions supérieures (attention, négligence, aphasie, apraxie)', rows: 2 },
      ],
    },
    {
      id: 'neuro_motricite',
      title: 'Neurologie — Motricité',
      fields: [
        { id: 'testing', type: 'mmt', label: 'Testing global', bilateral: true, muscles: [
          { id: 'abd_epaule', label: 'Abducteurs d\'épaule' },
          { id: 'flech_coude', label: 'Fléchisseurs du coude' },
          { id: 'ext_coude', label: 'Extenseurs du coude' },
          { id: 'ext_poignet', label: 'Extenseurs du poignet' },
          { id: 'prehension', label: 'Fléchisseurs des doigts (préhension)' },
          { id: 'flech_hanche', label: 'Fléchisseurs de hanche' },
          { id: 'ext_genou', label: 'Extenseurs du genou' },
          { id: 'flech_genou', label: 'Fléchisseurs du genou' },
          { id: 'releveurs', label: 'Releveurs du pied' },
          { id: 'flech_plantaires', label: 'Fléchisseurs plantaires' },
        ] },
        { id: 'selectivite', type: 'textarea', label: 'Commande motrice sélective, syncinésies, schémas pathologiques', rows: 2 },
        { id: 'membre_sup', type: 'textarea', label: 'Fonction du membre supérieur (préhension, Box and Block…)', rows: 2 },
        { id: 'transferts', type: 'textarea', label: 'Retournements, transferts, station assise', rows: 2 },
      ],
    },
    {
      id: 'neuro_equilibre',
      title: 'Neurologie — Équilibre (Berg)',
      fields: [
        { id: 'berg', type: 'questionnaire', label: 'Échelle d\'équilibre de Berg', scale: 'berg' },
      ],
    },
    {
      id: 'neuro_marche',
      title: 'Neurologie — Marche',
      fields: [
        { id: 'fac', type: 'radio', label: 'Functional Ambulation Classification (FAC)', options: opts([
          ['0', '0 — Marche impossible ou nécessite l\'aide de 2 personnes'],
          ['1', '1 — Aide continue d\'une personne (portage du poids, équilibre)'],
          ['2', '2 — Aide intermittente ou légère d\'une personne'],
          ['3', '3 — Surveillance verbale ou présence, sans contact'],
          ['4', '4 — Autonome sur sol plat, aide pour escaliers / terrain irrégulier'],
          ['5', '5 — Autonome partout'],
        ]) },
        { id: 'aide', type: 'select', label: 'Aide à la marche', options: opts([
          ['', '—'], ['aucune', 'Aucune'], ['canne', 'Canne simple'], ['canne_tripode', 'Canne tripode / quadripode'],
          ['deambulateur', 'Déambulateur'], ['tierce', 'Tierce personne'], ['fauteuil', 'Fauteuil roulant'],
        ]) },
        { id: 'orthese', type: 'text', label: 'Orthèse (releveur, genouillère…)' },
        { id: 'vitesse_10m', type: 'measure', label: 'Vitesse de marche (10 m)', unit: 'm/s', min: 0, max: 3, step: 0.01, better: 'higher',
          interpret: v => (v < 0.4 ? 'Déplacements limités au domicile (< 0,4 m/s)' : v < 0.8 ? 'Déplacements extérieurs limités (0,4–0,8 m/s)' : 'Déplacements extérieurs possibles (≥ 0,8 m/s)') },
        { id: 'description', type: 'textarea', label: 'Analyse de la marche (fauchage, steppage, recurvatum, appui, longueur du pas)', rows: 3 },
      ],
    },
  ],
};
