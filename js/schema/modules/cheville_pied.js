import { opts, pairNumbers } from '../helpers.js';

export default {
  id: 'cheville_pied',
  title: 'Cheville, pied',
  category: 'Musculo-squelettique',
  sections: [
    {
      id: 'cheville_amplitudes',
      title: 'Cheville, pied — Amplitudes',
      fields: [
        { id: 'amplitudes', type: 'rom', label: 'Amplitudes passives', bilateral: true, movements: [
          { id: 'flexion_dorsale', label: 'Flexion dorsale (genou tendu)', norm: 20 },
          { id: 'flexion_dorsale_flechi', label: 'Flexion dorsale (genou fléchi)', norm: 30 },
          { id: 'flexion_plantaire', label: 'Flexion plantaire', norm: 50 },
          { id: 'inversion', label: 'Inversion', norm: 35 },
          { id: 'eversion', label: 'Éversion', norm: 15 },
          { id: 'hallux_ext', label: 'Extension de l\'hallux (MTP1)', norm: 70 },
        ] },
        ...pairNumbers('lunge', 'Lunge test (weight-bearing lunge, distance orteil-mur)', { measure: true, unit: 'cm', min: 0, max: 25, step: 0.5, better: 'higher',
          interpret: v => (v < 9 ? 'Flexion dorsale en charge limitée (< 9–10 cm)' : 'Flexion dorsale en charge satisfaisante (≥ 9–10 cm) ; asymétrie > 1,5 cm significative') }),
      ],
    },
    {
      id: 'cheville_musculaire',
      title: 'Cheville, pied — Bilan musculaire',
      fields: [
        { id: 'testing', type: 'mmt', label: 'Testing musculaire', bilateral: true, muscles: [
          { id: 'tibial_ant', label: 'Tibial antérieur' },
          { id: 'triceps_sural', label: 'Triceps sural' },
          { id: 'tibial_post', label: 'Tibial postérieur' },
          { id: 'fibulaires', label: 'Court et long fibulaires' },
          { id: 'ehl', label: 'Long extenseur de l\'hallux' },
          { id: 'fhl', label: 'Long fléchisseur de l\'hallux' },
        ] },
        ...pairNumbers('heel_rise', 'Heel rise test (montées sur pointe unipodales)', { unit: 'rép.', min: 0, max: 100, step: 1, better: 'higher',
          help: 'Nombre de répétitions jusqu\'à épuisement ; repère adulte ≈ 25.' }),
        ...pairNumbers('unipodal', 'Appui unipodal yeux fermés', { unit: 's', min: 0, max: 60, step: 1, better: 'higher' }),
        { id: 'proprioception', type: 'textarea', label: 'Proprioception, Star Excursion / Y-Balance test', rows: 2 },
      ],
    },
    {
      id: 'cheville_tests',
      title: 'Cheville, pied — Tests spécifiques',
      fields: [
        { id: 'ottawa', type: 'checkboxes', label: 'Règles d\'Ottawa (traumatisme récent)', help: 'Un critère présent justifie une radiographie.', options: opts([
          ['malleole_lat', 'Douleur à la palpation du bord postérieur ou de la pointe de la malléole latérale (6 cm distaux)'],
          ['malleole_med', 'Douleur à la palpation du bord postérieur ou de la pointe de la malléole médiale (6 cm distaux)'],
          ['base_m5', 'Douleur à la palpation de la base du 5e métatarsien'],
          ['naviculaire', 'Douleur à la palpation de l\'os naviculaire'],
          ['appui', 'Impossibilité de faire 4 pas en charge (immédiatement et à l\'examen)'],
        ]) },
        { id: 'ottawa_conduite', type: 'textarea', label: 'Conduite tenue (avis médical, radiographie)', rows: 2, showIf: { field: 'ottawa', notEmpty: true } },
        { id: 'tests', type: 'tests', label: 'Tests', bilateral: true, tests: [
          { id: 'tiroir_ant', label: 'Tiroir antérieur (LTFA)', help: 'Translation antérieure du talus à 10–20° de flexion plantaire ; à réaliser 4–5 jours après le traumatisme.' },
          { id: 'talar_tilt', label: 'Talar tilt (varus forcé, LCF)' },
          { id: 'squeeze', label: 'Squeeze test (syndesmose)', help: 'Compression tibia-fibula à mi-jambe : douleur distale = lésion de la syndesmose.' },
          { id: 'rot_ext', label: 'Rotation externe forcée (Kleiger)', help: 'Douleur antéro-latérale : syndesmose.' },
          { id: 'thompson', label: 'Thompson', help: 'Pression du mollet sans flexion plantaire = rupture du tendon calcanéen.' },
          { id: 'windlass', label: 'Windlass test (aponévrose plantaire)' },
          { id: 'tinel_tarsien', label: 'Tinel au canal tarsien' },
          { id: 'morton', label: 'Signe de Mulder (névrome de Morton)' },
        ] },
        { id: 'statique', type: 'textarea', label: 'Statique du pied (plat, creux, valgus de l\'arrière-pied, hallux valgus), chaussage', rows: 2 },
      ],
    },
    {
      id: 'cheville_questionnaire',
      title: 'Cheville, pied — Instabilité (CAIT)',
      fields: [
        { id: 'cote', type: 'radio', label: 'Cheville évaluée', options: opts([['g', 'Gauche'], ['d', 'Droite']]) },
        { id: 'cait', type: 'questionnaire', label: 'Cumberland Ankle Instability Tool', scale: 'cait' },
      ],
    },
  ],
};
