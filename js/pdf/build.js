// Pure pdfmake document definition builder (no DOM, no pdfMake global) — testable under Node.
import { formatDateFR, ageFromBirthdate, BILAN_TYPES } from '../utils.js';
import {
  COLORS, fmtNum, isFilled, isVisible, fieldKind, formatSimpleValue, formatSideTable, tableLayout,
} from './format.js';

const PAGE_MARGINS = [46, 42, 46, 58];
const CONTENT_W = 595.28 - PAGE_MARGINS[0] - PAGE_MARGINS[2];
const LABEL_W = 150;

const HIGHLIGHT_IDS = new Set(['diagnostic_kine', 'objectifs', 'plan_traitement', 'conclusion']);
const HIGHLIGHT_RE = /diagnostic|objectif|plan_trait|conclusion|synthese/;
const PRESCRIPTION_RE = /prescription/;

const SEXES = { F: 'Femme', M: 'Homme', autre: 'Autre' };
const SHORT_TYPES = { initial: 'Initial', intermediaire: 'Intermédiaire', final: 'Final' };

const RASTER_RE = /^data:image\/(png|jpe?g);base64,/i;
const okImage = (s) => typeof s === 'string' && RASTER_RE.test(s);

export function patientName(patient) {
  const p = patient || {};
  return [String(p.nom || '').toUpperCase(), p.prenom || ''].filter(Boolean).join(' ') || 'Patient';
}

function bilanTitle(bilan) {
  return BILAN_TYPES[bilan && bilan.type] || 'Bilan';
}

function shortDate(iso) {
  const s = formatDateFR(iso);
  return s.length === 10 ? s.slice(0, 6) + s.slice(8) : s;
}

function ctxFor(bilan, patient) {
  return { patient, bilan, ageAns: ageFromBirthdate(patient && patient.dateNaissance, bilan && bilan.date) };
}

// ---------- header ----------

function cabinetBlock(s) {
  const lines = [];
  if (s.nomCabinet) lines.push({ text: s.nomCabinet, bold: true, fontSize: 11, color: COLORS.text });
  if (s.praticien) lines.push({ text: s.praticien, bold: !s.nomCabinet, fontSize: s.nomCabinet ? 9.5 : 11, margin: [0, 1, 0, 0] });
  if (s.titre) lines.push({ text: s.titre, fontSize: 8.5, color: COLORS.muted });
  const addr = [s.adresse, [s.codePostal, s.ville].filter(Boolean).join(' ')].filter(Boolean);
  if (addr.length) lines.push({ text: addr.join('\n'), fontSize: 8.5, color: COLORS.muted, margin: [0, 2, 0, 0] });
  const contact = [s.telephone && `Tél. ${s.telephone}`, s.email].filter(Boolean).join('  ·  ');
  if (contact) lines.push({ text: contact, fontSize: 8.5, color: COLORS.muted });
  const ids = [s.rpps && `RPPS ${s.rpps}`, s.adeli && `ADELI ${s.adeli}`].filter(Boolean).join('  ·  ');
  if (ids) lines.push({ text: ids, fontSize: 8, color: COLORS.faint });
  if (!lines.length) lines.push({ text: ' ' });
  const stack = { stack: lines, lineHeight: 1.15 };
  if (okImage(s.logo)) {
    return { columns: [{ image: s.logo, fit: [58, 58], width: 58 }, stack], columnGap: 10 };
  }
  return stack;
}

function headerBlock(bilan, settings) {
  const right = [
    { text: 'Bilan diagnostic kinésithérapique', fontSize: 14, bold: true, color: COLORS.accent },
    { text: bilanTitle(bilan), fontSize: 11, margin: [0, 3, 0, 0] },
    { text: bilan.date ? `du ${formatDateFR(bilan.date)}` : '', fontSize: 9.5, color: COLORS.muted, margin: [0, 1, 0, 0] },
  ];
  if (bilan.status === 'brouillon') right.push({ text: 'Document provisoire', fontSize: 8, italics: true, color: COLORS.faint, margin: [0, 2, 0, 0] });
  return [
    { columns: [{ ...cabinetBlock(settings), width: '*' }, { stack: right, alignment: 'right', width: 'auto' }], columnGap: 16 },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_W, y2: 0, lineWidth: 1.2, lineColor: COLORS.accent }], margin: [0, 10, 0, 12] },
  ];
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

// ---------- patient box ----------

function patientBox(bilan, patient, prescriptionRows) {
  const p = patient || {};
  const age = ageFromBirthdate(p.dateNaissance, bilan.date);
  const items = [];
  if (p.dateNaissance) items.push(['Né(e) le', `${formatDateFR(p.dateNaissance)}${age !== null ? ` (${age} ans)` : ''}`]);
  if (SEXES[p.sexe]) items.push(['Sexe', SEXES[p.sexe]]);
  if (p.profession) items.push(['Profession', p.profession]);
  if (p.medecinPrescripteur) items.push(['Médecin prescripteur', p.medecinPrescripteur]);

  // Two compact columns of label/value pairs.
  const pair = ([l, v]) => ({ text: [{ text: `${l} : `, color: COLORS.muted, fontSize: 8.5 }, { text: v }], margin: [0, 1.5, 0, 1.5] });
  const half = Math.ceil(items.length / 2);
  const body = [
    { text: patientName(p), fontSize: 13, bold: true, margin: [0, 0, 0, 4] },
  ];
  if (items.length) {
    body.push({ columns: [{ stack: items.slice(0, half).map(pair) }, { stack: items.slice(half).map(pair) }], columnGap: 14 });
  }
  if (prescriptionRows.length) {
    body.push({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_W - 24, y2: 0, lineWidth: 0.4, lineColor: COLORS.rule }], margin: [0, 6, 0, 4] });
    body.push(grid(prescriptionRows, CONTENT_W - 24));
  }
  return {
    table: { widths: ['*'], body: [[{ stack: body }]] },
    layout: {
      hLineWidth: () => 0.6, vLineWidth: (i) => (i === 0 ? 3 : 0.6),
      hLineColor: () => COLORS.rule, vLineColor: (i) => (i === 0 ? COLORS.accent : COLORS.rule),
      paddingLeft: () => 12, paddingRight: () => 12, paddingTop: () => 8, paddingBottom: () => 8,
    },
    margin: [0, 0, 0, 6],
  };
}

// ---------- sections ----------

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
function sectionBlocks(section, values, ctx, deps, width) {
  const blocks = [];
  let pending = [];
  const flush = () => { if (pending.length) { blocks.push(grid(pending, width)); pending = []; } };

  for (const field of section.fields || []) {
    if (!field || !field.id) continue;
    const value = values[field.id];
    let filled = false;
    try { filled = isVisible(field, values) && isFilled(field, value); } catch { filled = false; }
    if (!filled) continue;
    const label = field.label || field.id;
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
        try { svg = deps.bodyChartToSVG(value, { width: 260 }); } catch { svg = ''; }
        if (typeof svg !== 'string' || !svg.includes('<svg')) continue;
        flush();
        blocks.push({
          stack: [
            { text: label, bold: true, fontSize: 9.5, margin: [0, 2, 0, 4] },
            { svg, width: 260, alignment: 'center' },
          ],
          unbreakable: true, margin: [0, 4, 0, 6], _svg: true,
        });
      }
    } catch {
      pending.push(gridRow(label, { text: '—', color: COLORS.faint }));
    }
  }
  flush();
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

function fmtIndicator(v, unit) {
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

function fmtDiff(d, unit) {
  const sign = d > 0 ? '+' : '−';
  const n = fmtNum(Math.abs(d), 1);
  if (unit === '°') return `${sign}${n}°`;
  if (!unit || unit.startsWith('/')) return `${sign}${n}`;
  return `${sign}${n} ${unit}`;
}

function arrow(up, color) {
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
      { text: [{ text: fmtDiff(d, unit), bold: true }, { text: improved ? '  mieux' : '  moins bien', fontSize: 7.5 }], color, width: '*' },
    ],
    columnGap: 3,
  };
}

function evolutionSection(bilan, patient, previousBilans, deps) {
  if (typeof deps.extractIndicators !== 'function') return [];
  const prev = (previousBilans || [])
    .filter(b => b && b.id !== bilan.id)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(-4);
  if (!prev.length) return [];
  const all = [...prev, bilan];
  const lists = all.map(b => {
    try { const r = deps.extractIndicators(b, ctxFor(b, patient)); return Array.isArray(r) ? r : []; } catch { return []; }
  });

  // Union of indicators, grouped, current bilan's order first.
  const groups = new Map();
  const order = [lists.length - 1, ...lists.map((_, i) => i).slice(0, -1)];
  for (const i of order) {
    for (const ind of lists[i]) {
      if (!ind || !ind.key || typeof ind.value !== 'number') continue;
      const g = ind.group || 'Autres';
      if (!groups.has(g)) groups.set(g, new Map());
      const rows = groups.get(g);
      if (!rows.has(ind.key)) rows.set(ind.key, { label: ind.label || ind.key, unit: ind.unit || '', better: ind.better, values: new Array(all.length).fill(undefined) });
    }
  }
  lists.forEach((list, i) => {
    for (const ind of list) {
      if (!ind || !ind.key || typeof ind.value !== 'number') continue;
      const row = groups.get(ind.group || 'Autres')?.get(ind.key);
      if (row) row.values[i] = ind.value;
    }
  });
  // Keep only rows that have at least two measurements (otherwise nothing to compare).
  for (const [g, rows] of groups) {
    for (const [k, r] of rows) if (r.values.filter(v => typeof v === 'number').length < 2) rows.delete(k);
    if (!rows.size) groups.delete(g);
  }
  if (!groups.size) return [];

  const n = all.length;
  const colW = n >= 5 ? 50 : 56;
  const widths = ['*', ...new Array(n).fill(colW), 84];
  const header = [
    { text: 'Indicateur', bold: true, fontSize: 8.5, color: COLORS.muted },
    ...all.map((b, i) => ({
      stack: [
        { text: SHORT_TYPES[b.type] || 'Bilan', bold: true, fontSize: 8, color: i === n - 1 ? COLORS.text : COLORS.muted },
        { text: shortDate(b.date), fontSize: 7.5, color: COLORS.muted },
      ],
      alignment: 'center',
    })),
    { text: 'Évolution', bold: true, fontSize: 8.5, color: COLORS.muted },
  ];
  const body = [header];
  const groupRows = new Set();
  for (const [g, rows] of groups) {
    groupRows.add(body.length);
    body.push([{ text: g, bold: true, fontSize: 8.5, colSpan: n + 2 }, ...Array.from({ length: n + 1 }, () => ({}))]);
    for (const r of rows.values()) {
      const nums = r.values;
      const cur = nums[n - 1];
      const ref = nums.find(v => typeof v === 'number');
      body.push([
        { text: r.label, margin: [6, 0, 0, 0] },
        ...nums.map((v, i) => ({ text: fmtIndicator(v, r.unit), alignment: 'center', bold: i === n - 1, color: v === undefined ? COLORS.faint : undefined })),
        typeof cur === 'number' ? evolutionCell(ref, cur, r.unit, r.better) : { text: '' },
      ]);
    }
  }
  const lay = {
    ...tableLayout,
    fillColor: (row) => (row === 0 ? COLORS.headFill : groupRows.has(row) ? '#f6f8f8' : null),
  };
  return [
    sectionTitle('Évolution', CONTENT_W),
    {
      stack: [
        { table: { headerRows: 1, dontBreakRows: true, keepWithHeaderRows: 1, widths, body }, layout: lay, fontSize: 9 },
        { text: 'Évolution : bilan actuel comparé au premier bilan affiché disposant de la mesure.', fontSize: 7.5, italics: true, color: COLORS.faint, margin: [0, 3, 0, 0] },
      ],
    },
  ];
}

// ---------- signature ----------

function signatureBlock(bilan, settings) {
  const place = settings.ville ? `Fait à ${settings.ville}, le ${formatDateFR(bilan.date)}` : `Fait le ${formatDateFR(bilan.date)}`;
  const right = [
    { text: 'Signature du praticien', fontSize: 8.5, color: COLORS.muted },
  ];
  if (okImage(settings.signature)) right.push({ image: settings.signature, fit: [170, 70], margin: [0, 4, 0, 0] });
  else right.push({ text: ' ', margin: [0, 0, 0, 46] });
  if (settings.praticien) right.push({ text: settings.praticien, bold: true, margin: [0, 4, 0, 0] });
  if (settings.titre) right.push({ text: settings.titre, fontSize: 8.5, color: COLORS.muted });
  return {
    columns: [
      { text: place, width: '*', margin: [0, 14, 0, 0] },
      { stack: right, width: 190 },
    ],
    unbreakable: true,
    margin: [0, 24, 0, 0],
  };
}

// ---------- main ----------

/**
 * @param {{bilan, patient, previousBilans?, settings?}} args
 * @param {{getSectionsForBilan, SCALES?, extractIndicators?, bodyChartToSVG?}} deps
 * @returns pdfmake document definition
 */
export function buildDocDefinition({ bilan, patient, previousBilans = [], settings = {} }, deps = {}) {
  bilan = bilan || {};
  settings = settings || {};
  const data = bilan.data || {};
  const ctx = ctxFor(bilan, patient);
  let sections = [];
  try { sections = typeof deps.getSectionsForBilan === 'function' ? deps.getSectionsForBilan(bilan) || [] : []; } catch { sections = []; }

  // Prescription section rendered inside the patient box.
  const prescription = sections.find(s => s && PRESCRIPTION_RE.test(s.id || ''));
  let prescriptionRows = [];
  if (prescription) {
    const blocks = sectionBlocks(prescription, data[prescription.id] || {}, ctx, deps, CONTENT_W - 24);
    if (blocks.every(b => b.table)) prescriptionRows = blocks.flatMap(b => b.table.body.map(cells => ({ cells, _len: 0 })));
    else prescriptionRows = null;
  }

  const content = [...headerBlock(bilan, settings), patientBox(bilan, patient, prescriptionRows || [])];
  const evo = evolutionSection(bilan, patient, previousBilans, deps);
  let evoDone = !evo.length;

  for (const section of sections) {
    if (!section || !section.id) continue;
    if (section === prescription && prescriptionRows) continue;
    const hl = HIGHLIGHT_IDS.has(section.id) || HIGHLIGHT_RE.test(section.id);
    // Evolution goes after the examination, before the closing sections (diagnostic, objectifs, conclusion…).
    if (!evoDone && (hl || section.position === 'end')) { content.push(...evo); evoDone = true; }
    const innerW = hl ? CONTENT_W - 22.5 : CONTENT_W;
    const blocks = sectionBlocks(section, data[section.id] || {}, ctx, deps, innerW);
    if (!blocks.length) continue;
    const title = sectionTitle(section.title || section.id, CONTENT_W);
    if (hl) content.push(title, highlightBox(blocks));
    else content.push(title, ...blocks);
  }

  if (!evoDone) content.push(...evo);

  content.push(signatureBlock(bilan, settings));

  const name = patientName(patient);
  const footerLeft = `${name} — ${bilanTitle(bilan)}${bilan.date ? ` du ${formatDateFR(bilan.date)}` : ''}`;
  const titleMeta = `${bilanTitle(bilan)} — ${name}${bilan.date ? ` — ${formatDateFR(bilan.date)}` : ''}`;

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: PAGE_MARGINS,
    info: {
      title: titleMeta,
      author: settings.praticien || settings.nomCabinet || 'KinéBilan',
      subject: 'Bilan diagnostic kinésithérapique',
      creator: 'KinéBilan',
      producer: 'KinéBilan (pdfmake)',
    },
    content,
    footer: (currentPage, pageCount) => ({
      margin: [PAGE_MARGINS[0], 14, PAGE_MARGINS[2], 0],
      stack: [
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_W, y2: 0, lineWidth: 0.4, lineColor: COLORS.rule }] },
        {
          columns: [
            { text: footerLeft, width: '*' },
            { text: `Page ${currentPage} / ${pageCount}`, width: 'auto', alignment: 'right' },
          ],
          fontSize: 8, color: COLORS.muted, margin: [0, 4, 0, 0],
        },
        { text: 'Document confidentiel — données de santé', fontSize: 7, color: COLORS.faint, margin: [0, 1, 0, 0] },
      ],
    }),
    pageBreakBefore: (node, followingNodesOnPage) =>
      node.headlineLevel === 1 && (followingNodesOnPage.length === 0 || (node.startPosition && node.startPosition.verticalRatio > 0.86)),
    defaultStyle: { font: 'Roboto', fontSize: 9.5, lineHeight: 1.2, color: COLORS.text },
  };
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
