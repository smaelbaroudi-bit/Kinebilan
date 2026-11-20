// Patient exercise programme: pure pdfmake document definition builder (no DOM) — testable under Node.
import { formatDateFR } from '../utils.js';
import { COLORS, fmtNum } from './format.js';
import { patientName } from './build.js';

const PAGE_MARGINS = [42, 38, 42, 60];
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

// ---------- keep headings with their first block ----------

let keepSeq = 0;
function keepTogether(title, first) {
  const n = ++keepSeq;
  title.id = `kp-h-${n}`;
  title.headlineLevel = 1;
  // The id goes on the block itself (not a wrapper) so an unbreakable block moved to the next page
  // is not reported as following the heading.
  return [title, { ...first, id: `kp-b-${n}` }];
}

function headingBreak(node, followingNodesOnPage) {
  // Long (breakable) exercise: never start it in the lower part of a page.
  if (node.headlineLevel === 2) return !!(node.startPosition && node.startPosition.verticalRatio > 0.55);
  if (node.headlineLevel !== 1) return false;
  if (!followingNodesOnPage.length) return true;
  const m = /^kp-h-(\d+)$/.exec(node.id || '');
  return !!(m && !followingNodesOnPage.some(f => f.id === `kp-b-${m[1]}`));
}

const sectionTitle = (text) => ({
  text, fontSize: 17, bold: true, color: C.accent, margin: [0, 14, 0, 7],
});

// ---------- header ----------

function headerBlock(s) {
  const lines = [];
  if (str(s.nomCabinet)) lines.push({ text: str(s.nomCabinet), bold: true, fontSize: 12.5, color: C.ink });
  const prat = [str(s.praticien), str(s.titre)].filter(Boolean).join(', ');
  if (prat) lines.push({ text: prat, fontSize: 10.5, color: C.text });
  const contact = [str(s.telephone) && `Tél. ${str(s.telephone)}`, str(s.email)].filter(Boolean).join('   ·   ');
  if (contact) lines.push({ text: contact, fontSize: 10.5, color: C.muted });
  const block = [];
  if (lines.length || okImage(s.logo)) {
    const stack = { stack: lines.length ? lines : [{ text: ' ' }], lineHeight: 1.15, width: '*' };
    block.push(okImage(s.logo)
      ? { columns: [{ image: s.logo, fit: [48, 48], width: 48 }, stack], columnGap: 12, _img: true }
      : stack);
    block.push({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_W, y2: 0, lineWidth: 0.8, lineColor: C.box }], margin: [0, 8, 0, 0] });
  }
  return block;
}

// ---------- patient / programme box ----------

function infoBox(bilan, patient, programme, settings) {
  const rows = [];
  const name = firstName(patient);
  const date = docDate(bilan, programme);
  if (name) rows.push(['Pour', name]);
  if (date) rows.push(['Date', formatDateFR(date)]);
  if (str(programme.frequence)) rows.push(['Fréquence', str(programme.frequence)]);
  const weeks = num(programme.dureeSemaines);
  if (weeks) rows.push(['Durée', plural(weeks, 'semaine', 'semaines')]);
  const left = rows.length ? {
    table: {
      widths: [78, '*'],
      body: rows.map(([l, v], i) => [
        { text: l, fontSize: 11, color: C.muted, margin: [0, 1.5, 0, 0] },
        { text: v, fontSize: i === 0 ? 14 : BODY, bold: i === 0 },
      ]),
    },
    layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 0, paddingRight: () => 4, paddingTop: () => 2, paddingBottom: () => 2 },
  } : { text: ' ' };

  const right = [];
  if (str(settings.praticien) || okImage(settings.signature)) {
    right.push({ text: 'Votre kinésithérapeute', fontSize: 10, color: C.muted });
    if (str(settings.praticien)) right.push({ text: str(settings.praticien), bold: true, fontSize: 11.5, margin: [0, 1, 0, 0] });
    if (okImage(settings.signature)) right.push({ image: settings.signature, fit: [130, 46], margin: [0, 3, 0, 0], _img: true });
  }
  const cell = right.length
    ? { columns: [{ ...left, width: '*' }, { stack: right, width: 140 }], columnGap: 12 }
    : left;
  return {
    table: { widths: ['*'], body: [[cell]] },
    layout: {
      hLineWidth: () => 0, vLineWidth: (i) => (i === 0 ? 3 : 0), vLineColor: () => C.accent,
      fillColor: () => C.soft,
      paddingLeft: () => 12, paddingRight: () => 10, paddingTop: () => 8, paddingBottom: () => 8,
    },
    margin: [0, 0, 0, 4],
  };
}

// ---------- safety ----------

function painScale() {
  const cells = [];
  for (let i = 0; i <= 10; i++) {
    const ok = i <= 5;
    cells.push({ text: String(i), alignment: 'center', bold: true, fontSize: 10.5, color: ok ? C.ink : '#ffffff', fillColor: ok ? '#ffffff' : '#6b7680' });
  }
  return {
    stack: [
      {
        table: { widths: new Array(11).fill('*'), body: [cells] },
        layout: {
          hLineWidth: () => 0.8, vLineWidth: () => 0.8, hLineColor: () => '#6b7680', vLineColor: () => '#6b7680',
          paddingTop: () => 2, paddingBottom: () => 1,
        },
      },
      {
        columns: [
          { text: '0 à 5 : gêne acceptable', width: `${(6 / 11) * 100}%`, alignment: 'center' },
          { text: '6 à 10 : trop fort, réduisez', width: '*', alignment: 'center', bold: true },
        ],
        fontSize: 9.5, color: C.muted, margin: [0, 2, 0, 0],
      },
    ],
    margin: [0, 2, 0, 8],
  };
}

function safetyBox() {
  const stack = [
    { text: 'Consignes de sécurité', fontSize: 16, bold: true, color: C.ink, margin: [0, 0, 0, 6] },
    { text: 'Douleur pendant l’exercice (0 = aucune, 10 = maximale)', fontSize: 10.5, color: C.muted, margin: [0, 0, 0, 3] },
    painScale(),
    { ul: SAFETY_RULES.map(t => ({ text: t, margin: [0, 0, 0, 3] })), fontSize: BODY },
    {
      table: {
        widths: ['*'],
        body: [[{
          text: [
            { text: 'Arrêtez et contactez votre kinésithérapeute si : ', bold: true },
            STOP_RULE,
          ],
          fontSize: BODY,
        }]],
      },
      layout: {
        hLineWidth: () => 1.2, vLineWidth: () => 1.2, hLineColor: () => C.ink, vLineColor: () => C.ink,
        paddingLeft: () => 9, paddingRight: () => 9, paddingTop: () => 6, paddingBottom: () => 6,
      },
      margin: [0, 5, 0, 0],
    },
  ];
  return {
    table: { widths: ['*'], body: [[{ stack }]] },
    layout: {
      hLineWidth: () => 1, vLineWidth: () => 1, hLineColor: () => C.box, vLineColor: () => C.box,
      paddingLeft: () => 14, paddingRight: () => 14, paddingTop: () => 10, paddingBottom: () => 12,
    },
    unbreakable: true,
    margin: [0, 12, 0, 0],
  };
}

// ---------- general advice ----------

function adviceBlocks(text) {
  const lines = String(text || '').split(/\r?\n/);
  const out = [];
  let bullets = [], para = [];
  const flushPara = () => { if (para.length) { out.push({ text: para.join(' '), margin: [0, 0, 0, 5] }); para = []; } };
  const flushBullets = () => { if (bullets.length) { out.push({ ul: bullets, margin: [0, 0, 0, 5] }); bullets = []; } };
  for (const raw of lines) {
    const line = raw.trim();
    const m = /^(?:[-•*·]|\d+[.)])\s+(.*)$/.exec(line);
    if (!line) { flushPara(); flushBullets(); continue; }
    if (m) { flushPara(); bullets.push({ text: m[1], margin: [0, 0, 0, 2] }); } else { flushBullets(); para.push(line); }
  }
  flushPara(); flushBullets();
  if (out.length) out[out.length - 1].margin = [0, 0, 0, 0];
  return out;
}

function adviceSection(conseils) {
  const blocks = adviceBlocks(conseils);
  if (!blocks.length) return [];
  const box = {
    table: { widths: ['*'], dontBreakRows: false, body: [[{ stack: blocks, fontSize: BODY }]] },
    layout: {
      hLineWidth: () => 0, vLineWidth: (i) => (i === 0 ? 3 : 0), vLineColor: () => C.accent,
      fillColor: () => C.accentLight,
      paddingLeft: () => 12, paddingRight: () => 10, paddingTop: () => 8, paddingBottom: () => 8,
    },
  };
  return keepTogether(sectionTitle('Les conseils de votre kinésithérapeute'), box);
}

// ---------- exercise block ----------

const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** 7-day tick grid; one row per daily session (1 to 3). */
function tracker(dosage) {
  const perDay = Math.max(1, Math.min(3, Math.round(num(dosage && dosage.perDay) || 1)));
  const labelled = perDay > 1;
  const noBorder = [false, false, false, false];
  const box = { text: ' ', fontSize: 12, lineHeight: 1, margin: [0, 2, 0, 2] };
  const body = [[
    ...(labelled ? [{ text: '', border: noBorder }] : []),
    ...DAYS.map(d => ({ text: d, bold: true, fontSize: 10, lineHeight: 1, alignment: 'center', color: C.ink, margin: [0, 1, 0, 0] })),
  ]];
  for (let r = 0; r < perDay; r++) {
    body.push([
      ...(labelled ? [{ text: `${r + 1}${r ? 'e' : 're'}`, border: noBorder, fontSize: 8.5, color: C.muted, alignment: 'right', margin: [0, 4, 3, 0] }] : []),
      ...DAYS.map(() => ({ ...box })),
    ]);
  }
  return {
    stack: [
      {
        table: { widths: [...(labelled ? [18] : []), ...new Array(7).fill(17)], body },
        layout: {
          hLineWidth: () => 0.9, vLineWidth: () => 0.9,
          hLineColor: () => '#4b5563', vLineColor: () => '#4b5563',
          paddingLeft: () => 1, paddingRight: () => 1, paddingTop: () => 1, paddingBottom: () => 1,
        },
      },
    ],
    width: labelled ? 162 : 140,
  };
}

const label = (t) => ({ text: t, bold: true, fontSize: 11, color: C.accent, margin: [0, 6, 0, 1] });

function badge(n) {
  // Canvas disc + overlaid number (table cell fills are hidden by the header row fill).
  const t = String(n);
  return {
    stack: [
      { canvas: [{ type: 'ellipse', x: 14, y: 14, r1: 14, r2: 14, color: C.accent }] },
      { text: t, bold: true, fontSize: t.length > 1 ? 13 : 15, lineHeight: 1, color: '#ffffff', alignment: 'center', relativePosition: { x: 0, y: t.length > 1 ? -22 : -23 } },
    ],
    width: 28,
  };
}

/** Normalised exercise content for one programme item. */
function resolveItem(item, deps) {
  const it = item && typeof item === 'object' ? item : {};
  if (!it.exerciseId) {
    const c = it.custom && typeof it.custom === 'object' ? it.custom : {};
    return {
      title: str(c.title) || 'Exercice personnalisé',
      objective: str(c.objective),
      category: '', level: null,
      position: str(c.position),
      instructions: toList(c.instructions),
      precautions: toList(c.precautions),
      variants: null,
    };
  }
  let ex = null;
  try { ex = typeof deps.getExercise === 'function' ? deps.getExercise(it.exerciseId) : null; } catch { ex = null; }
  if (!ex || typeof ex !== 'object') {
    return {
      title: 'Exercice', objective: '', category: '', level: null, position: '', instructions: [], precautions: [], variants: null,
      missing: true,
    };
  }
  return {
    title: str(ex.title) || 'Exercice',
    objective: str(ex.objective),
    category: str(ex.category),
    level: ex.level,
    position: str(ex.position),
    instructions: toList(ex.instructions),
    precautions: toList(ex.precautions),
    variants: ex.variants && typeof ex.variants === 'object' ? ex.variants : null,
    defaultDosage: ex.dosage,
  };
}

const PAGE_BODY_H = 841.89 - PAGE_MARGINS[1] - PAGE_MARGINS[3];
const MAX_UNBREAKABLE = PAGE_BODY_H * 0.85;

/** Conservative height estimate (pt) of an exercise block (over-estimates on purpose). */
function estimateHeight(ex, dosageText, note, dosage) {
  const LINE = 17.5, CHARS = 70;
  const lines = (s, chars = CHARS) => Math.max(1, Math.ceil(String(s || '').length / chars));
  const perDay = Math.max(1, Math.min(3, Math.round(num(dosage && dosage.perDay) || 1)));
  let h = 40 + 26 + (ex.objective ? lines(ex.objective, 60) * 16 : 0);              // borders, paddings, header
  h += 18 + Math.max(34 + 19 * perDay, 14 + lines(dosageText, 34) * 19);             // dosage + tracker
  if (ex.missing) h += 2 * LINE;
  if (ex.position) h += 8 + lines('Position de départ : ' + ex.position) * LINE;
  if (ex.instructions.length) h += 22 + ex.instructions.reduce((t, x) => t + lines(x, CHARS - 4) * LINE + 2, 0);
  if (ex.precautions.length) h += 22 + ex.precautions.reduce((t, x) => t + lines(x, CHARS - 6) * LINE + 2, 0);
  const v = ex.variants || {};
  if (v.easier || v.harder) h += 10 + (v.easier ? lines(v.easier, 80) : 0) * 15 + (v.harder ? lines(v.harder, 80) : 0) * 15;
  if (note) h += 36 + lines(note, CHARS - 4) * LINE;
  return h;
}

function exerciseBlock(item, index, deps) {
  const ex = resolveItem(item, deps);
  const dosage = item && item.dosage && typeof item.dosage === 'object' ? item.dosage : (ex.defaultDosage || {});
  const cats = deps.categories || CATEGORY_LABELS;
  const catLabel = ex.category ? (cats[ex.category] || CATEGORY_LABELS[ex.category] || '') : '';
  const lvl = (deps.levels && deps.levels[ex.level]) || LEVEL_LABELS[ex.level];
  const meta = [catLabel, lvl ? `Niveau ${String(lvl).toLowerCase()}` : ''].filter(Boolean).join('\n');

  // Header: number, title, objective.
  const titleStack = [{ text: ex.title, fontSize: 16, bold: true, color: C.ink, lineHeight: 1.1, margin: [0, 3, 0, 0] }];
  if (ex.objective) titleStack.push({ text: ex.objective, fontSize: 11.5, italics: true, color: C.text, margin: [0, 2, 0, 0] });
  const header = {
    columns: [
      badge(index + 1),
      { stack: titleStack, width: '*' },
      ...(meta ? [{ text: meta, fontSize: 9.5, lineHeight: 1.1, color: C.muted, alignment: 'right', width: 96, margin: [0, 5, 0, 0] }] : []),
    ],
    columnGap: 10,
  };

  const body = [];
  if (ex.missing) {
    body.push({ text: 'Cet exercice n’est plus disponible dans la bibliothèque : suivez les explications données par votre kinésithérapeute pendant la séance.', italics: true, color: C.muted });
  }

  // Dosage + weekly tracker side by side.
  const dosageText = formatDosage(dosage);
  const dosageNode = {
    stack: [
      { text: 'COMBIEN ?', fontSize: 9, bold: true, color: C.muted, characterSpacing: 0.6, margin: [0, 0, 0, 2] },
      { text: dosageText || 'Selon les indications de votre kinésithérapeute', fontSize: dosageText ? 13.5 : BODY, bold: !!dosageText, italics: !dosageText, lineHeight: 1.2 },
    ],
    width: '*',
  };
  body.push({
    table: {
      widths: ['*'],
      body: [[{ columns: [dosageNode, tracker(dosage)], columnGap: 14 }]],
    },
    layout: {
      hLineWidth: () => 0, vLineWidth: () => 0, fillColor: () => C.soft,
      paddingLeft: () => 10, paddingRight: () => 8, paddingTop: () => 6, paddingBottom: () => 6,
    },
    margin: [0, 5, 0, 0],
  });

  if (ex.position) {
    body.push({ text: [{ text: 'Position de départ : ', bold: true, color: C.accent }, ex.position], margin: [0, 7, 0, 0] });
  }
  if (ex.instructions.length) {
    body.push(label('Comment faire'));
    body.push({ ol: ex.instructions.map(t => ({ text: t, margin: [0, 0, 0, 2] })) });
  }
  if (ex.precautions.length) {
    body.push(label('À éviter / précautions'));
    body.push({ ul: ex.precautions.map(t => ({ text: t, italics: true, margin: [0, 0, 0, 2] })) });
  }
  const easier = str(ex.variants && ex.variants.easier), harder = str(ex.variants && ex.variants.harder);
  if (easier || harder) {
    const v = [];
    if (easier) v.push({ text: [{ text: 'Plus facile : ', bold: true }, easier] });
    if (harder) v.push({ text: [{ text: 'Plus difficile : ', bold: true }, harder], margin: [0, easier ? 2 : 0, 0, 0] });
    body.push({ stack: v, fontSize: 10.5, color: C.muted, margin: [0, 8, 0, 0] });
  }
  const note = str(item && item.note);
  if (note) {
    body.push({
      table: {
        widths: ['*'],
        body: [[{
          stack: [
            { text: 'Le conseil de votre kiné', bold: true, fontSize: 11, color: C.accent, margin: [0, 0, 0, 2] },
            { text: note, fontSize: BODY, bold: false },
          ],
        }]],
      },
      layout: {
        hLineWidth: () => 0, vLineWidth: (i) => (i === 0 ? 3.5 : 0), vLineColor: () => C.ink,
        fillColor: () => C.accentLight,
        paddingLeft: () => 10, paddingRight: () => 8, paddingTop: () => 6, paddingBottom: () => 6,
      },
      margin: [0, 9, 0, 0],
    });
  }

  // pdfmake silently drops an unbreakable block taller than a page: very long (custom) exercises may
  // break across pages instead, with their header repeated.
  const keep = estimateHeight(ex, dosageText, note, dosage) < MAX_UNBREAKABLE;
  return {
    table: {
      widths: ['*'],
      body: [[header], [{ stack: body }]],
      headerRows: keep ? 0 : 1,
      dontBreakRows: keep,
    },
    layout: {
      hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 0.9 : 0.5),
      vLineWidth: () => 0.9,
      hLineColor: () => C.box, vLineColor: () => C.box,
      fillColor: (row) => (row === 0 ? C.headFill : null),
      paddingLeft: () => 12, paddingRight: () => 12,
      paddingTop: (row) => (row === 0 ? 6 : 5), paddingBottom: (row) => (row === 0 ? 6 : 9),
    },
    unbreakable: keep,
    ...(keep ? {} : { headlineLevel: 2 }),
    margin: [0, 0, 0, 12],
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
    { text: 'Mon programme d’exercices', fontSize: 24, bold: true, color: C.accent, margin: [0, 12, 0, 8] },
    infoBox(bilan, patient, programme, settings),
    safetyBox(),
    ...adviceSection(programme.conseils),
  ];

  const blocks = items.map((it, i) => exerciseBlock(it, i, deps));
  // A trailing bottom margin can overflow into an empty last page.
  if (blocks.length) blocks[blocks.length - 1].margin = [0, 0, 0, 0];
  const heading = {
    stack: [
      { text: items.length > 1 ? `Mes ${items.length} exercices` : 'Mon exercice', fontSize: 17, bold: true, color: C.accent },
      ...(items.length ? [{ text: 'Chaque jour, cochez la case de l’exercice quand il est fait : cela vous aide, et nous aide à adapter le programme.', fontSize: 11, color: C.muted, margin: [0, 2, 0, 0] }] : []),
    ],
    margin: [0, 14, 0, 8],
  };
  if (blocks.length) {
    content.push(...keepTogether(heading, blocks[0]), ...blocks.slice(1));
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
      margin: [PAGE_MARGINS[0], 16, PAGE_MARGINS[2], 0],
      stack: [
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: CONTENT_W, y2: 0, lineWidth: 0.5, lineColor: C.rule }] },
        {
          columns: [
            { text: footerLeft || ' ', width: '*' },
            { text: `Page ${currentPage} / ${pageCount}`, width: 'auto', alignment: 'right' },
          ],
          fontSize: 9.5, color: C.muted, margin: [0, 5, 0, 0],
        },
      ],
    }),
    pageBreakBefore: (node, followingNodesOnPage) => headingBreak(node, followingNodesOnPage),
    defaultStyle: { font: 'Roboto', fontSize: BODY, lineHeight: 1.22, color: C.text },
  };
}
