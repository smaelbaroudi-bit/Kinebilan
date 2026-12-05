import { opts, pairNumbers, Q } from '../helpers.js';

export default {
  id: 'genou',
  title: 'Genou',
  category: 'Musculo-squelettique',
  sections: [
    {
      // V1.1 — Questions propres aux profils cliniques. Imprimées seulement si renseignées.
      id: 'genou_interrogatoire',
      title: 'Genou — Interrogatoire spécifique',
      fields: [
        { id: 'epanchements', type: 'bool', label: 'Gonflements / épanchements à répétition', pdfLabel: 'Épanchements récidivants' },
        { id: 'derobements', type: 'bool', label: 'Dérobements, sensation d\'instabilité', pdfLabel: 'Dérobements' },
        { id: 'blocages', type: 'radio', label: 'Blocages', options: opts([
          ['aucun', 'Aucun'], ['pseudo', 'Pseudo-blocages (accrochages)'], ['vrais', 'Blocages vrais (extension impossible)'],
        ]) },
        Q.projetChir(),
        Q.infiltrations(),
        Q.appui(),
        { id: 'attelle', type: 'bool', label: 'Attelle / orthèse de genou prescrite', pdfLabel: 'Attelle' },
        Q.postopSuites([['mobilisation_ag', 'Mobilisation sous anesthésie']]),
        { id: 'lca_statut', type: 'radio', label: 'Prise en charge du LCA', pdfLabel: 'LCA', options: opts([
          ['opere', 'Ligamentoplastie réalisée'], ['non_opere', 'Traitement fonctionnel (non opéré)'], ['attente', 'En attente de chirurgie'],
        ]) },
        { id: 'greffe', type: 'radio', label: 'Type de greffe', options: opts([
          ['ischios', 'Ischio-jambiers (DIDT / DT4)'], ['kj', 'Tendon patellaire (KJ)'], ['quadricipital', 'Tendon quadricipital'], ['autre', 'Autre'],
        ]) },
        { id: 'gestes_associes', type: 'checkboxes', label: 'Gestes associés', options: opts([
          ['suture_menisque', 'Suture méniscale'], ['meniscectomie', 'Méniscectomie'], ['tenodese', 'Ténodèse latérale'], ['autre', 'Autre'],
        ]) },
        { id: 'menisque_statut', type: 'radio', label: 'Prise en charge méniscale', pdfLabel: 'Ménisque', options: opts([
          ['non_opere', 'Non opéré'], ['meniscectomie', 'Méniscectomie partielle'], ['suture', 'Suture méniscale'],
        ]) },
        { id: 'sport_pivot', type: 'radio', label: 'Type de sport pratiqué', pdfLabel: 'Sport', options: opts([
          ['pivot_contact', 'Pivot-contact'], ['pivot', 'Pivot sans contact'], ['sans_pivot', 'Sans pivot'], ['aucun', 'Pas de sport'],
        ]) },
        { id: 'luxation_rotule', type: 'radio', label: 'Luxation de la rotule', options: opts([
          ['aucune', 'Jamais'], ['une', 'Un épisode'], ['recidivante', 'Épisodes répétés'],
        ]) },
        Q.chargeSport(),
        { id: 'sport_saut', type: 'bool', label: 'Sport avec sauts / impulsions répétés', pdfLabel: 'Sport avec sauts' },
        { id: 'douleur_effort', type: 'radio', label: 'Comportement de la douleur à l\'effort', pdfLabel: 'Douleur à l\'effort', options: opts([
          ['apres', 'Seulement après l\'effort'], ['echauffement', 'En début d\'effort, disparaît à l\'échauffement'],
          ['pendant', 'Persiste pendant l\'effort'], ['empeche', 'Empêche l\'activité'],
        ]) },
      ],
    },
    {
      id: 'genou_amplitudes',
      title: 'Genou — Amplitudes et périmètres',
      fields: [
        { id: 'amplitudes', type: 'rom', label: 'Amplitudes', bilateral: true, movements: [
          { id: 'flexion', label: 'Flexion', norm: 140 },
          { id: 'flessum', label: 'Flessum (déficit d\'extension)', norm: 0, better: 'lower' },
          { id: 'recurvatum', label: 'Recurvatum', norm: 0, better: 'lower' },
        ] },
        ...pairNumbers('talon_fesse', 'Distance talon-fesse', { unit: 'cm', min: 0, max: 80, step: 1, better: 'lower' }),
        { id: 'info_perim', type: 'info', text: 'Périmètres mesurés à partir de la pointe (ou de la base) de la rotule, genou en extension.' },
        ...pairNumbers('perim_rotule', 'Périmètre à la pointe de la rotule (épanchement)', { unit: 'cm', min: 20, max: 80, step: 0.5, better: 'lower' }),
        ...pairNumbers('perim_sus5', 'Périmètre sus-rotulien + 5 cm', { unit: 'cm', min: 20, max: 80, step: 0.5, better: 'lower' }),
        ...pairNumbers('perim_sus15', 'Périmètre sus-rotulien + 15 cm (amyotrophie)', { unit: 'cm', min: 20, max: 100, step: 0.5, better: 'higher' }),
        ...pairNumbers('perim_mollet', 'Périmètre du mollet (sous-rotulien + 15 cm)', { unit: 'cm', min: 15, max: 70, step: 0.5, better: 'higher' }),
      ],
    },
    {
      id: 'genou_musculaire',
      title: 'Genou — Bilan musculaire',
      fields: [
        { id: 'testing', type: 'mmt', label: 'Testing musculaire', bilateral: true, muscles: [
          { id: 'quadriceps', label: 'Quadriceps' },
          { id: 'vaste_medial', label: 'Vaste médial (verrouillage actif)' },
          { id: 'ischios', label: 'Ischio-jambiers' },
          { id: 'triceps_sural', label: 'Triceps sural' },
          { id: 'moyen_fessier', label: 'Moyen fessier' },
        ] },
        { id: 'quad_lag', type: 'bool', label: 'Déficit d\'extension active (quadriceps lag)' },
        ...pairNumbers('extension_lag', 'Déficit d\'extension active', { unit: '°', min: 0, max: 90, step: 1, better: 'lower', showIf: { field: 'quad_lag', equals: true } }),
        { id: 'hop', type: 'textarea', label: 'Tests de saut / reprise sportive (hop tests, LSI)', rows: 2 },
      ],
    },
    {
      id: 'genou_tests',
      title: 'Genou — Tests spécifiques',
      fields: [
        { id: 'epanchement', type: 'tests', label: 'Épanchement et fémoro-patellaire', bilateral: true, tests: [
          { id: 'choc_rotulien', label: 'Choc rotulien', help: 'Épanchement intra-articulaire abondant.' },
          { id: 'balayage', label: 'Test du balayage (stroke test)', help: 'Épanchement de faible abondance.' },
          { id: 'rabot', label: 'Signe du rabot', help: 'Douleur / crépitation à la mobilisation de la rotule comprimée (chondropathie).' },
          { id: 'smillie', label: 'Smillie (appréhension rotulienne)', help: 'Appréhension à la translation latérale de la rotule : instabilité rotulienne.' },
          { id: 'clarke', label: 'Signe de Zohlen / Clarke' },
        ] },
        { id: 'ligaments', type: 'tests', label: 'Ligaments', bilateral: true, tests: [
          { id: 'lachman', label: 'Lachman-Trillat', help: 'Genou à 20–30° : tiroir antérieur avec arrêt mou = rupture du LCA.' },
          { id: 'tiroir_ant', label: 'Tiroir antérieur à 90°' },
          { id: 'tiroir_post', label: 'Tiroir postérieur (LCP)', help: 'Avec signe de l\'avalement (sag sign).' },
          { id: 'ressaut', label: 'Ressaut rotatoire (pivot shift)', help: 'Subluxation antérolatérale du tibia : rupture du LCA.' },
          { id: 'valgus', label: 'Valgus forcé à 0° et 30° (LCM)' },
          { id: 'varus', label: 'Varus forcé à 0° et 30° (LCL)' },
        ] },
        { id: 'menisques', type: 'tests', label: 'Ménisques', bilateral: true, tests: [
          { id: 'mcmurray', label: 'McMurray', help: 'Flexion-extension en rotation : claquement / douleur sur l\'interligne.' },
          { id: 'appley', label: 'Grinding test d\'Appley' },
          { id: 'thessaly', label: 'Thessaly (20°)', help: 'Rotations en appui unipodal à 20° de flexion : douleur interlinéaire.' },
          { id: 'interligne', label: 'Douleur à la palpation de l\'interligne' },
        ] },
        { id: 'laxite_ant', type: 'select', label: 'Arrêt au Lachman', options: opts([
          ['', '—'], ['dur', 'Arrêt dur'], ['retarde', 'Arrêt dur retardé'], ['mou', 'Arrêt mou'],
        ]) },
      ],
    },
    {
      id: 'genou_questionnaire',
      title: 'Genou — Scores fonctionnels',
      fields: [
        { id: 'lysholm', type: 'questionnaire', label: 'Score de Lysholm', scale: 'lysholm' },
        { id: 'lequesne', type: 'questionnaire', label: 'Indice de Lequesne (gonarthrose)', scale: 'lequesne_genou' },
      ],
    },
  ],
};
