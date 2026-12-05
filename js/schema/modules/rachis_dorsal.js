// V1.1 — Module court « Rachis dorsal » (thoracique). Pas de questionnaire : aucun score validé propre
// à la dorsalgie commune n'est disponible dans l'application (le praticien peut ajouter ODI ou NDI selon le cas).
import { opts } from '../helpers.js';

export default {
  id: 'rachis_dorsal',
  title: 'Rachis dorsal',
  category: 'Musculo-squelettique',
  sections: [
    {
      id: 'rachis_dorsal_interrogatoire',
      title: 'Rachis dorsal — Interrogatoire spécifique',
      fields: [
        { id: 'posture_travail', type: 'bool', label: 'Postures prolongées (écran, conduite, travail penché)', pdfLabel: 'Postures prolongées' },
        { id: 'respiration', type: 'bool', label: 'Douleur à l\'inspiration profonde, à la toux', pdfLabel: 'Douleur à l\'inspiration' },
        { id: 'ceinture', type: 'bool', label: 'Irradiation en ceinture / intercostale', pdfLabel: 'Irradiation intercostale' },
        { id: 'terrain', type: 'checkboxes', label: 'Terrain rachidien connu', pdfLabel: 'Terrain', options: opts([
          ['scheuermann', 'Dystrophie de croissance (Scheuermann)'], ['scoliose', 'Scoliose'], ['hypercyphose', 'Hypercyphose'],
          ['tassement', 'Tassement vertébral connu'],
        ]) },
      ],
    },
    {
      id: 'dorsal_mobilite',
      title: 'Rachis dorsal — Mobilité',
      description: 'Mobilité active du rachis thoracique. Les normes sont des repères indicatifs (mesure à l\'inclinomètre, assis bassin fixé pour les rotations) : comparer surtout les côtés et l\'évolution.',
      fields: [
        { id: 'sagittal', type: 'rom', label: 'Amplitudes sagittales (actives)', shortLabel: 'dorsal', bilateral: false, movements: [
          { id: 'flexion', label: 'Flexion thoracique', norm: 30 },
          { id: 'extension', label: 'Extension thoracique', norm: 20 },
        ] },
        { id: 'lateral', type: 'rom', label: 'Rotations et inclinaisons (actives)', shortLabel: 'dorsal', bilateral: true, movements: [
          { id: 'rotation', label: 'Rotation du tronc (assis)', norm: 35 },
          { id: 'inclinaison', label: 'Inclinaison latérale', norm: 25 },
        ] },
        { id: 'ott', type: 'number', label: 'Indice d\'Ott (allongement C7 → C7 + 30 cm en flexion)', pdfLabel: 'Indice d\'Ott', unit: 'cm', min: 0, max: 10,
          step: 0.5, better: 'higher',
          interpret: v => (v < 2 ? 'Raideur dorsale (allongement < 2 cm)' : 'Normal (allongement ≈ 2 à 4 cm)') },
        { id: 'commentaire', type: 'textarea', label: 'Qualité du mouvement, douleur en fin d\'amplitude, raideur segmentaire', pdfLabel: 'Qualité du mouvement', rows: 2 },
      ],
    },
    {
      id: 'dorsal_examen',
      title: 'Rachis dorsal — Palpation et tests',
      fields: [
        { id: 'niveau', type: 'text', label: 'Étage(s) en cause', placeholder: 'ex. T5-T6' },
        { id: 'points_axiaux', type: 'tests', label: 'Palpation axiale (positif = douleur)', pdfLabel: 'Palpation axiale', bilateral: false, tests: [
          { id: 'epineuses', label: 'Pression des épineuses', help: 'Douleur vive, exquise, à la pression d\'une épineuse : avis médical si traumatisme, ostéoporose ou fièvre.' },
          { id: 'pa_segmentaire', label: 'Pression postéro-antérieure segmentaire', help: 'Reproduction de la douleur familière à un étage donné.' },
        ] },
        { id: 'points_lateraux', type: 'tests', label: 'Palpation latérale (positif = douleur)', pdfLabel: 'Palpation latérale', bilateral: true, tests: [
          { id: 'paravertebrale', label: 'Paravertébrale / contracture' },
          { id: 'costo_vertebrale', label: 'Costo-vertébrale / costo-transversaire' },
          { id: 'intercostale', label: 'Intercostale' },
        ] },
        { id: 'ampliation', type: 'number', label: 'Ampliation thoracique (périmètre xiphoïdien, inspiration − expiration)', pdfLabel: 'Ampliation thoracique',
          unit: 'cm', min: 0, max: 15, step: 0.5, better: 'higher',
          interpret: v => (v < 2.5 ? 'Ampliation nettement réduite (< 2,5 cm)' : v < 5 ? 'Ampliation modérément réduite (repère adulte jeune ≥ 5 cm, diminue avec l\'âge)' : 'Ampliation conservée') },
        { id: 'tests', type: 'tests', label: 'Tests', bilateral: false, tests: [
          { id: 'compression_thorax', label: 'Compression thoracique', help: 'Douleur à la compression antéro-postérieure ou latérale du thorax : lésion costale à éliminer.' },
          { id: 'slump', label: 'Slump test', help: 'Positif si symptômes reproduits et modifiés par la flexion cervicale.' },
          { id: 'adams', label: 'Test d\'Adams (gibbosité)', help: 'Flexion antérieure du tronc : gibbosité = scoliose structurale.' },
        ] },
      ],
    },
  ],
};
