import { opts, pairNumbers } from '../helpers.js';

export default {
  id: 'atm',
  title: 'ATM / mâchoire',
  category: 'Musculo-squelettique',
  sections: [
    {
      id: 'atm_mobilite',
      title: 'ATM — Mobilité mandibulaire',
      fields: [
        { id: 'ouverture', type: 'measure', label: 'Ouverture buccale active (inter-incisive)', unit: 'mm', min: 0, max: 80, step: 1, better: 'higher',
          help: 'Distance entre les bords libres des incisives centrales, chevauchement incisif ajouté.',
          interpret: v => (v < 30 ? 'Limitation importante (< 30 mm)' : v < 40 ? 'Limitation modérée (< 40 mm)' : v <= 55 ? 'Normale (≈ 40–50 mm)' : 'Hypermobilité possible (> 55 mm)') },
        { id: 'ouverture_passive', type: 'number', label: 'Ouverture passive (assistée)', unit: 'mm', min: 0, max: 80, step: 1, better: 'higher' },
        { id: 'propulsion', type: 'number', label: 'Propulsion', unit: 'mm', min: 0, max: 20, step: 1, better: 'higher',
          interpret: v => (v < 7 ? 'Diminuée (normale ≈ 7–10 mm)' : 'Normale (≈ 7–10 mm)') },
        ...pairNumbers('diduction', 'Diduction', { unit: 'mm', min: 0, max: 20, step: 1, better: 'higher',
          interpret: v => (v < 7 ? 'Diminuée (normale ≈ 8–12 mm, ≈ 1/4 de l\'ouverture)' : 'Normale') }),
        { id: 'trajectoire', type: 'radio', label: 'Trajectoire d\'ouverture', options: opts([
          ['rectiligne', 'Rectiligne'],
          ['deviation_g', 'Déviation à gauche (retour sur la ligne médiane)'],
          ['deviation_d', 'Déviation à droite (retour sur la ligne médiane)'],
          ['deflexion_g', 'Déflexion à gauche (sans retour)'],
          ['deflexion_d', 'Déflexion à droite (sans retour)'],
        ]) },
        { id: 'douleur_mvt', type: 'textarea', label: 'Douleur provoquée par les mouvements (familière ou non)', rows: 2 },
      ],
    },
    {
      id: 'atm_examen',
      title: 'ATM — Bruits et palpation',
      fields: [
        { id: 'bruits_g', type: 'checkboxes', label: 'Bruits articulaires G', options: opts([
          ['claquement_ouv', 'Claquement à l\'ouverture'], ['claquement_ferm', 'Claquement à la fermeture'], ['reciproque', 'Claquement réciproque'], ['crepitation', 'Crépitations'],
        ]) },
        { id: 'bruits_d', type: 'checkboxes', label: 'Bruits articulaires D', options: opts([
          ['claquement_ouv', 'Claquement à l\'ouverture'], ['claquement_ferm', 'Claquement à la fermeture'], ['reciproque', 'Claquement réciproque'], ['crepitation', 'Crépitations'],
        ]) },
        { id: 'blocage', type: 'radio', label: 'Blocage', options: opts([
          ['aucun', 'Aucun'], ['ferme', 'Blocage bouche fermée (épisodes)'], ['ouvert', 'Blocage bouche ouverte (luxation)'],
        ]) },
        { id: 'palpation', type: 'tests', label: 'Douleur à la palpation (positif = douleur)', bilateral: true, tests: [
          { id: 'masseter', label: 'Masséter' },
          { id: 'temporal', label: 'Temporal' },
          { id: 'atm_lat', label: 'ATM — pôle latéral' },
          { id: 'atm_post', label: 'ATM — rétro-condylien (conduit auditif)' },
          { id: 'pterygoidien_lat', label: 'Ptérygoïdien latéral (test contre résistance)' },
          { id: 'pterygoidien_med', label: 'Ptérygoïdien médial' },
          { id: 'digastrique', label: 'Digastrique / sus-hyoïdiens' },
          { id: 'scm', label: 'Sterno-cléido-mastoïdien' },
          { id: 'trapeze', label: 'Trapèze supérieur / sous-occipitaux' },
        ] },
        { id: 'occlusion', type: 'textarea', label: 'Occlusion, état dentaire, gouttière', rows: 2 },
      ],
    },
    {
      id: 'atm_contexte',
      title: 'ATM — Facteurs associés',
      fields: [
        { id: 'parafonctions', type: 'checkboxes', label: 'Habitudes parafonctionnelles', options: opts([
          ['bruxisme_nuit', 'Bruxisme nocturne (grincement)'], ['serrement_jour', 'Serrement diurne'], ['onychophagie', 'Onychophagie'],
          ['mastication', 'Mastication de chewing-gum / objets'], ['joue', 'Mordillement des joues / lèvres'],
          ['appui_menton', 'Appui du menton sur la main'], ['respiration_buccale', 'Respiration buccale'], ['langue', 'Position basse / interposition de la langue'],
        ]) },
        { id: 'cephalees', type: 'bool', label: 'Céphalées' },
        { id: 'cephalees_desc', type: 'textarea', label: 'Céphalées : localisation (temporale…), fréquence, lien avec la mâchoire', rows: 2,
          showIf: { field: 'cephalees', equals: true } },
        { id: 'otologiques', type: 'checkboxes', label: 'Signes associés', options: opts([
          ['otalgie', 'Otalgie'], ['acouphenes', 'Acouphènes'], ['plenitude', 'Sensation d\'oreille bouchée'], ['vertiges', 'Vertiges'],
        ]) },
        { id: 'posture', type: 'textarea', label: 'Posture cervico-céphalique associée (antéposition de la tête, cervicalgies)', rows: 2 },
        { id: 'stress', type: 'bool', label: 'Stress / anxiété rapportés' },
      ],
    },
  ],
};
