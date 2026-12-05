import { opts, pairNumbers, Q } from '../helpers.js';

export default {
  id: 'coude_poignet_main',
  title: 'Coude, poignet, main',
  category: 'Musculo-squelettique',
  sections: [
    {
      // V1.1 — Questions propres aux profils cliniques (coude, poignet-main). Imprimées seulement si renseignées.
      id: 'coude_poignet_main_interrogatoire',
      title: 'Coude, poignet, main — Interrogatoire spécifique',
      fields: [
        { id: 'gestes_repetes', type: 'bool', label: 'Gestes répétés / préhension en force (travail, outils, raquette)', pdfLabel: 'Gestes répétés' },
        Q.infiltrations(),
        { id: 'cervical_associe', type: 'bool', label: 'Cervicalgie ou douleur irradiée du cou associée', pdfLabel: 'Cervicalgie associée' },
        { id: 'paresthesies_ulnaires', type: 'bool', label: 'Fourmillements des 4e et 5e doigts (nerf ulnaire)', pdfLabel: 'Paresthésies ulnaires' },
        { id: 'paresthesies_nocturnes', type: 'bool', label: 'Fourmillements nocturnes réveillant le patient (soulagés en secouant la main)',
          pdfLabel: 'Paresthésies nocturnes' },
        { id: 'territoire', type: 'radio', label: 'Territoire des fourmillements', pdfLabel: 'Territoire', options: opts([
          ['median', 'Pouce, index, majeur (nerf médian)'], ['ulnaire', 'Annulaire, auriculaire (nerf ulnaire)'], ['tous', 'Tous les doigts / mal systématisé'],
        ]) },
        { id: 'maladresse', type: 'bool', label: 'Maladresse, lâchage d\'objets' },
        { id: 'post_partum', type: 'bool', label: 'Grossesse récente / portage d\'un nourrisson', pdfLabel: 'Post-partum / portage' },
        Q.orthese('Orthèse portée (repos nocturne ou fonction)'),
        { id: 'atteinte_bilaterale', type: 'bool', label: 'Atteinte bilatérale ou arthrose d\'autres doigts', pdfLabel: 'Atteinte bilatérale / polyarticulaire' },
        { id: 'doigts_atteints', type: 'checkboxes', label: 'Doigt(s) atteint(s)', options: opts([
          ['pouce', 'Pouce'], ['index', 'Index'], ['majeur', 'Majeur'], ['annulaire', 'Annulaire'], ['auriculaire', 'Auriculaire'],
        ]) },
        { id: 'lesion_doigt', type: 'radio', label: 'Type de lésion du doigt', pdfLabel: 'Lésion', options: opts([
          ['entorse', 'Entorse / luxation (IPP, MCP)'], ['flechisseur', 'Lésion d\'un tendon fléchisseur (réparé)'],
          ['extenseur', 'Lésion d\'un tendon extenseur (maillet, boutonnière)'], ['fracture', 'Fracture de phalange / métacarpien'], ['autre', 'Autre'],
        ]) },
        { id: 'protocole', type: 'radio', label: 'Protocole de rééducation prescrit', pdfLabel: 'Protocole', options: opts([
          ['actif_precoce', 'Mobilisation active précoce protégée'], ['passif_protege', 'Mobilisation passive protégée'],
          ['immobilisation', 'Immobilisation stricte puis mobilisation'], ['libre', 'Pas de restriction'],
        ]) },
        Q.traitementTrauma([['prothese', 'Prothèse / arthroplastie'], ['arthrolyse', 'Arthrolyse']]),
        Q.immobilisation(),
        Q.consolidation(),
        Q.mobilisation([['port_charges', 'Port de charges']]),
        { id: 'sdrc', type: 'checkboxes', label: 'Signes évocateurs d\'un syndrome douloureux régional complexe (SDRC)', pdfLabel: 'Signes de SDRC', options: [
          { value: 'aucun', label: 'Aucun signe', exclusive: true },
          ...opts([
            ['douleur', 'Douleur disproportionnée'], ['oedeme', 'Œdème persistant'], ['vasomoteur', 'Troubles vasomoteurs / sudoraux (couleur, chaleur)'],
            ['raideur_doigts', 'Raideur des doigts'], ['allodynie', 'Allodynie (douleur au simple toucher)'],
          ]),
        ] },
      ],
    },
    {
      id: 'cpm_amplitudes',
      title: 'Coude, poignet, main — Amplitudes',
      fields: [
        { id: 'coude', type: 'rom', label: 'Coude et avant-bras', bilateral: true, movements: [
          { id: 'flexion', label: 'Flexion du coude', norm: 145 },
          { id: 'deficit_ext', label: 'Déficit d\'extension du coude', norm: 0, better: 'lower' },
          { id: 'pronation', label: 'Pronation', norm: 80 },
          { id: 'supination', label: 'Supination', norm: 80 },
        ] },
        { id: 'poignet', type: 'rom', label: 'Poignet', bilateral: true, movements: [
          { id: 'flexion', label: 'Flexion du poignet', norm: 80 },
          { id: 'extension', label: 'Extension du poignet', norm: 70 },
          { id: 'inc_radiale', label: 'Inclinaison radiale', norm: 20 },
          { id: 'inc_ulnaire', label: 'Inclinaison ulnaire', norm: 30 },
        ] },
        ...pairNumbers('kapandji', 'Opposition du pouce (Kapandji)', { unit: '/10', min: 0, max: 10, step: 1, better: 'higher',
          help: '0 = pulpe du pouce sur la face latérale de P1 de l\'index ; 10 = pli palmaire distal.' }),
        ...pairNumbers('dpp', 'Distance pulpe-pli palmaire (doigt le plus raide)', { unit: 'cm', min: 0, max: 15, step: 0.5, better: 'lower' }),
        { id: 'doigts', type: 'textarea', label: 'Amplitudes des doigts (MCP, IPP, IPD)', rows: 3 },
      ],
    },
    {
      id: 'cpm_musculaire',
      title: 'Coude, poignet, main — Force',
      fields: [
        ...pairNumbers('jamar', 'Force de préhension (dynamomètre)', { unit: 'kg', min: 0, max: 90, step: 0.5, better: 'higher',
          help: 'Dynamomètre type Jamar, position 2, moyenne de 3 essais.' }),
        ...pairNumbers('pince', 'Force de pince (pinch)', { unit: 'kg', min: 0, max: 20, step: 0.5, better: 'higher' }),
        { id: 'testing', type: 'mmt', label: 'Testing musculaire', bilateral: true, muscles: [
          { id: 'biceps', label: 'Biceps brachial' },
          { id: 'triceps', label: 'Triceps brachial' },
          { id: 'flech_poignet', label: 'Fléchisseurs du poignet' },
          { id: 'ext_poignet', label: 'Extenseurs du poignet' },
          { id: 'fds', label: 'Fléchisseur superficiel des doigts' },
          { id: 'fdp', label: 'Fléchisseur profond des doigts' },
          { id: 'edc', label: 'Extenseur commun des doigts' },
          { id: 'opposant', label: 'Court abducteur / opposant du pouce' },
          { id: 'interosseux', label: 'Interosseux' },
        ] },
      ],
    },
    {
      id: 'cpm_tests',
      title: 'Coude, poignet, main — Tests spécifiques',
      fields: [
        { id: 'coude', type: 'tests', label: 'Coude', bilateral: true, tests: [
          { id: 'cozen', label: 'Cozen (épicondylalgie latérale)', help: 'Extension du poignet contre résistance, poing fermé : douleur épicondylienne.' },
          { id: 'mill', label: 'Mill', help: 'Étirement passif des épicondyliens latéraux.' },
          { id: 'maudsley', label: 'Maudsley', help: 'Extension contrariée du majeur.' },
          { id: 'golfer', label: 'Épicondylalgie médiale (golfer\'s elbow)' },
          { id: 'tinel_coude', label: 'Tinel au coude (nerf ulnaire)' },
          { id: 'flexion_coude', label: 'Test de flexion du coude (syndrome cubital)' },
          { id: 'valgus', label: 'Stress en valgus / varus' },
        ] },
        { id: 'poignet_main', type: 'tests', label: 'Poignet et main', bilateral: true, tests: [
          { id: 'finkelstein', label: 'Finkelstein (De Quervain)', help: 'Pouce fléchi dans le poing, inclinaison ulnaire : douleur styloïde radiale.' },
          { id: 'phalen', label: 'Phalen', help: 'Flexion maximale des poignets 60 s : paresthésies du territoire médian.' },
          { id: 'phalen_inverse', label: 'Phalen inversé' },
          { id: 'tinel_carpe', label: 'Tinel au canal carpien', help: 'Percussion : paresthésies dans le territoire du nerf médian.' },
          { id: 'durkan', label: 'Durkan (compression carpienne)' },
          { id: 'watson', label: 'Watson (instabilité scapho-lunaire)' },
          { id: 'grind', label: 'Grind test (rhizarthrose)', help: 'Compression-rotation de la trapézo-métacarpienne.' },
          { id: 'froment', label: 'Signe de Froment (nerf ulnaire)' },
          { id: 'allen', label: 'Test d\'Allen (perméabilité artérielle)' },
        ] },
        { id: 'sensibilite', type: 'textarea', label: 'Sensibilité (territoires médian, ulnaire, radial ; discrimination 2 points)', rows: 2 },
      ],
    },
    {
      id: 'cpm_questionnaire',
      title: 'Coude, poignet, main — QuickDASH',
      fields: [
        { id: 'quickdash', type: 'questionnaire', label: 'QuickDASH', scale: 'quickdash' },
      ],
    },
  ],
};
