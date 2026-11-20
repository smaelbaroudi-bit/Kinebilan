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
