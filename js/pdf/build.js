// Pure pdfmake document definition builder (no DOM, no pdfMake global) — testable under Node.
import { formatDateFR, ageFromBirthdate, BILAN_TYPES } from '../utils.js';
import { buildSynthesis, fieldLabel, affectedSide, SYNTHESIS_LEVELS } from './synthese.js';
import {
  COLORS, fmtNum, isFilled, isVisible, fieldKind, formatSimpleValue, formatSideTable, tableLayout,
} from './format.js';

const PAGE_MARGINS = [40, 30, 40, 44];
const CONTENT_W = 595.28 - PAGE_MARGINS[0] - PAGE_MARGINS[2];
const LABEL_W = 120;
const CHART_W = 200;

const HIGHLIGHT_IDS = new Set(['diagnostic_kine', 'objectifs', 'plan_traitement', 'conclusion']);
const HIGHLIGHT_RE = /diagnostic|objectif|plan_trait|conclusion|synthese/;

export const SHORT_TYPES = { initial: 'Initial', intermediaire: 'Intermédiaire', final: 'Final' };

export { okImage } from './images.js';

export function patientName(patient) {
  const p = patient || {};
  return [String(p.nom || '').toUpperCase(), p.prenom || ''].filter(Boolean).join(' ') || 'Patient';
}

function bilanTitle(bilan) {
  return BILAN_TYPES[bilan && bilan.type] || 'Bilan';
}

export function shortDate(iso) {
  const s = formatDateFR(iso);
  return s.length === 10 ? s.slice(0, 6) + s.slice(8) : s;
}

export function ctxFor(bilan, patient) {
  return { patient, bilan, ageAns: ageFromBirthdate(patient && patient.dateNaissance, bilan && bilan.date) };
}

// ---------- label/value grid ----------

const gridLayout = {
  hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 0 : 0.35),
  vLineWidth: () => 0,
  hLineColor: () => COLORS.ruleLight,
  paddingLeft: () => 0,
  paddingRight: (i) => (i === 0 ? 10 : 0),
  paddingTop: () => 3,
  paddingBottom: () => 3,
};

function grid(rows, width) {
  const long = rows.some(r => r._len > 1500);
  return {
    table: { widths: [Math.min(LABEL_W, width * 0.32), '*'], dontBreakRows: !long, body: rows.map(r => r.cells) },
    layout: gridLayout,
  };
}

function gridRow(label, valueNode) {
  return {
    cells: [{ text: label, color: COLORS.muted, fontSize: 9 }, valueNode],
    _len: JSON.stringify(valueNode).length,
  };
}

// ---------- sections ----------

let keepSeq = 0;
/** Tags a heading and its first block so pageBreakBefore can keep them on the same page. */
function keepTogether(title, blocks) {
  const n = ++keepSeq;
  title.id = `kb-h-${n}`;
  if (blocks.length) {
    // Tag the first leaf of the first block: an unbreakable block reports its start before being moved,
    // its children report where they are actually drawn.
    let node = blocks[0] = { ...blocks[0] };
    while (node.stack && node.stack.length && typeof node.stack[0] === 'object') node = node.stack[0] = { ...node.stack[0] };
    node.id = `kb-b-${n}`;
  }
  return [title, ...blocks];
}

function headingBreak(node, followingNodesOnPage) {
  if (node.headlineLevel !== 1) return false;
  if (!followingNodesOnPage.length) return true;
  const m = /^kb-h-(\d+)$/.exec(node.id || '');
  const page = node.startPosition && node.startPosition.pageNumber;
  const first = m && followingNodesOnPage.find(f => f.id === `kb-b-${m[1]}`);
  if (m && (!first || (first.startPosition && first.startPosition.pageNumber !== page))) return true;
  return !!(node.startPosition && node.startPosition.verticalRatio > 0.9);
}

function sectionTitle(title, width) {
  return {
    stack: [
      { text: title, fontSize: 11.5, bold: true, color: COLORS.accent },
      { canvas: [{ type: 'line', x1: 0, y1: 0, x2: width, y2: 0, lineWidth: 0.7, lineColor: COLORS.accent }], margin: [0, 2, 0, 5] },
    ],
    headlineLevel: 1,
    margin: [0, 12, 0, 0],
  };
}

/** Builds the printable blocks of one section; returns [] when nothing is filled. */
function sectionBlocks(section, values, ctx, deps, width, skip = null) {
  const blocks = [];
  let pending = [];
  let chart = null;
  const flush = () => { if (pending.length) { blocks.push(grid(pending, width)); pending = []; } };

  for (const field of section.fields || []) {
    if (!field || !field.id) continue;
    const value = values[field.id];
    let filled = false;
    try { filled = isVisible(field, values) && isFilled(field, value); } catch { filled = false; }
    if (!filled) continue;
    if (skip && skip.has(`${section.id}.${field.id}`)) continue;
    const label = fieldLabel(field);
    try {
      const kind = fieldKind(field);
      if (kind === 'simple') {
        pending.push(gridRow(label, formatSimpleValue(field, value, ctx, deps.SCALES)));
      } else if (kind === 'table') {
        const t = formatSideTable(field, value);
        if (!t) continue;
        flush();
        const { note, ...tableNode } = t;
        const showLabel = label && label !== section.title;
        const stack = [];
        if (showLabel) stack.push({ text: label, bold: true, fontSize: 9.5, margin: [0, 2, 0, 3] });
        stack.push(tableNode);
        if (note) stack.push({ text: note, fontSize: 7.5, italics: true, color: COLORS.faint, margin: [0, 2, 0, 0] });
        // Small tables stay together with their label; long ones may break (header row repeats).
        blocks.push({ stack, unbreakable: tableNode.table.body.length <= 14, margin: [0, 4, 0, 6] });
      } else if (kind === 'bodychart') {
        if (typeof deps.bodyChartToSVG !== 'function') continue;
        let svg = '';
        try { svg = deps.bodyChartToSVG(value, { width: CHART_W }); } catch { svg = ''; }
        if (typeof svg !== 'string' || !svg.includes('<svg')) continue;
        // Reduced body chart, placed beside the section's first label/value grid.
        chart = { label, svg };
      }
    } catch {
      pending.push(gridRow(label, { text: '—', color: COLORS.faint }));
    }
  }
  flush();
  if (chart) {
    const chartNode = {
      width: CHART_W, _svg: true,
      stack: [{ text: chart.label, bold: true, fontSize: 8.5, margin: [0, 2, 0, 3] }, { svg: chart.svg, width: CHART_W }],
    };
    const firstGrid = blocks.findIndex(b => b.table && b.layout === gridLayout);
    if (firstGrid >= 0) {
      const g = blocks[firstGrid];
      const narrow = grid(g.table.body.map(cells => ({ cells, _len: 0 })), width - CHART_W - 14);
      blocks[firstGrid] = { columns: [{ width: '*', stack: [narrow] }, chartNode], columnGap: 14, unbreakable: true };
    } else {
      blocks.unshift({ columns: [{ width: '*', text: '' }, chartNode], unbreakable: true });
    }
  }
  return blocks;
}

function highlightBox(blocks) {
  return {
    table: { widths: ['*'], body: [[{ stack: blocks }]] },
    layout: {
      hLineWidth: () => 0, vLineWidth: (i) => (i === 0 ? 2.5 : 0),
      vLineColor: () => COLORS.accent,
      fillColor: () => COLORS.accentLight,
      paddingLeft: () => 10, paddingRight: () => 10, paddingTop: () => 6, paddingBottom: () => 6,
    },
  };
}

// ---------- evolution ----------

export function fmtIndicator(v, unit) {
  if (typeof v !== 'number' || !isFinite(v)) return '—';
  if (unit === '/5') {
    const fl = Math.floor(v), fr = v - fl;
    if (Math.abs(fr - 0.5) < 0.01) return `${fl}+/5`;
    if (Math.abs(fr - 0.75) < 0.01) return `${fl + 1}-/5`;
  }
  const n = fmtNum(v, 1);
  if (!unit) return n;
  if (unit === '°' || unit.startsWith('/')) return n + unit;
  return `${n} ${unit}`;
}

export function fmtDiff(d, unit) {
  const sign = d > 0 ? '+' : '−';
  const n = fmtNum(Math.abs(d), unit === '/5' ? 2 : 1);
  if (unit === '°') return `${sign}${n}°`;
  if (!unit || unit.startsWith('/')) return `${sign}${n}`;
  return `${sign}${n} ${unit}`;
}

export function arrow(up, color) {
  // Roboto has no arrow glyphs: draw a small filled triangle with horizontal lines
  // (polyline points are mutated by pdfmake on re-layout, plain lines are safe).
  const lines = [];
  for (let i = 0; i < 7; i++) {
    const y = i + 0.5;
    const half = ((up ? y : 7 - y) / 7) * 4;
    lines.push({ type: 'line', x1: 4 - half, y1: y, x2: 4 + half, y2: y, lineWidth: 1.05, lineColor: color });
  }
  return { canvas: lines, width: 9, margin: [0, 2.5, 0, 0] };
}

function evolutionCell(ref, cur, unit, better) {
  if (typeof ref !== 'number' || typeof cur !== 'number') return { text: '' };
  const d = cur - ref;
  if (Math.abs(d) < 1e-9) return { text: '= stable', color: COLORS.muted, fontSize: 8.5 };
  const improved = better === 'lower' ? d < 0 : d > 0;
  const color = improved ? COLORS.good : COLORS.bad;
  return {
    columns: [
      arrow(d > 0, color),
      { text: [{ text: fmtDiff(d, unit), bold: true }, improved ? '' : { text: '  moins bien', fontSize: 7.5 }], color, width: '*' },
    ],
    columnGap: 3,
  };
}

/** Indicators of the last `maxPrev` previous bilans + current: { all, groups: Map<group, Map<key,row>>, byKey } or null. */
export function collectIndicators(bilan, patient, previousBilans, deps, maxPrev = 4) {
  if (typeof deps.extractIndicators !== 'function') return null;
  const prev = (previousBilans || [])
    .filter(b => b && b.id !== bilan.id)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(-maxPrev);
  if (!prev.length) return null;
  const all = [...prev, bilan];
  const lists = all.map(b => {
    try { const r = deps.extractIndicators(b, ctxFor(b, patient)); return Array.isArray(r) ? r : []; } catch { return []; }
  });
  const groups = new Map();
  const byKey = new Map();
  const order = [lists.length - 1, ...lists.map((_, i) => i).slice(0, -1)];
  for (const i of order) {
    for (const ind of lists[i]) {
      if (!ind || !ind.key || typeof ind.value !== 'number') continue;
      const g = ind.group || 'Autres';
      if (!groups.has(g)) groups.set(g, new Map());
      const rows = groups.get(g);
      if (!rows.has(ind.key)) {
        const row = { key: ind.key, label: ind.label || ind.key, unit: ind.unit || '', better: ind.better, values: new Array(all.length).fill(undefined) };
        rows.set(ind.key, row);
        byKey.set(ind.key, row);
      }
    }
  }
  lists.forEach((list, i) => {
    for (const ind of list) {
      if (!ind || !ind.key || typeof ind.value !== 'number') continue;
      const row = byKey.get(ind.key);
      if (row) row.values[i] = ind.value;
    }
  });
  return { all, groups, byKey };
}

/** Indicator key side: 'g' | 'd' | null (rom / mmt keys end with .g / .d, paired numbers with _g / _d). */
function keySide(key) {
  const m = /(?:\.|_)([gd])$/.exec(key);
  return m ? m[1] : null;
}

function evolutionSection(bilan, patient, previousBilans, deps, side) {
  const ind = collectIndicators(bilan, patient, previousBilans, deps, 4);
  if (!ind) return [];
  const { all, groups } = ind;
  // Condensed: affected side only, rows with < 2 measurements dropped, stable rows folded into one line.
  const stableByGroup = new Map();
  for (const [g, rows] of groups) {
    for (const [k, r] of rows) {
      const nums = r.values.filter(v => typeof v === 'number');
      const ks = keySide(k);
      if (nums.length < 2 || ((side === 'g' || side === 'd') && ks && ks !== side)) { rows.delete(k); continue; }
      if (nums.every(v => Math.abs(v - nums[0]) < 1e-9)) {
        rows.delete(k);
        if (!stableByGroup.has(g)) stableByGroup.set(g, []);
        stableByGroup.get(g).push(r.label);
      }
    }
    if (!rows.size && !stableByGroup.has(g)) groups.delete(g);
  }
  if (!groups.size) return [];

  const n = all.length;
  const colW = n >= 5 ? 52 : 58;
  const widths = ['*', ...new Array(n).fill(colW), 70];
  // Each group is its own table whose header row carries the group name and the bilan columns,
  // so a group never starts orphaned at the bottom of a page and its header repeats on continuation.
  const groupHeader = (g) => [
    { text: g, bold: true, fontSize: 8.5, color: COLORS.text, margin: [0, 3, 0, 0] },
    ...all.map((b, i) => ({
      stack: [
        { text: SHORT_TYPES[b.type] || 'Bilan', bold: i === n - 1, fontSize: 7.5, color: i === n - 1 ? COLORS.text : COLORS.muted },
        { text: shortDate(b.date), fontSize: 7.5, color: COLORS.muted },
      ],
      alignment: 'center',
    })),
    { text: 'Évolution', fontSize: 7.5, color: COLORS.muted, margin: [0, 3, 0, 0] },
  ];
  const tables = [];
  for (const [g, rows] of groups) {
    const body = [groupHeader(g)];
    const stable = stableByGroup.get(g) || [];
    for (const r of rows.values()) {
      const nums = r.values;
      const cur = nums[n - 1];
      const ref = nums.find(v => typeof v === 'number');
      body.push([
        { text: r.label },
        ...nums.map((v, i) => ({ text: fmtIndicator(v, r.unit), alignment: 'center', bold: i === n - 1, color: v === undefined ? COLORS.faint : undefined })),
        typeof cur === 'number' ? evolutionCell(ref, cur, r.unit, r.better) : { text: '' },
      ]);
    }
    if (stable.length) {
      const names = stable.length <= 4 ? ` : ${stable.join(', ')}` : '';
      body.push([{ text: `${stable.length} indicateur${stable.length > 1 ? 's' : ''} stable${stable.length > 1 ? 's' : ''}${names}`, italics: true, color: COLORS.muted, fontSize: 8, colSpan: n + 2 },
        ...Array.from({ length: n + 1 }, () => ({}))]);
    }
    if (body.length < 2) continue;
    tables.push({
      table: { headerRows: 1, dontBreakRows: true, keepWithHeaderRows: 1, widths, body },
      layout: tableLayout, fontSize: 9, unbreakable: body.length <= 12, margin: [0, 0, 0, 8],
    });
  }
  return [
    ...keepTogether(sectionTitle('Évolution', CONTENT_W), tables),
    { text: `Évolution : bilan actuel comparé au plus ancien bilan affiché disposant de la mesure${side === 'g' || side === 'd' ? ` ; côté atteint (${side === 'g' ? 'gauche' : 'droit'}) uniquement` : ''}. Vert = amélioration, rouge = dégradation (« moins bien »).`, fontSize: 7.5, italics: true, color: COLORS.faint, margin: [0, -4, 0, 0] },
  ];
}

// ---------- closing order & synthesis ----------

const EVOLUTION_RANK = 5;
/** 0 = examination section; >0 = closing section rank (BDK order). */
function closingRank(section) {
  const id = String(section.id || '').toLowerCase();
  if (/conclusion|message|synthese|courrier/.test(id)) return 6;
  if (/diagnostic_kine|diagnostic$|^diagnostic/.test(id) && !/medical/.test(id)) return 1;
  if (/objectif/.test(id)) return 2;
  if (/plan_trait|traitement|seance/.test(id)) return 3;
  if (section.position === 'end') return 4;
  return 0;
}

export function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  if (node.text !== undefined) return flattenText(node.text);
  if (node.stack) return node.stack.map(flattenText).join(' ');
  if (node.ul) return node.ul.map(flattenText).join(', ');
  if (node.columns) return node.columns.map(flattenText).join(' ');
  return '';
}

// ---------- main ----------

/**
 * @param {{bilan, patient, previousBilans?, settings?, mode?: 'complet'|'synthese', level?: number}} args
 *   mode 'synthese' : fiche de synthèse seule (1 page) ; 'complet' (défaut) : synthèse + bilan détaillé.
 *   level 0..3 : niveau de troncature des textes de la synthèse (voir fitSynthesisLevel).
 * @param {{getSectionsForBilan, SCALES?, extractIndicators?, bodyChartToSVG?, nextBdkDue?}} deps
 * @returns pdfmake document definition
 */
export function buildDocDefinition({ bilan, patient, previousBilans = [], settings = {}, mode = 'complet', level = 0 }, deps = {}) {
  bilan = bilan || {};
  settings = settings || {};
  const data = bilan.data || {};
  const ctx = ctxFor(bilan, patient);
  let sections = [];
  try { sections = typeof deps.getSectionsForBilan === 'function' ? deps.getSectionsForBilan(bilan) || [] : []; } catch { sections = []; }
  sections = sections.filter(s => s && s.id);
  const side = affectedSide(bilan, sections, data);

  // Page 1: autonomous synthesis sheet.
  const { content: synth, shown } = buildSynthesis({ bilan, patient, previousBilans, settings, level, width: CONTENT_W }, deps, sections);
  const content = [...synth];

  if (mode !== 'synthese') {
    // Following pages: detailed bilan, without what page 1 already printed in full.
    const detail = [];
    const body = [], closing = [];
    sections.forEach((section, i) => {
      const rank = closingRank(section);
      if (rank) closing.push({ section, rank, i }); else body.push(section);
    });
    closing.sort((x, y) => x.rank - y.rank || x.i - y.i);
    const pushSection = (section) => {
      const hl = HIGHLIGHT_IDS.has(section.id) || HIGHLIGHT_RE.test(section.id);
      const innerW = hl ? CONTENT_W - 22.5 : CONTENT_W;
      const blocks = sectionBlocks(section, data[section.id] || {}, ctx, deps, innerW, shown);
      if (!blocks.length) return;
      const title = sectionTitle(section.title || section.id, CONTENT_W);
      if (hl) detail.push(...keepTogether(title, [highlightBox(blocks)]));
      else detail.push(...keepTogether(title, blocks));
    };
    body.forEach(pushSection);
    const evo = evolutionSection(bilan, patient, previousBilans, deps, side);
    let evoDone = !evo.length;
    for (const { section, rank } of closing) {
      if (!evoDone && rank > EVOLUTION_RANK) { detail.push(...evo); evoDone = true; }
      pushSection(section);
    }
    if (!evoDone) detail.push(...evo);
    if (detail.length) {
      content.push({
        pageBreak: 'before',
        stack: [
          { text: 'BILAN DÉTAILLÉ', fontSize: 7.5, bold: true, color: COLORS.accent, characterSpacing: 1.2 },
          { text: [{ text: patientName(patient), bold: true }, `  ·  ${bilanTitle(bilan)}${bilan.date ? ` du ${formatDateFR(bilan.date)}` : ''}`], fontSize: 11, margin: [0, 1, 0, 0] },
          { text: 'Annexe à la fiche de synthèse : éléments non repris en page 1.', fontSize: 8, color: COLORS.muted, margin: [0, 1, 0, 0] },
          { canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_W, y2: 0, lineWidth: 1.2, lineColor: COLORS.accent }], margin: [0, 6, 0, 0] },
        ],
      }, ...detail);
    }
  }

  const name = patientName(patient);
  const dob = patient && patient.dateNaissance ? ` (${patient.sexe === 'F' ? 'née' : patient.sexe === 'M' ? 'né' : 'né(e)'} le ${formatDateFR(patient.dateNaissance)})` : '';
  const footerLeft = `${name}${dob} — ${bilanTitle(bilan)}${bilan.date ? ` du ${formatDateFR(bilan.date)}` : ''}`;
  const titleMeta = `${mode === 'synthese' ? 'Fiche de synthèse' : bilanTitle(bilan)} — ${name}${bilan.date ? ` — ${formatDateFR(bilan.date)}` : ''}`;

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: PAGE_MARGINS,
    info: {
      title: titleMeta,
      author: settings.praticien || settings.nomCabinet || 'KinéBilan',
      subject: 'Bilan-diagnostic kinésithérapique',
      creator: 'KinéBilan',
      producer: 'KinéBilan (pdfmake)',
    },
    content: breakLongWords(content),
    footer: (currentPage, pageCount) => ({
      margin: [PAGE_MARGINS[0], 10, PAGE_MARGINS[2], 0],
      stack: [
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_W, y2: 0, lineWidth: 0.4, lineColor: COLORS.rule }] },
        {
          columns: [
            { text: breakLongWords(footerLeft), width: '*' },
            { text: `Page ${currentPage} / ${pageCount}`, width: 'auto', alignment: 'right' },
          ],
          fontSize: 7.5, color: COLORS.muted, margin: [0, 3, 0, 0],
        },
        { text: 'Document confidentiel — données de santé', fontSize: 6.8, color: COLORS.faint, margin: [0, 1, 0, 0] },
      ],
    }),
    pageBreakBefore: (node, followingNodesOnPage) => headingBreak(node, followingNodesOnPage),
    defaultStyle: { font: 'Roboto', fontSize: 9.2, lineHeight: 1.18, color: COLORS.text },
  };
}

/**
 * Smallest truncation level whose synthesis fits on one page.
 * countPages(docDefinition) -> Promise<number> renders the document (browser or Node).
 */
export async function fitSynthesisLevel(args, deps, countPages) {
  for (let level = 0; level < SYNTHESIS_LEVELS; level++) {
    let pages = 1;
    try { pages = await countPages(buildDocDefinition({ ...args, mode: 'synthese', level }, deps)); } catch { return level; }
    if (pages <= 1) return level;
  }
  return SYNTHESIS_LEVELS - 1;
}

const ZWSP = '\u200B';
const CONTAINERS = new Set(['text', 'stack', 'columns', 'ul', 'ol']);
/** Inserts zero-width spaces in tokens longer than 30 characters (pdfmake never breaks inside a word). */
export function breakLongWords(node) {
  if (typeof node === 'string') return node.length > 30 ? node.replace(/[^\s\u200B]{31,}/g, w => w.replace(/(.{24})(?=.)/g, `$1${ZWSP}`)) : node;
  if (Array.isArray(node)) return node.map(breakLongWords);
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (CONTAINERS.has(k)) out[k] = breakLongWords(v);
      else if (k === 'table' && v && Array.isArray(v.body)) out[k] = { ...v, body: breakLongWords(v.body) };
      else out[k] = v;
    }
    return out;
  }
  return node;
}

/** Removes svg / image nodes (used as a fallback if rendering fails on them). */
export function stripGraphics(node) {
  if (Array.isArray(node)) return node.filter(n => !(n && (n.svg || n.image || n._svg))).map(stripGraphics);
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) out[k] = typeof v === 'function' ? v : stripGraphics(v);
    return out;
  }
  return node;
}
