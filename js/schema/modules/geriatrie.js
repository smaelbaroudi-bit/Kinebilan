import { opts, fr } from '../helpers.js';

// Vitesse de marche confortable de référence (m/s) — Bohannon & Andrews, Physiotherapy 2011.
const GAIT_NORMS = [
  // [âge max, hommes, femmes]
  [29, 1.36, 1.34], [39, 1.43, 1.34], [49, 1.43, 1.39], [59, 1.43, 1.31], [69, 1.34, 1.24], [79, 1.26, 1.13], [200, 0.97, 0.94],
];

function gaitNorm(ctx) {
  const age = ctx?.ageAns;
  if (typeof age !== 'number' || age < 20) return null;
  const row = GAIT_NORMS.find(r => age <= r[0]);
  const sex = ctx?.patient?.sexe;
  return sex === 'M' ? row[1] : sex === 'F' ? row[2] : (row[1] + row[2]) / 2;
}

function interpretGait(v, ctx) {
  let s = v < 0.6 ? 'Vitesse très réduite (< 0,6 m/s) : dépendance probable dans les déplacements'
    : v < 0.8 ? 'Vitesse réduite (< 0,8 m/s) : marqueur de fragilité, risque d\'événements défavorables'
      : v < 1.0 ? 'Vitesse limite (0,8–1 m/s) : déplacements extérieurs limités'
        : 'Vitesse satisfaisante (≥ 1 m/s)';
  const n = gaitNorm(ctx);
  if (n) s += ` — référence pour l'âge ≈ ${fr(n, 2)} m/s (${Math.round((v / n) * 100)} %)`;
  return s;
}

const ROMBERG_RESULT = opts([
  ['stable', 'Stable, sans oscillation notable'],
  ['oscillations', 'Oscillations sans perte d\'équilibre'],
  ['perte', 'Perte d\'équilibre / pas de tenue'],
]);

export default {
  id: 'geriatrie',
  title: 'Gériatrie — Équilibre et chutes',
  category: 'Gériatrie',
  sections: [
    {
      id: 'geriatrie_chutes',
      title: 'Gériatrie — Chutes',
      fields: [
        { id: 'nb_chutes', type: 'number', label: 'Nombre de chutes (12 derniers mois)', min: 0, max: 100, step: 1, better: 'lower',
          interpret: v => (v >= 2 ? 'Chutes répétées : évaluation multifactorielle recommandée (HAS)' : v === 1 ? 'Chute unique : rechercher les facteurs de risque' : 'Aucune chute déclarée') },
        { id: 'circonstances', type: 'textarea', label: 'Circonstances des chutes (lieu, activité, mécanisme)', rows: 2 },
        { id: 'station_sol', type: 'bool', label: 'Station au sol prolongée (> 1 h) lors d\'une chute' },
        { id: 'traumatisme', type: 'bool', label: 'Chute avec traumatisme (fracture, plaie, hospitalisation)' },
        { id: 'peur_tomber', type: 'radio', label: 'Peur de tomber', options: opts([
          ['aucune', 'Aucune'], ['legere', 'Légère'], ['moderee', 'Modérée'], ['importante', 'Importante, avec restriction d\'activités'],
        ]) },
        { id: 'fes', type: 'questionnaire', label: 'Short FES-I', scale: 'fes_i_court' },
        { id: 'facteurs', type: 'checkboxes', label: 'Facteurs de risque de chute', options: opts([
          ['polymedication', 'Polymédication (≥ 4 médicaments) / psychotropes'],
          ['hypotension', 'Hypotension orthostatique'],
          ['vision', 'Troubles visuels'],
          ['cognitif', 'Troubles cognitifs'],
          ['pieds', 'Problèmes de pieds / chaussage inadapté'],
          ['continence', 'Incontinence / urgenturie'],
          ['denutrition', 'Dénutrition / sarcopénie'],
          ['logement', 'Environnement à risque (tapis, éclairage, escaliers)'],
          ['isolement', 'Vit seul(e)'],
        ]) },
      ],
    },
    {
      id: 'geriatrie_tests',
      title: 'Gériatrie — Tests physiques',
      fields: [
        { id: 'tug', type: 'measure', label: 'Timed Up and Go (TUG)', unit: 's', min: 0, max: 300, step: 0.1, better: 'lower',
          help: 'Se lever d\'un fauteuil, marcher 3 m, faire demi-tour, revenir s\'asseoir, à vitesse habituelle avec l\'aide technique habituelle. '
            + 'Seuil retenu : ≥ 13,5 s = risque de chute augmenté (Shumway-Cook et al., Phys Ther 2000). D\'autres seuils existent selon les '
            + 'recommandations (ex. ≥ 20 s dans la recommandation HAS 2009 sur les chutes répétées, > 15 s dans les recommandations mondiales 2022).',
          interpret: v => (v >= 30 ? 'Mobilité très réduite, dépendance pour les déplacements (≥ 30 s)'
            : v >= 20 ? 'Risque de chute élevé, mobilité réduite (≥ 20 s)'
              : v >= 13.5 ? 'Risque de chute augmenté (≥ 13,5 s)'
                : 'Pas de risque de chute majoré (< 13,5 s)') },
        { id: 'unipodal_g', type: 'measure', label: 'Appui unipodal G', unit: 's', min: 0, max: 60, step: 1, better: 'higher',
          interpret: v => (v < 5 ? 'Risque de chute augmenté (< 5 s)' : 'Normal (≥ 5 s)') },
        { id: 'unipodal_d', type: 'measure', label: 'Appui unipodal D', unit: 's', min: 0, max: 60, step: 1, better: 'higher',
          interpret: v => (v < 5 ? 'Risque de chute augmenté (< 5 s)' : 'Normal (≥ 5 s)') },
        { id: 'info_romberg', type: 'info', text: 'Test de Romberg : pieds joints, bras le long du corps, 30 s yeux ouverts puis 30 s yeux fermés.' },
        { id: 'romberg_yo', type: 'radio', label: 'Romberg yeux ouverts', options: ROMBERG_RESULT },
        { id: 'romberg_yo_duree', type: 'measure', label: 'Romberg yeux ouverts — durée tenue', pdfLabel: 'Romberg YO (durée)', unit: 's', min: 0, max: 60, step: 1, better: 'higher' },
        { id: 'romberg_yf', type: 'radio', label: 'Romberg yeux fermés', options: ROMBERG_RESULT,
          help: 'Signe de Romberg positif si la perte d\'équilibre apparaît ou s\'aggrave nettement à la fermeture des yeux (atteinte proprioceptive).' },
        { id: 'romberg_yf_duree', type: 'measure', label: 'Romberg yeux fermés — durée tenue', pdfLabel: 'Romberg YF (durée)', unit: 's', min: 0, max: 60, step: 1, better: 'higher' },
        { id: 'sts5', type: 'measure', label: 'Test assis-debout 5 fois (5 × STS)', unit: 's', min: 0, max: 120, step: 0.1, better: 'lower',
          help: 'Bras croisés sur la poitrine, chaise standard ; chronométrer 5 levers complets.',
          interpret: v => (v > 15 ? 'Risque de chute augmenté (> 15 s)' : 'Performance satisfaisante (≤ 15 s)') },
        { id: 'sts5_impossible', type: 'bool', label: 'Assis-debout sans les bras impossible' },
        { id: 'vitesse_protocole', type: 'radio', label: 'Protocole de vitesse de marche', options: opts([['4m', '4 mètres'], ['10m', '10 mètres']]) },
        { id: 'vitesse_marche', type: 'measure', label: 'Vitesse de marche (confortable)', unit: 'm/s', min: 0, max: 3, step: 0.01, better: 'higher',
          help: 'Distance parcourue / temps, départ lancé de préférence.', interpret: interpretGait },
        { id: 'releve_sol', type: 'bool', label: 'Se relève seul(e) du sol' },
        { id: 'releve_desc', type: 'textarea', label: 'Relevé du sol : stratégie, aides', rows: 2 },
        { id: 'double_tache', type: 'bool', label: 'Arrêt de la marche lors d\'une double tâche (Stops walking when talking)', pdfLabel: 'Arrêt en double tâche' },
      ],
    },
    {
      id: 'geriatrie_tinetti',
      title: 'Gériatrie — Test de Tinetti',
      fields: [
        { id: 'tinetti', type: 'questionnaire', label: 'Tinetti (POMA)', scale: 'tinetti' },
      ],
    },
  ],
};
