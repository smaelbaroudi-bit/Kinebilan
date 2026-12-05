import { opts, pairNumbers, Q } from '../helpers.js';

export default {
  id: 'hanche',
  title: 'Hanche',
  category: 'Musculo-squelettique',
  sections: [
    {
      // V1.1 — Questions propres aux profils cliniques. Imprimées seulement si renseignées.
      id: 'hanche_interrogatoire',
      title: 'Hanche — Interrogatoire spécifique',
      fields: [
        { id: 'localisation', type: 'radio', label: 'Localisation principale de la douleur', pdfLabel: 'Localisation', options: opts([
          ['inguinale', 'Pli de l\'aine (inguinale)'], ['laterale', 'Face latérale (grand trochanter)'], ['fessiere', 'Fesse'],
          ['cuisse_genou', 'Cuisse / genou (douleur projetée)'],
        ]) },
        Q.projetChir(),
        Q.infiltrations(),
        { id: 'decubitus_lateral', type: 'bool', label: 'Douleur couché(e) sur le côté', pdfLabel: 'Douleur en décubitus latéral' },
        { id: 'posture_hanchee', type: 'bool', label: 'Douleur debout « hanché(e) » ou jambes croisées', pdfLabel: 'Douleur hanché / jambes croisées' },
        { id: 'blocages', type: 'bool', label: 'Accrochages, blocages, ressauts douloureux', pdfLabel: 'Sensations mécaniques' },
        { id: 'sport_flexion', type: 'bool', label: 'Sport en flexion / rotation de hanche (football, arts martiaux, danse, hockey…)', pdfLabel: 'Sport en flexion-rotation' },
        { id: 'voie_abord', type: 'radio', label: 'Voie d\'abord', options: opts([
          ['anterieure', 'Antérieure'], ['posterieure', 'Postérieure'], ['laterale', 'Latérale / antéro-latérale'], ['inconnue', 'Non précisée'],
        ]) },
        Q.appui(),
        { id: 'precautions', type: 'checkboxes', label: 'Précautions de mouvement prescrites', pdfLabel: 'Précautions', options: opts([
          ['flexion_rm', 'Éviter flexion > 90° + adduction + rotation médiale'], ['extension_rl', 'Éviter extension + rotation latérale'],
          ['aucune', 'Aucune précaution particulière'],
        ]) },
        Q.postopSuites([['luxation', 'Luxation de la prothèse'], ['inegalite', 'Inégalité de longueur ressentie']]),
      ],
    },
    {
      id: 'hanche_amplitudes',
      title: 'Hanche — Amplitudes',
      fields: [
        { id: 'passives', type: 'rom', label: 'Amplitudes passives', bilateral: true, movements: [
          { id: 'flexion', label: 'Flexion', norm: 120 },
          { id: 'extension', label: 'Extension', norm: 20 },
          { id: 'abduction', label: 'Abduction', norm: 45 },
          { id: 'adduction', label: 'Adduction', norm: 30 },
          { id: 'ri', label: 'Rotation interne', norm: 45 },
          { id: 're', label: 'Rotation externe', norm: 45 },
        ] },
        { id: 'flessum', type: 'tests', label: 'Thomas (flessum de hanche / rétraction)', bilateral: true, tests: [
          { id: 'thomas', label: 'Test de Thomas', help: 'Positif si la cuisse controlatérale décolle de la table (rétraction du psoas) ou si le genou s\'étend (droit fémoral).' },
        ] },
        { id: 'commentaire', type: 'textarea', label: 'Sensations de fin de course, douleurs', rows: 2 },
      ],
    },
    {
      id: 'hanche_musculaire',
      title: 'Hanche — Bilan musculaire',
      fields: [
        { id: 'testing', type: 'mmt', label: 'Testing musculaire', bilateral: true, muscles: [
          { id: 'psoas', label: 'Ilio-psoas' },
          { id: 'grand_fessier', label: 'Grand fessier' },
          { id: 'moyen_fessier', label: 'Moyen fessier' },
          { id: 'adducteurs', label: 'Adducteurs' },
          { id: 'rotateurs_ext', label: 'Rotateurs externes' },
          { id: 'quadriceps', label: 'Quadriceps' },
          { id: 'ischios', label: 'Ischio-jambiers' },
        ] },
        ...pairNumbers('pont_unipodal', 'Pont fessier unipodal (endurance)', { unit: 's', min: 0, max: 300, step: 1, better: 'higher' }),
      ],
    },
    {
      id: 'hanche_tests',
      title: 'Hanche — Tests spécifiques',
      fields: [
        { id: 'tests', type: 'tests', label: 'Tests', bilateral: true, tests: [
          { id: 'fadir', label: 'FADIR (flexion-adduction-rotation interne)', help: 'Douleur inguinale : conflit fémoro-acétabulaire / lésion labrale (sensible, peu spécifique).' },
          { id: 'faber', label: 'FABER (Patrick)', help: 'Flexion-abduction-rotation externe : douleur inguinale (hanche) ou postérieure (sacro-iliaque).' },
          { id: 'trendelenburg', label: 'Trendelenburg', help: 'Appui unipodal 30 s : chute du bassin côté non portant (insuffisance du moyen fessier).' },
          { id: 'duchenne', label: 'Boiterie de Duchenne (inclinaison du tronc côté portant)' },
          { id: 'log_roll', label: 'Log roll', help: 'Rotation passive du membre en extension : douleur intra-articulaire.' },
          { id: 'ober', label: 'Ober (tenseur du fascia lata)' },
          { id: 'scour', label: 'Scour test' },
          { id: 'piriforme', label: 'Test du piriforme (FAIR)' },
          { id: 'appui_tendineux', label: 'Douleur à la palpation du grand trochanter (tendinopathie glutéale)' },
        ] },
        ...pairNumbers('longueur_mi', 'Longueur du membre inférieur (EIAS-malléole médiale)', { unit: 'cm', min: 50, max: 120, step: 0.5 }),
      ],
    },
    {
      id: 'hanche_questionnaire',
      title: 'Hanche — Indice de Lequesne',
      fields: [
        { id: 'lequesne', type: 'questionnaire', label: 'Indice algofonctionnel de Lequesne (hanche)', scale: 'lequesne_hanche' },
      ],
    },
  ],
};
