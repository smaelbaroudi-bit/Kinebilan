import { opts } from '../helpers.js';

export default {
  id: 'rachis_cervical',
  title: 'Rachis cervical',
  category: 'Musculo-squelettique',
  sections: [
    {
      id: 'cervical_amplitudes',
      title: 'Rachis cervical — Amplitudes',
      fields: [
        { id: 'sagittal', type: 'rom', label: 'Amplitudes sagittales (actives)', bilateral: false, movements: [
          { id: 'flexion', label: 'Flexion', norm: 50 },
          { id: 'extension', label: 'Extension', norm: 60 },
        ] },
        { id: 'lateral', type: 'rom', label: 'Inclinaisons et rotations (actives)', bilateral: true, movements: [
          { id: 'inclinaison', label: 'Inclinaison', norm: 45 },
          { id: 'rotation', label: 'Rotation', norm: 80 },
        ] },
        { id: 'menton_sternum', type: 'number', label: 'Distance menton-sternum en flexion', unit: 'cm', min: 0, max: 30, step: 0.5, better: 'lower' },
        { id: 'flexion_rotation', type: 'tests', label: 'Test de flexion-rotation (C1-C2)', bilateral: true, tests: [
          { id: 'frt', label: 'Flexion-rotation', help: 'Positif si rotation < 32° ou asymétrie > 10° en flexion cervicale maximale.' },
        ] },
        { id: 'commentaire', type: 'textarea', label: 'Qualité du mouvement, douleurs en fin d\'amplitude', rows: 2 },
      ],
    },
    {
      id: 'cervical_musculaire',
      title: 'Rachis cervical — Bilan musculaire',
      fields: [
        { id: 'testing', type: 'mmt', label: 'Testing musculaire', bilateral: true, muscles: [
          { id: 'trapeze_sup', label: 'Trapèze supérieur (C3-C4)' },
          { id: 'deltoide', label: 'Deltoïde (C5)' },
          { id: 'biceps', label: 'Biceps brachial (C5-C6)' },
          { id: 'ext_poignet', label: 'Extenseurs du poignet (C6)' },
          { id: 'triceps', label: 'Triceps brachial (C7)' },
          { id: 'flech_doigts', label: 'Fléchisseurs des doigts (C8)' },
          { id: 'interosseux', label: 'Interosseux (T1)' },
        ] },
        { id: 'flechisseurs_profonds', type: 'measure', label: 'Endurance des fléchisseurs profonds (craniocervical flexion / chin tuck tenu)', unit: 's', min: 0, max: 300, step: 1, better: 'higher',
          interpret: v => (v < 20 ? 'Endurance diminuée (repère : ≈ 38 s chez l\'adulte asymptomatique)' : v < 30 ? 'Endurance limite' : 'Endurance satisfaisante') },
        { id: 'contractures', type: 'textarea', label: 'Contractures / points gâchettes', rows: 2 },
      ],
    },
    {
      id: 'cervical_tests',
      title: 'Rachis cervical — Tests spécifiques',
      fields: [
        { id: 'tests', type: 'tests', label: 'Tests', bilateral: true, tests: [
          { id: 'spurling', label: 'Spurling', help: 'Compression en extension-inclinaison homolatérale : reproduction de la douleur radiculaire.' },
          { id: 'distraction', label: 'Distraction cervicale', help: 'Positif si la traction soulage la douleur radiculaire.' },
          { id: 'ultt_median', label: 'ULTT1 (nerf médian)', help: 'Test neurodynamique du membre supérieur, biais médian.' },
          { id: 'ultt_radial', label: 'ULTT (nerf radial)' },
          { id: 'ultt_ulnaire', label: 'ULTT (nerf ulnaire)' },
          { id: 'bakody', label: 'Signe de Bakody (abduction de l\'épaule)', help: 'Positif si la main sur la tête soulage la douleur radiculaire.' },
          { id: 'hoffmann', label: 'Signe de Hoffmann', help: 'Signe d\'atteinte centrale (myélopathie) : avis médical.' },
        ] },
        { id: 'tests_axiaux', type: 'tests', label: 'Tests de sécurité', bilateral: false, tests: [
          { id: 'sharp_purser', label: 'Sharp-Purser (instabilité C1-C2)' },
          { id: 'lig_alaires', label: 'Ligaments alaires' },
          { id: 'vbi', label: 'Signes vertébro-basilaires (5D 3N)', help: 'Vertiges, diplopie, dysarthrie, dysphagie, drop attacks, nausées, nystagmus, engourdissement.' },
        ] },
        { id: 'neuro', type: 'textarea', label: 'Examen neurologique (dermatomes, réflexes)', rows: 2 },
      ],
    },
    {
      id: 'cervical_questionnaire',
      title: 'Rachis cervical — Neck Disability Index',
      fields: [
        { id: 'ndi', type: 'questionnaire', label: 'Neck Disability Index', scale: 'ndi' },
        { id: 'whiplash', type: 'select', label: 'Coup du lapin : grade QTF', options: opts([
          ['', 'Non concerné'], ['0', '0 — Aucune plainte'], ['1', 'I — Douleur, raideur, sans signe physique'],
          ['2', 'II — Plaintes cervicales et signes musculo-squelettiques'], ['3', 'III — Plaintes cervicales et signes neurologiques'],
          ['4', 'IV — Fracture ou luxation'],
        ]) },
      ],
    },
  ],
};
