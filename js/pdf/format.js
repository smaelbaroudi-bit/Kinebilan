// Field value -> pdfmake content helpers (pure, no DOM, testable under Node).
import { formatDateFR } from '../utils.js';

export const COLORS = {
  accent: '#0f766e',
  accentLight: '#e8f3f1',
  text: '#1f2933',
  muted: '#4b5560',
  faint: '#6f7a83',
  rule: '#d5dcdf',
  ruleLight: '#e6eaec',
  headFill: '#eef4f3',
  good: '#15803d',
  bad: '#b91c1c',
};

const SIMPLE_TYPES = new Set(['text', 'textarea', 'number', 'measure', 'date', 'select', 'radio',
  'checkboxes', 'bool', 'eva', 'questionnaire']);
const TABLE_TYPES = new Set(['rom', 'mmt', 'tests']);

// ---------- generic helpers ----------

export function fmtNum(n, maxDigits = 2) {
  if (typeof n !== 'number' || !isFinite(n)) return '';
  return n.toLocaleString('fr-FR', { maximumFractionDigits: maxDigits, useGrouping: false });
}

export function toNumber(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v.replace(',', '.'));
    return isFinite(n) ? n : null;
  }
  return null;
}

function isBlank(v) {
  return v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
}

function sideEntries(value) {
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).filter(([, e]) => e && typeof e === 'object' &&
    ['g', 'd', 'v'].some(k => !isBlank(e[k])));
}

/** Human-readable fallback for unknown values (never throws). */
export function readable(v, depth = 0) {
  if (isBlank(v)) return '';
  if (typeof v === 'boolean') return v ? 'Oui' : 'Non';
  if (typeof v === 'number') return fmtNum(v);
  if (typeof v === 'string') return v;
  if (depth > 3) return '…';
  if (Array.isArray(v)) return v.map(x => readable(x, depth + 1)).filter(Boolean).join(' · ');
  if (typeof v === 'object') {
    return Object.entries(v).map(([k, x]) => {
      const s = readable(x, depth + 1);
      return s ? `${k} : ${s}` : '';
    }).filter(Boolean).join(' ; ');
  }
  try { return JSON.stringify(v); } catch { return String(v); }
}

export function optionLabel(field, val) {
  const opt = (field.options || []).find(o => o && String(o.value) === String(val));
  return opt ? String(opt.label ?? opt.value) : readable(val);
}

// ---------- visibility ----------

export function isFilled(field, value) {
  switch (field.type) {
    case 'info': return false;
    case 'text': case 'textarea': case 'date': case 'select': case 'radio':
      return !isBlank(value) && typeof value !== 'object';
    case 'number': case 'measure': case 'eva':
      return toNumber(value) !== null;
    case 'checkboxes':
      return Array.isArray(value) ? value.some(v => !isBlank(v)) : !isBlank(value);
    case 'bool':
      return value === true || value === false;
    case 'rom': case 'mmt': case 'tests':
      return sideEntries(value).length > 0;
    case 'questionnaire':
      return !!(value && value.answers && Object.keys(value.answers).length);
    case 'bodychart':
      return !!(value && Array.isArray(value.marks) && value.marks.length);
    default:
      if (isBlank(value)) return false;
      if (Array.isArray(value)) return value.length > 0;
      if (typeof value === 'object') return Object.keys(value).length > 0;
      return true;
  }
}

/** Evaluates field.showIf against the section values (hidden fields are not printed). */
export function isVisible(field, sectionValues) {
  const cond = field.showIf;
  if (!cond || !cond.field) return true;
  const other = sectionValues ? sectionValues[cond.field] : undefined;
  if (cond.notEmpty) {
    if (isBlank(other)) return false;
    if (Array.isArray(other) && !other.length) return false;
  }
  if ('equals' in cond) {
    const wanted = Array.isArray(cond.equals) ? cond.equals : [cond.equals];
    const have = Array.isArray(other) ? other : [other];
    return have.some(h => wanted.some(w => w === h || String(w) === String(h)));
  }
  return true;
}

export function fieldKind(field) {
  if (SIMPLE_TYPES.has(field.type)) return 'simple';
  if (TABLE_TYPES.has(field.type)) return 'table';
  if (field.type === 'bodychart') return 'bodychart';
  return 'simple'; // unknown types: readable text in the label/value grid
}

// ---------- simple values (right column of label/value grid) ----------

function evaBar(n, max = 10) {
  const w = 90, hgt = 6;
  const ratio = Math.max(0, Math.min(1, n / max));
  return {
    canvas: [
      { type: 'rect', x: 0, y: 0, w, h: hgt, r: 3, lineWidth: 0.6, lineColor: '#9aa5ad', color: '#ffffff' },
      ...(ratio > 0 ? [{ type: 'rect', x: 0, y: 0, w: Math.max(hgt, w * ratio), h: hgt, r: 3, color: '#4b5563' }] : []),
    ],
    width: w, margin: [0, 3, 0, 0],
  };
}

function interpretText(field, n, ctx) {
  if (typeof field.interpret !== 'function') return '';
  try { return String(field.interpret(n, ctx) || ''); } catch { return ''; }
}

export function formatQuestionnaire(field, value, ctx, scales) {
  const scale = scales && scales[field.scale];
  if (!scale) return { text: readable(value && value.answers), color: COLORS.muted };
  let res = null;
  try { res = scale.compute(value.answers || {}, ctx); } catch { res = null; }
  const parts = [];
  if (res && typeof res.score === 'number') {
    let s;
    if (res.unit === '%') s = `${fmtNum(res.score, 1)} %`;
    else if (typeof res.max === 'number') s = `${fmtNum(res.score, 1)}/${fmtNum(res.max)}${res.unit === 'pts' ? ' pts' : ''}`;
    else s = `${fmtNum(res.score, 1)}${res.unit === 'pts' ? ' pts' : ''}`;
    parts.push({ text: s, bold: true });
  } else {
    parts.push({ text: 'Score non calculable', color: COLORS.muted });
  }
  if (res && res.interpretation) parts.push({ text: ` — ${res.interpretation}`, italics: true });
  if (res && res.complete === false) parts.push({ text: '  (incomplet)', color: COLORS.muted, italics: true, fontSize: 8.5 });
  const stack = [{ text: parts }];
  return { stack };
}

export function formatSimpleValue(field, value, ctx, scales) {
  switch (field.type) {
    case 'text': case 'textarea':
      return { text: String(value).trim() };
    case 'date':
      return { text: formatDateFR(String(value)) };
    case 'number': case 'measure': {
      const n = toNumber(value);
      const parts = [{ text: fmtNum(n), bold: true }];
      if (field.unit) parts.push({ text: (field.unit === '°' ? '' : ' ') + field.unit });
      const interp = interpretText(field, n, ctx);
      if (interp) parts.push({ text: `  —  ${interp}`, italics: true, color: COLORS.muted });
      return { text: parts };
    }
    case 'eva': {
      const n = toNumber(value);
      const max = typeof field.max === 'number' ? field.max : 10;
      return {
        columns: [
          { text: [{ text: fmtNum(n, 1), bold: true }, `/${max}`], width: 36 },
          evaBar(n, max),
          { text: '' },
        ], columnGap: 6,
      };
    }
    case 'select': case 'radio':
      return { text: optionLabel(field, value) };
    case 'checkboxes': {
      const labels = (Array.isArray(value) ? value : [value]).filter(v => !isBlank(v)).map(v => optionLabel(field, v));
      const long = labels.length > 5 || labels.some(l => l.length > 45);
      return long ? { ul: labels, margin: [0, 0, 0, 0] } : { text: labels.join('  ·  ') };
    }
    case 'bool':
      return { text: value ? 'Oui' : 'Non' };
    case 'questionnaire':
      return formatQuestionnaire(field, value, ctx, scales);
    default:
      return { text: readable(value) };
  }
}

// ---------- bilateral tables ----------

const tableLayout = {
  hLineWidth: (i, node) => (i === 0 || i === node.table.body.length) ? 0.6 : (i === 1 ? 0.6 : 0.3),
  vLineWidth: () => 0,
  hLineColor: (i) => (i <= 1 ? '#aab4ba' : COLORS.ruleLight),
  fillColor: (row) => (row === 0 ? COLORS.headFill : null),
  paddingLeft: (i) => (i === 0 ? 4 : 3),
  paddingRight: () => 4,
  paddingTop: () => 2.5,
  paddingBottom: () => 2.5,
};
export { tableLayout };

const th = (t, align = 'center') => ({ text: t, bold: true, fontSize: 8.5, color: COLORS.muted, alignment: align });

const TEST_LABELS = { pos: 'Positif', neg: 'Négatif', nt: 'NT' };
function testCell(v) {
  if (isBlank(v)) return { text: '' };
  const label = TEST_LABELS[v] || readable(v);
  if (v === 'pos') return { text: label, bold: true };
  if (v === 'nt') return { text: label, color: COLORS.faint };
  return { text: label };
}

function romCell(v, norm) {
  const n = toNumber(v);
  if (n === null) return { text: isBlank(v) ? '' : readable(v), alignment: 'center' };
  const deficit = typeof norm === 'number' && norm > 0 && n < 0.75 * norm;
  return { text: `${fmtNum(n, 1)}°`, alignment: 'center', bold: deficit };
}

/** rom / mmt / tests -> { table, note? } or null when nothing to print. */
export function formatSideTable(field, value) {
  const bilateral = field.bilateral !== false && !!field.bilateral;
  const defs = field.type === 'rom' ? field.movements : field.type === 'mmt' ? field.muscles : field.tests;
  const entries = value && typeof value === 'object' ? value : {};
  const known = new Set();
  const rows = [];
  let anyDeficit = false;
  const pushRow = (id, label, norm) => {
    const e = entries[id];
    known.add(id);
    if (!e || typeof e !== 'object' || !['g', 'd', 'v'].some(k => !isBlank(e[k]))) return;
    // A test that was not performed (NT on every side) has no place in the PDF.
    if (field.type === 'tests' && ['g', 'd', 'v'].every(k => isBlank(e[k]) || e[k] === 'nt')) return;
    // Fallback: show v in a single column, or g/d if present even on a non-bilateral field.
    const useBilateral = bilateral || !isBlank(e.g) || !isBlank(e.d);
    const cells = useBilateral ? [e.g, e.d] : [e.v];
    let rendered;
    if (field.type === 'rom') {
      rendered = cells.map(c => romCell(c, norm));
      if (rendered.some(r => r.bold)) anyDeficit = true;
    } else if (field.type === 'tests') {
      rendered = cells.map(c => ({ ...testCell(c), alignment: 'center' }));
    } else {
      rendered = cells.map(c => ({ text: isBlank(c) ? '' : String(c), alignment: 'center' }));
    }
    if (bilateral && !useBilateral) rendered = [rendered[0], { text: '' }];
    if (!bilateral && useBilateral) rendered = [{ text: [e.g, e.d].filter(x => !isBlank(x)).map(String).join(' / ') , alignment: 'center' }];
    const row = [{ text: label }, ...rendered];
    if (field.type === 'rom') row.push({ text: typeof norm === 'number' ? `${fmtNum(norm)}°` : '', alignment: 'center', color: COLORS.muted });
    rows.push(row);
  };
  for (const d of (Array.isArray(defs) ? defs : [])) if (d && d.id) pushRow(d.id, d.pdfLabel || d.label || d.id, d.norm);
  for (const id of Object.keys(entries)) if (!known.has(id)) pushRow(id, id, undefined);
  if (!rows.length) return null;

  const first = field.type === 'rom' ? 'Mouvement' : field.type === 'mmt' ? 'Muscle' : 'Test';
  const header = [th(first, 'left')];
  if (bilateral) header.push(th('G'), th('D')); else header.push(th(field.type === 'tests' ? 'Résultat' : 'Valeur'));
  if (field.type === 'rom') header.push(th('Norme'));

  const sideW = field.type === 'tests' ? 58 : 46;
  const widths = ['*', ...(bilateral ? [sideW, sideW] : [sideW * 1.6])];
  if (field.type === 'rom') widths.push(46);

  return {
    table: { headerRows: 1, dontBreakRows: true, keepWithHeaderRows: 1, widths, body: [header, ...rows] },
    layout: tableLayout,
    note: anyDeficit ? 'En gras : amplitude inférieure à 75 % de la norme.' : '',
  };
}
