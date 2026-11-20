// Patient exercise programme: pure pdfmake document definition builder (no DOM) — testable under Node.
import { formatDateFR } from '../utils.js';
import { COLORS, fmtNum } from './format.js';
import { patientName } from './build.js';

const PAGE_MARGINS = [34, 30, 34, 44];
const CONTENT_W = 595.28 - PAGE_MARGINS[0] - PAGE_MARGINS[2];

const C = {
  ...COLORS,
  ink: '#111827',
  box: '#9aa5ad',      // outlines (stay visible in black & white)
  soft: '#f3f6f6',     // very light fills
};

const BODY = 12;
const RASTER_RE = /^data:image\/(png|jpe?g);base64,([A-Za-z0-9+/]{12})/i;

/** PNG / JPEG data URL whose bytes really start with a PNG / JPEG signature (pdfmake may hang otherwise). */
export function okImage(s) {
  const m = typeof s === 'string' && s.length > 64 ? RASTER_RE.exec(s) : null;
  if (!m) return false;
  let head;
  try { head = atob(m[2]); } catch { return false; }
  const b = [...head].map(c => c.charCodeAt(0));
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  return png || jpg;
}

// Fallback labels if the library does not export EXERCISE_CATEGORIES.
const CATEGORY_LABELS = {
  mobilite: 'Mobilité', etirement: 'Étirement', renforcement: 'Renforcement', equilibre: 'Équilibre',
  proprioception: 'Proprioception', fonctionnel: 'Fonctionnel', respiratoire: 'Respiratoire',
  perineal: 'Périnéal', endurance: 'Endurance',
};
const LEVEL_LABELS = { 1: 'Débutant', 2: 'Intermédiaire', 3: 'Avancé' };

export const SAFETY_RULES = [
  'Une gêne modérée est acceptable pendant l’exercice (jusqu’à 5/10) ; elle doit avoir disparu le lendemain matin.',
  'Si la douleur augmente d’un jour à l’autre, réduisez le dosage et parlez-en à votre kinésithérapeute.',
  'Respirez régulièrement pendant l’effort, sans bloquer votre souffle.',
  'La régularité compte plus que l’intensité : mieux vaut un peu chaque jour que beaucoup de temps en temps.',
];
export const STOP_RULE = 'douleur vive ou inhabituelle, gonflement, malaise, essoufflement anormal, fourmillements nouveaux.';

// ---------- small helpers ----------

const str = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' && isFinite(v) ? String(v) : '');

/** string | string[] -> non-empty trimmed strings (strings are split on new lines). */
function toList(v) {
  if (Array.isArray(v)) return v.flatMap(toList);
  const s = str(v);
  if (!s) return [];
  return s.split(/\r?\n/).map(x => x.replace(/^\s*(?:[-•*·]|\d+[.)])\s+/, '').trim()).filter(Boolean);
}

const num = (v) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v;
  return typeof n === 'number' && isFinite(n) && n > 0 ? n : null;
};

const plural = (n, one, many) => `${fmtNum(n, 1)} ${n >= 2 ? many : one}`;

function fmtSeconds(s) {
  if (s >= 60 && s % 60 === 0) return `${fmtNum(s / 60)} min`;
  if (s > 60) return `${Math.floor(s / 60)} min ${s % 60} s`;
  return `${fmtNum(s, 1)} s`;
}

function fmtMinutes(m) {
  if (m >= 60 && m % 60 === 0) return plural(m / 60, 'heure', 'heures');
  return `${fmtNum(m, 1)} min`;
}

/**
 * Dosage -> French phrase, ex. « 3 séries de 10 répétitions — tenir 5 s — 2 fois par jour — côté droit ».
 * Returns '' when nothing is set.
 */
export function formatDosage(d) {
  d = d && typeof d === 'object' ? d : {};
  const sets = num(d.sets), reps = num(d.reps), hold = num(d.holdSec), dur = num(d.durationMin);
  const rest = num(d.restSec), perDay = num(d.perDay), perWeek = num(d.perWeek);
  const parts = [];
  const timed = dur && !reps && !hold;
  if (sets && reps) parts.push(`${plural(sets, 'série', 'séries')} de ${plural(reps, 'répétition', 'répétitions')}`);
  else if (sets && timed) parts.push(sets > 1 ? `${plural(sets, 'série', 'séries')} de ${fmtMinutes(dur)}` : fmtMinutes(dur));
  else if (sets) parts.push(plural(sets, 'série', 'séries'));
  else if (reps) parts.push(plural(reps, 'répétition', 'répétitions'));
  if (hold) parts.push(`tenir ${fmtSeconds(hold)}`);
  if (dur && !(sets && timed)) parts.push(parts.length ? `pendant ${fmtMinutes(dur)}` : fmtMinutes(dur));
  if (rest) parts.push(`repos ${fmtSeconds(rest)}${sets > 1 ? ' entre les séries' : reps > 1 ? ' entre les répétitions' : ''}`);
  if (perDay && perWeek) parts.push(`${fmtNum(perDay)} fois par jour, ${fmtNum(perWeek)} jours par semaine`);
  else if (perDay) parts.push(`${fmtNum(perDay)} fois par jour`);
  else if (perWeek) parts.push(`${fmtNum(perWeek)} fois par semaine`);
  const side = { G: 'côté gauche', D: 'côté droit', bilateral: 'des deux côtés' }[d.side];
  if (side) parts.push(side);
  return parts.join(' — ');
}

function firstName(patient) {
  const p = patient || {};
  const s = [str(p.prenom), str(p.nom).toUpperCase()].filter(Boolean).join(' ');
  return s || '';
}

function docDate(bilan, programme) {
  if (bilan && /^\d{4}-\d{2}-\d{2}$/.test(bilan.date || '')) return bilan.date;
  const u = str(programme && programme.updatedAt);
  return /^\d{4}-\d{2}-\d{2}/.test(u) ? u.slice(0, 10) : '';
}

function strip(s) {
  return String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

/** ex. 'Programme_exercices_DUPONT_Jean_2026-11-19.pdf' */
export function programmeFilename(bilan, patient) {
  const date = docDate(bilan, bilan && bilan.programme);
  const parts = ['Programme_exercices', strip(patient && patient.nom).toUpperCase(), strip(patient && patient.prenom), date];
  return parts.filter(Boolean).join('_') + '.pdf';
}

// ---------- page breaks ----------

let keepSeq = 0;
/** Tags a heading and the block that follows it so pageBreakBefore keeps them on the same page. */
function keepTogether(title, first, need = 0) {
  const n = ++keepSeq;
  // pdfmake only passes known properties to pageBreakBefore: the room needed (pt) travels in the id.
  title.id = `kp-h-${n}-${Math.round(need)}`;
  title.headlineLevel = 1;
  return [title, { ...first, id: `kp-b-${n}` }];
}

function headingBreak(node, followingNodesOnPage) {
  if (node.headlineLevel !== 1) return false;
  if (!followingNodesOnPage.length) return true;
  const m = /^kp-h-(\d+)-(\d+)$/.exec(node.id || '');
  // Not enough room left for the beginning of the next block.
  const pos = node.startPosition;
  if (m && pos && (1 - pos.verticalRatio) * (pos.pageInnerHeight || PAGE_BODY_H) < Number(m[2])) return true;
  return !!(m && !followingNodesOnPage.some(f => f.id === `kp-b-${m[1]}`));
}

// Page-1 texts (safety, advice): minimum size agreed for elderly readers.
const DENSE = 11.5;

const sectionTitle = (text) => ({ text, fontSize: 16, bold: true, color: C.accent, margin: [0, 10, 0, 4] });

const boxLayout = (o = {}) => ({
  hLineWidth: () => o.line ?? 0, vLineWidth: (i) => (o.left && i === 0 ? o.left : (o.line ?? 0)),
  hLineColor: () => o.color || C.box, vLineColor: (i) => (o.left && i === 0 ? (o.leftColor || C.accent) : (o.color || C.box)),
  fillColor: () => o.fill || null,
  paddingLeft: () => o.px ?? 10, paddingRight: () => o.px ?? 10, paddingTop: () => o.py ?? 6, paddingBottom: () => o.py ?? 6,
});

// ---------- header + patient line ----------

function headerBlock(s) {
  const lines = [];
  if (str(s.nomCabinet)) lines.push({ text: str(s.nomCabinet), bold: true, fontSize: 11.5, color: C.ink });
  const prat = [str(s.praticien), str(s.titre)].filter(Boolean).join(', ');
  if (prat) lines.push({ text: prat, fontSize: 10 });
  const contact = [str(s.telephone) && `Tél. ${str(s.telephone)}`, str(s.email)].filter(Boolean).join('  ·  ');
  if (contact) lines.push({ text: contact, fontSize: 10, color: C.muted });
  const cab = { stack: lines.length ? lines : [{ text: ' ' }], lineHeight: 1.1, width: '*' };
  const left = okImage(s.logo)
    ? { columns: [{ image: s.logo, fit: [40, 40], width: 40 }, cab], columnGap: 10, width: '*', _img: true }
    : cab;
  return [
    {
      columns: [left, { text: 'Mon programme d’exercices', fontSize: 20, bold: true, color: C.accent, alignment: 'right', width: 'auto', margin: [0, 6, 0, 0] }],
      columnGap: 12,
    },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_W, y2: 0, lineWidth: 1, lineColor: C.accent }], margin: [0, 6, 0, 6] },
  ];
}

function infoBox(bilan, patient, programme, settings) {
  const date = docDate(bilan, programme);
  const weeks = num(programme.dureeSemaines);
  const pair = (l, v, big) => ({ text: [{ text: `${l} : `, fontSize: 10, color: C.muted }, { text: v, bold: !!big, fontSize: big ? 13 : 11.5 }] });
  const col1 = [], col2 = [];
  if (firstName(patient)) col1.push(pair('Pour', firstName(patient), true));
  if (date) col1.push(pair('Date', formatDateFR(date)));
  if (str(programme.frequence)) col2.push(pair('Fréquence', str(programme.frequence)));
  if (weeks) col2.push(pair('Durée', plural(weeks, 'semaine', 'semaines')));
  const cols = [];
  if (col1.length) cols.push({ stack: col1, width: 'auto' });
  if (col2.length) cols.push({ stack: col2, width: '*' });
  if (str(settings.praticien) || okImage(settings.signature)) {
    const k = [{ text: 'Votre kinésithérapeute', fontSize: 9.5, color: C.muted }];
    if (str(settings.praticien)) k.push({ text: str(settings.praticien), bold: true, fontSize: 11 });
    if (okImage(settings.signature)) k.push({ image: settings.signature, fit: [110, 30], _img: true });
    cols.push({ stack: k, width: 120 });
  }
  if (!cols.length) return [];
  return [{
    table: { widths: ['*'], body: [[{ columns: cols, columnGap: 12, lineHeight: 1.15 }]] },
    layout: boxLayout({ left: 3, fill: C.soft, px: 10, py: 5 }),
  }];
}

// ---------- safety ----------

function painScale() {
  const cells = [];
  for (let i = 0; i <= 10; i++) {
    const ok = i <= 5;
    cells.push({ text: String(i), alignment: 'center', bold: true, fontSize: 10, lineHeight: 1, color: ok ? C.ink : '#ffffff', fillColor: ok ? '#ffffff' : '#6b7680', margin: [0, 1, 0, 0] });
  }
  return {
    stack: [
      {
        table: { widths: new Array(11).fill('*'), body: [cells] },
        layout: {
          hLineWidth: () => 0.8, vLineWidth: () => 0.8, hLineColor: () => '#6b7680', vLineColor: () => '#6b7680',
          paddingTop: () => 1.5, paddingBottom: () => 1.5,
        },
      },
      {
        columns: [
          { text: '0 à 5 : gêne acceptable', width: `${(6 / 11) * 100}%`, alignment: 'center' },
          { text: '6 à 10 : trop fort, réduisez', width: '*', alignment: 'center', bold: true },
        ],
        fontSize: 9.5, color: C.muted, margin: [0, 1, 0, 0],
      },
    ],
    margin: [0, 0, 0, 4],
  };
}

function safetyBox() {
  const stack = [
    {
      columns: [
        { text: 'Consignes de sécurité', fontSize: 15, bold: true, color: C.ink, width: 'auto' },
        { text: 'Douleur pendant l’exercice (0 = aucune, 10 = maximale)', fontSize: 10, color: C.muted, alignment: 'right', margin: [0, 4, 0, 0] },
      ],
      columnGap: 10, margin: [0, 0, 0, 3],
    },
    painScale(),
    { ul: SAFETY_RULES.map(t => ({ text: t, margin: [0, 0, 0, 1] })), fontSize: DENSE, lineHeight: 1.12 },
    {
      table: { widths: ['*'], body: [[{ text: [{ text: 'Arrêtez et contactez votre kinésithérapeute si : ', bold: true }, STOP_RULE], fontSize: DENSE, lineHeight: 1.12 }]] },
      layout: boxLayout({ line: 1.2, color: C.ink, px: 8, py: 3 }),
      margin: [0, 4, 0, 0],
    },
  ];
  return {
    table: { widths: ['*'], body: [[{ stack }]] },
    layout: boxLayout({ line: 1, px: 10, py: 7 }),
    unbreakable: true,
    margin: [0, 8, 0, 0],
  };
}

// ---------- general advice ----------

function adviceBlocks(text) {
  const out = [];
  let bullets = [], para = [];
  const flushPara = () => { if (para.length) { out.push({ text: para.join(' '), margin: [0, 0, 0, 3] }); para = []; } };
  const flushBullets = () => { if (bullets.length) { out.push({ ul: bullets, margin: [0, 0, 0, 3] }); bullets = []; } };
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    const m = /^(?:[-•*·]|\d+[.)])\s+(.*)$/.exec(line);
    if (!line) { flushPara(); flushBullets(); continue; }
    if (m) { flushPara(); bullets.push({ text: m[1], margin: [0, 0, 0, 1] }); } else { flushBullets(); para.push(line); }
  }
  flushPara(); flushBullets();
  if (out.length) out[out.length - 1].margin = [0, 0, 0, 0];
  return out;
}

function adviceSection(conseils) {
  const blocks = adviceBlocks(conseils);
  if (!blocks.length) return [];
  const box = {
    table: { widths: ['*'], body: [[{ stack: blocks, fontSize: DENSE, lineHeight: 1.12 }]] },
    layout: boxLayout({ left: 3, fill: C.accentLight, px: 10, py: 5 }),
  };
  return keepTogether(sectionTitle('Les conseils de votre kinésithérapeute'), box);
}

// ---------- exercise ----------

const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** Compact 7-day tick grid; one row per daily session (1 to 3). */
function tracker(dosage) {
  const perDay = Math.max(1, Math.min(3, Math.round(num(dosage && dosage.perDay) || 1)));
  const labelled = perDay > 1;
  const none = [false, false, false, false];
  const body = [[
    ...(labelled ? [{ text: '', border: none }] : []),
    ...DAYS.map(d => ({ text: d, bold: true, fontSize: 9, lineHeight: 1, alignment: 'center', color: C.ink, margin: [0, 1, 0, 0] })),
  ]];
  for (let r = 0; r < perDay; r++) {
    body.push([
      ...(labelled ? [{ text: `${r + 1}${r ? 'e' : 're'}`, border: none, fontSize: 8, lineHeight: 1, color: C.muted, alignment: 'right', margin: [0, 2.5, 2, 0] }] : []),
      ...DAYS.map(() => ({ text: ' ', fontSize: 10, lineHeight: 1, margin: [0, 1, 0, 1] })),
    ]);
  }
  return {
    table: { widths: [...(labelled ? [15] : []), ...new Array(7).fill(14)], body },
    layout: {
      hLineWidth: () => 0.8, vLineWidth: () => 0.8, hLineColor: () => '#4b5563', vLineColor: () => '#4b5563',
      paddingLeft: () => 0.5, paddingRight: () => 0.5, paddingTop: () => 0.5, paddingBottom: () => 0.5,
    },
    width: labelled ? 118 : 103,
  };
}

const label = (t) => ({ text: t, bold: true, fontSize: 10.5, color: C.accent, margin: [0, 0, 0, 1] });

function badge(n) {
  // Canvas disc + overlaid number (table cell fills are hidden by the header row fill).
  const t = String(n);
  return {
    stack: [
      { canvas: [{ type: 'ellipse', x: 12, y: 12, r1: 12, r2: 12, color: C.accent }] },
      { text: t, bold: true, fontSize: t.length > 1 ? 11.5 : 13, lineHeight: 1, color: '#ffffff', alignment: 'center', relativePosition: { x: 0, y: t.length > 1 ? -18.5 : -19.5 } },
    ],
    width: 24,
  };
}

/** Normalised exercise content for one programme item. */
function resolveItem(item, deps) {
  if (!item.exerciseId) {
    const c = item.custom && typeof item.custom === 'object' ? item.custom : {};
    return {
      title: str(c.title) || 'Exercice personnalisé', objective: str(c.objective), category: '', level: null,
      position: str(c.position), instructions: toList(c.instructions), precautions: toList(c.precautions), variants: null,
    };
  }
  let ex = null;
  try { ex = typeof deps.getExercise === 'function' ? deps.getExercise(item.exerciseId) : null; } catch { ex = null; }
  if (!ex || typeof ex !== 'object') {
    return { title: 'Exercice', objective: '', category: '', level: null, position: '', instructions: [], precautions: [], variants: null, missing: true };
  }
  return {
    title: str(ex.title) || 'Exercice', objective: str(ex.objective), category: str(ex.category), level: ex.level,
    position: str(ex.position), instructions: toList(ex.instructions), precautions: toList(ex.precautions),
    variants: ex.variants && typeof ex.variants === 'object' ? ex.variants : null, defaultDosage: ex.dosage,
  };
}

const PAGE_BODY_H = 841.89 - PAGE_MARGINS[1] - PAGE_MARGINS[3];
/** Rough row height (pt, over-estimated): rows taller than this may not be kept unbroken. */
const MAX_ROW = PAGE_BODY_H * 0.7;
const estLines = (s, chars = 74) => Math.max(1, Math.ceil(String(s || '').length / chars));
const estList = (list) => 16 + list.reduce((t, x) => t + estLines(x, 70) * 16 + 1, 0);

/**
 * One exercise = a framed table whose rows are its sub-blocks: header (repeated after a page break and kept
 * with the dosage row), dosage + tracker + starting position, steps, precautions + variants, practitioner note.
 * A page break may only fall between rows.
 */
function exerciseBlock(item, index, deps) {
  const ex = resolveItem(item, deps);
  const dosage = item.dosage && typeof item.dosage === 'object' ? item.dosage : (ex.defaultDosage || {});
  const cats = deps.categories || CATEGORY_LABELS;
  const catLabel = ex.category ? (cats[ex.category] || CATEGORY_LABELS[ex.category] || '') : '';
  const lvl = (deps.levels && deps.levels[ex.level]) || LEVEL_LABELS[ex.level];
  const meta = [catLabel, lvl ? `Niveau ${String(lvl).toLowerCase()}` : ''].filter(Boolean).join('\n');

  const titleStack = [{ text: ex.title, fontSize: 15, bold: true, color: C.ink, lineHeight: 1.05, margin: [0, 2, 0, 0] }];
  if (ex.objective) titleStack.push({ text: ex.objective, fontSize: 11, italics: true, lineHeight: 1.1, margin: [0, 1, 0, 0] });
  const header = {
    columns: [
      badge(index + 1),
      { stack: titleStack, width: '*' },
      ...(meta ? [{ text: meta, fontSize: 9, lineHeight: 1.1, color: C.muted, alignment: 'right', width: 92, margin: [0, 3, 0, 0] }] : []),
    ],
    columnGap: 8,
  };

  // Row 1: dosage + tracker (+ starting position).
  const dosageText = formatDosage(dosage);
  const first = [];
  if (ex.missing) {
    first.push({ text: 'Cet exercice n’est plus disponible dans la bibliothèque : suivez les explications données par votre kinésithérapeute pendant la séance.', italics: true, color: C.muted, margin: [0, 0, 0, 3] });
  }
  first.push({
    table: {
      widths: ['*'],
      body: [[{
        columns: [
          { stack: [
            { text: 'COMBIEN ?', fontSize: 8.5, bold: true, color: C.muted, characterSpacing: 0.5 },
            { text: dosageText || 'Selon les indications de votre kinésithérapeute', fontSize: dosageText ? 12.5 : BODY, bold: !!dosageText, italics: !dosageText, lineHeight: 1.1 },
          ], width: '*' },
          tracker(dosage),
        ],
        columnGap: 10,
      }]],
    },
    layout: boxLayout({ fill: C.soft, px: 8, py: 4 }),
  });
  if (ex.position) first.push({ text: [{ text: 'Position de départ : ', bold: true, color: C.accent }, ex.position], margin: [0, 4, 0, 0] });
  const rows = [{ stack: first }];
  const est = [40 + 16 * Math.max(2, Math.min(3, num(dosage.perDay) || 1)) + (ex.position ? estLines(ex.position) * 16 : 0) + (ex.missing ? 32 : 0)];

  if (ex.instructions.length) {
    rows.push({ stack: [label('Comment faire'), { ol: ex.instructions.map(t => ({ text: t, margin: [0, 0, 0, 1] })) }] });
    est.push(estList(ex.instructions));
  }
  const easier = str(ex.variants && ex.variants.easier), harder = str(ex.variants && ex.variants.harder);
  if (ex.precautions.length || easier || harder) {
    const s = [];
    if (ex.precautions.length) s.push(label('À éviter / précautions'), { ul: ex.precautions.map(t => ({ text: t, italics: true, margin: [0, 0, 0, 1] })) });
    if (easier || harder) {
      const parts = [];
      if (easier) parts.push({ text: 'Plus facile : ', bold: true }, easier);
      if (easier && harder) parts.push('   ·   ');
      if (harder) parts.push({ text: 'Plus difficile : ', bold: true }, harder);
      s.push({ text: parts, fontSize: 10, color: C.muted, lineHeight: 1.1, margin: [0, ex.precautions.length ? 3 : 0, 0, 0] });
    }
    rows.push({ stack: s });
    est.push((ex.precautions.length ? estList(ex.precautions) : 0) + (easier || harder ? estLines(`${easier} ${harder}`, 95) * 13 + 4 : 0));
  }
  const note = str(item.note);
  if (note) {
    rows.push({
      table: {
        widths: ['*'],
        body: [[{ stack: [
          { text: 'Le conseil de votre kiné', bold: true, fontSize: 10.5, color: C.accent },
          { text: note },
        ] }]],
      },
      layout: boxLayout({ left: 3.5, leftColor: C.ink, fill: C.accentLight, px: 8, py: 4 }),
    });
    est.push(24 + estLines(note, 70) * 16);
  }

  // pdfmake silently drops an unbreakable row taller than a page: let such a (custom) exercise split inside rows.
  const keepRows = est.every(h => h < MAX_ROW);
  const n = rows.length + 1;
  return {
    table: {
      widths: ['*'],
      headerRows: 1,
      keepWithHeaderRows: keepRows ? 1 : 0,
      dontBreakRows: keepRows,
      body: [[header], ...rows.map(r => [r])],
    },
    // Open frame (left bar + header band): nothing looks unfinished when the block continues on the next page.
    layout: {
      hLineWidth: (i) => (i === 1 ? 0.8 : 0),
      vLineWidth: (i) => (i === 0 ? 3 : 0),
      hLineColor: () => C.box, vLineColor: () => C.accent,
      fillColor: (row) => (row === 0 ? C.headFill : null),
      paddingLeft: () => 11, paddingRight: () => 8,
      paddingTop: (row) => (row === 0 ? 5 : row === 1 ? 6 : 5),
      paddingBottom: (row) => (row === 0 ? 5 : row === n - 1 ? 8 : 0),
    },
    margin: [0, 0, 0, 12],
    _head: est[0] + 50,
  };
}

// ---------- main ----------

/**
 * @param {{bilan, patient, settings?}} args
 * @param {{getExercise?: (id) => Exercise|null|undefined, categories?: {[id]: string}, levels?: {[n]: string}}} deps
 * @returns pdfmake document definition
 */
export function buildProgrammeDoc({ bilan, patient, settings = {} } = {}, deps = {}) {
  bilan = bilan || {};
  settings = settings || {};
  const programme = bilan.programme && typeof bilan.programme === 'object' ? bilan.programme : {};
  const items = Array.isArray(programme.items) ? programme.items.filter(i => i && typeof i === 'object') : [];

  const content = [
    ...headerBlock(settings),
    ...infoBox(bilan, patient, programme, settings),
    safetyBox(),
    ...adviceSection(programme.conseils),
  ];

  const blocks = items.map((it, i) => exerciseBlock(it, i, deps));
  // A trailing bottom margin can overflow into an empty last page.
  if (blocks.length) blocks[blocks.length - 1].margin = [0, 0, 0, 0];
  const heading = {
    stack: [
      { text: items.length > 1 ? `Mes ${items.length} exercices` : 'Mon exercice', fontSize: 16, bold: true, color: C.accent },
      ...(items.length ? [{ text: 'Chaque jour, cochez la case de l’exercice quand il est fait : cela vous aide, et nous aide à adapter le programme.', fontSize: 10.5, color: C.muted }] : []),
    ],
    margin: [0, 10, 0, 6],
  };
  if (blocks.length) {
    content.push(...keepTogether(heading, blocks[0], blocks[0]._head + 40), ...blocks.slice(1));
  } else {
    content.push(heading, { text: 'Aucun exercice n’a encore été ajouté à ce programme.', italics: true, color: C.muted });
  }

  const date = docDate(bilan, programme);
  const footerLeft = [str(settings.nomCabinet) || str(settings.praticien), str(settings.telephone) && `Tél. ${str(settings.telephone)}`]
    .filter(Boolean).join('  ·  ');

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: PAGE_MARGINS,
    info: {
      title: `Programme d’exercices — ${patientName(patient)}${date ? ` — ${formatDateFR(date)}` : ''}`,
      author: str(settings.praticien) || str(settings.nomCabinet) || 'KinéBilan',
      subject: 'Programme d’exercices à domicile',
      keywords: 'kinésithérapie, exercices, auto-rééducation',
      creator: 'KinéBilan',
      producer: 'KinéBilan (pdfmake)',
    },
    content,
    footer: (currentPage, pageCount) => ({
      margin: [PAGE_MARGINS[0], 12, PAGE_MARGINS[2], 0],
      stack: [
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_W, y2: 0, lineWidth: 0.5, lineColor: C.rule }] },
        {
          columns: [
            { text: footerLeft || ' ', width: '*' },
            { text: `Page ${currentPage} / ${pageCount}`, width: 'auto', alignment: 'right' },
          ],
          fontSize: 9.5, color: C.muted, margin: [0, 4, 0, 0],
        },
      ],
    }),
    pageBreakBefore: (node, followingNodesOnPage) => headingBreak(node, followingNodesOnPage),
    defaultStyle: { font: 'Roboto', fontSize: BODY, lineHeight: 1.15, color: C.text },
  };
}
