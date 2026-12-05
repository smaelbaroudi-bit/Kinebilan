// Small builders for schema definitions (no DOM, no dependencies).

/** opts([['a','Libellé A'], ...]) or opts(['A', 'B']) -> [{value,label}] */
export function opts(list) {
  return list.map(o => (Array.isArray(o) ? { value: o[0], label: o[1] } : { value: o, label: o }));
}

/** Numeric options for questionnaire items: scored([[0,'...'],[1,'...']]) */
export function scored(list) {
  return list.map(([value, label]) => ({ value, label }));
}

/** Two number fields (gauche / droite) sharing the same settings. */
export function pairNumbers(idPrefix, label, props = {}) {
  return [
    { id: `${idPrefix}_g`, type: props.measure ? 'measure' : 'number', label: `${label} G`, ...strip(props) },
    { id: `${idPrefix}_d`, type: props.measure ? 'measure' : 'number', label: `${label} D`, ...strip(props) },
  ];
}

function strip(p) {
  const { measure, ...rest } = p;
  return rest;
}

/** Locale number formatting for interpretations: 1.5 -> '1,5' */
export function fr(n, digits = 1) {
  if (n === null || n === undefined || Number.isNaN(n)) return '';
  const r = Math.round(n * 10 ** digits) / 10 ** digits;
  return String(r).replace('.', ',');
}

export const isNum = v => typeof v === 'number' && Number.isFinite(v);

/** Reads a value of another section of the current bilan (for interpret()). */
export function bilanValue(ctx, sectionId, fieldId) {
  return ctx?.bilan?.data?.[sectionId]?.[fieldId];
}

export const ASHWORTH_OPTIONS = opts([
  ['0', '0 — Pas d\'augmentation du tonus'],
  ['1', '1 — Légère augmentation (accrochage puis relâchement, ou résistance minime en fin de course)'],
  ['1+', '1+ — Légère augmentation (accrochage suivi d\'une résistance minime sur moins de la moitié de la course)'],
  ['2', '2 — Augmentation plus marquée sur la majeure partie de la course, mobilisation aisée'],
  ['3', '3 — Augmentation importante, mobilisation passive difficile'],
  ['4', '4 — Segment fixé en flexion ou en extension'],
]);

/**
 * Single showIf rule (also used by the form, js/ui/form-renderer.js): a field hidden by `showIf` is ignored
 * everywhere (PDF, synthèse, indicateurs d'évolution), even if a stale value is still stored.
 */
export function isFieldVisible(field, sectionValues = {}) {
  const cond = field && field.showIf;
  if (!cond) return true;
  const v = (sectionValues || {})[cond.field];
  if ('equals' in cond) {
    if (Array.isArray(cond.equals)) return cond.equals.includes(v);
    if (Array.isArray(v)) return v.includes(cond.equals);
    return v === cond.equals;
  }
  if (cond.notEmpty) {
    if (Array.isArray(v)) return v.some(x => x !== 'aucun'); // « Aucun » seul = rien à préciser
    if (v === null || v === undefined || v === '') return false;
    if (typeof v === 'object') return Object.keys(v).length > 0;
    return true;
  }
  return true;
}

// ---------------------------------------------------------------------------
// V1.1 — Questions courtes réutilisées par les sections `<module>_interrogatoire` (bilan adaptatif).
// Chaque appel renvoie un NOUVEL objet champ (aucun partage d'objet entre sections).
// ---------------------------------------------------------------------------

export const Q = {
  infiltrations: (label = 'Infiltration(s) déjà réalisée(s)') => ({ id: 'infiltrations', type: 'radio', label, pdfLabel: 'Infiltrations',
    options: opts([['aucune', 'Aucune'], ['une', 'Une'], ['plusieurs', 'Plusieurs']]) }),
  appui: () => ({ id: 'appui', type: 'radio', label: 'Appui autorisé', pdfLabel: 'Appui', options: opts([
    ['complet', 'Appui complet'], ['partiel', 'Appui partiel (préciser la charge dans les consignes)'], ['decharge', 'Décharge (sans appui)'],
  ]) }),
  traitementTrauma: (extra = []) => ({ id: 'traitement_trauma', type: 'radio', label: 'Traitement de la lésion', pdfLabel: 'Traitement',
    options: opts([['orthopedique', 'Orthopédique (immobilisation)'], ['osteosynthese', 'Chirurgical (ostéosynthèse)'], ...extra]) }),
  immobilisation: () => ({ id: 'immobilisation_semaines', type: 'number', label: 'Durée d\'immobilisation', pdfLabel: 'Immobilisation',
    unit: 'semaines', min: 0, max: 52, step: 1 }),
  consolidation: () => ({ id: 'consolidation', type: 'radio', label: 'Consolidation', options: opts([
    ['acquise', 'Acquise (contrôle radiologique)'], ['en_cours', 'En cours'], ['inconnue', 'Non précisée'],
  ]) }),
  mobilisation: (extra = []) => ({ id: 'mobilisation_autorisee', type: 'checkboxes', label: 'Travail autorisé par le chirurgien / le médecin',
    pdfLabel: 'Travail autorisé', options: opts([
      ['passif', 'Mobilisation passive'], ['actif_aide', 'Actif aidé'], ['actif', 'Actif libre'], ['renforcement', 'Renforcement'], ...extra,
    ]) }),
  projetChir: () => ({ id: 'projet_chir', type: 'radio', label: 'Projet chirurgical', options: opts([
    ['aucun', 'Aucun'], ['discute', 'Discuté / avis en attente'], ['programme', 'Intervention programmée (préparation)'],
  ]) }),
  chargeSport: () => ({ id: 'charge_recente', type: 'bool', label: 'Augmentation récente de la charge (entraînement, travail, marche)',
    pdfLabel: 'Hausse récente de la charge' }),
  orthese: (label = 'Orthèse / attelle portée') => ({ id: 'orthese', type: 'bool', label, pdfLabel: 'Orthèse' }),
  postopSuites: (extra = []) => ({ id: 'suites', type: 'checkboxes', label: 'Suites opératoires', pdfLabel: 'Suites opératoires', options: [
    { value: 'simples', label: 'Suites simples', exclusive: true },
    ...opts([['phlebite', 'Phlébite / embolie'], ['infection', 'Infection / reprise chirurgicale'], ['raideur', 'Raideur précoce'], ...extra]),
  ] }),
};
