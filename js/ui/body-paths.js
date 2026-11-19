// Shared, DOM-free geometry for the body chart (editor + PDF export).
// Shapes are described as { tag, attrs } so they can be rendered either as DOM nodes or as SVG strings.
// Only path / circle / rect / line / polygon / text / g are used (svg-to-pdfkit compatible).

export const VIEW_W = 200;
export const VIEW_H = 440;

export const MARK_KINDS = [
  { id: 'douleur', label: 'Douleur', color: '#d32f2f' },
  { id: 'irradiation', label: 'Irradiation', color: '#e65100' },
  { id: 'paresthesie', label: 'Paresthésie', color: '#7b1fa2' },
  { id: 'raideur', label: 'Raideur', color: '#1565c0' },
];
export const KIND_BY_ID = Object.fromEntries(MARK_KINDS.map(k => [k.id, k]));

export const VIEWS = [
  { id: 'face', label: 'Face', left: 'D', right: 'G' }, // front: patient's right is on image left
  { id: 'dos', label: 'Dos', left: 'G', right: 'D' },
];

const r1 = n => Math.round(n * 10) / 10;

// Right half of the body outline (image right, x > 100), from the neck under the head down to the crotch.
// Format: start point, then cubic segments [c1x, c1y, c2x, c2y, x, y].
const HALF_START = [108.6, 60];
const HALF_SEGMENTS = [
  // neck -> trapezius -> shoulder
  [109, 70, 111, 78, 121, 82],
  [134, 86, 145, 87, 150, 97],
  // deltoid / outer upper arm -> elbow
  [154, 106, 156, 120, 157, 136],
  [158, 150, 160, 162, 162, 173],
  // outer forearm -> wrist
  [166, 190, 170, 208, 171, 224],
  // hand
  [174, 232, 178, 243, 178, 254],
  [178, 263, 175, 269, 170, 269],
  [165, 269, 162, 263, 161, 255],
  [160, 246, 160, 236, 161, 228],
  // inner forearm -> inner elbow -> inner upper arm -> armpit
  [159, 212, 154, 196, 150, 180],
  [147, 162, 143, 140, 138, 121],
  [137, 118, 135, 116, 133, 116],
  // flank -> waist -> hip
  [134, 134, 128, 152, 127, 168],
  [126, 184, 132, 200, 135, 214],
  // outer thigh -> knee
  [139, 240, 136, 285, 128, 318],
  // calf -> ankle
  [126, 330, 131, 348, 129, 368],
  [127, 386, 121, 398, 118, 408],
  // foot (front view: short forward wedge)
  [118, 415, 126, 419, 129, 425],
  [131, 431, 119, 432, 108, 430],
  [104, 429, 103, 421, 104, 411],
  // inner leg -> inner knee -> crotch
  [105, 392, 103, 372, 105, 352],
  [107, 336, 108, 326, 106, 316],
  [104, 290, 104, 256, 100, 230],
];

function buildOutline() {
  const mx = x => 200 - x;
  let d = `M${HALF_START[0]} ${HALF_START[1]}`;
  for (const s of HALF_SEGMENTS) d += `C${s.join(' ')}`;
  // Mirrored half, walked backwards (crotch -> left neck).
  const pts = [HALF_START, ...HALF_SEGMENTS.map(s => [s[4], s[5]])];
  for (let i = HALF_SEGMENTS.length - 1; i >= 0; i--) {
    const s = HALF_SEGMENTS[i];
    const prev = pts[i];
    d += `C${r1(mx(s[2]))} ${s[3]} ${r1(mx(s[0]))} ${s[1]} ${r1(mx(prev[0]))} ${prev[1]}`;
  }
  return d;
}

export const BODY_OUTLINE = buildOutline();
export const HEAD = { cx: 100, cy: 36, rx: 20, ry: 26 };

// Ellipse as a path (svg-to-pdfkit handles path arcs well; avoids the <ellipse> element).
function ellipsePath({ cx, cy, rx, ry }) {
  return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
}
export const HEAD_PATH = ellipsePath(HEAD);

// Discrete anatomical landmarks per view (thin lines).
const DETAILS = {
  face: [
    // clavicles
    'M91 80C84 84 76 85 64 86',
    'M109 80C116 84 124 85 136 86',
    // pectoral hints
    'M72 120C80 128 92 128 98 124',
    'M128 120C120 128 108 128 102 124',
    // navel
    'M98.5 164a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0',
    // inguinal folds
    'M72 204C82 214 92 222 99 229',
    'M128 204C118 214 108 222 101 229',
    // knees
    'M81 318C84 322 90 322 93 318',
    'M119 318C116 322 110 322 107 318',
  ],
  dos: [
    // scapulae
    'M74 100C70 116 72 132 80 146C86 140 92 124 92 106',
    'M126 100C130 116 128 132 120 146C114 140 108 124 108 106',
    // iliac crests
    'M72 198C82 192 91 194 98 198',
    'M128 198C118 192 109 194 102 198',
    // gluteal folds
    'M68 246C78 254 90 254 99 247',
    'M132 246C122 254 110 254 101 247',
    // popliteal creases
    'M80 326C85 329 90 329 94 326',
    'M120 326C115 329 110 329 106 326',
    // heels
    'M84 418C87 422 92 422 95 418',
    'M116 418C113 422 108 422 105 418',
  ],
};

/**
 * Silhouette shapes for one view, in view coordinates (0..200 x 0..440).
 * opts.stroke / opts.fill / opts.detail: colors (e.g. 'currentColor' in the editor, hex in PDF).
 */
export function silhouetteShapes(view, { stroke = '#555555', fill = 'none', detail = '#9e9e9e', sw = 1.6 } = {}) {
  const out = [
    { tag: 'path', attrs: { d: BODY_OUTLINE, fill, stroke, 'stroke-width': sw, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' } },
    { tag: 'path', attrs: { d: HEAD_PATH, fill, stroke, 'stroke-width': sw } },
  ];
  // median line (discreet, dashed)
  out.push({ tag: 'line', attrs: { x1: 100, y1: 14, x2: 100, y2: view === 'dos' ? 247 : 229, stroke: detail, 'stroke-width': 0.8, 'stroke-dasharray': '3 3' } });
  for (const d of DETAILS[view] || []) {
    out.push({ tag: 'path', attrs: { d, fill: 'none', stroke: detail, 'stroke-width': 0.9, 'stroke-linecap': 'round' } });
  }
  if (view === 'dos') {
    // vertebral line accent along the spine
    out.push({ tag: 'line', attrs: { x1: 100, y1: 66, x2: 100, y2: 198, stroke: detail, 'stroke-width': 1.1 } });
  }
  return out;
}

/** Symbol for one kind, centered on (x, y), size s (half extent) in the target coordinates. */
export function symbolShapes(kind, x, y, s = 6) {
  const k = KIND_BY_ID[kind] || KIND_BY_ID.douleur;
  const c = k.color;
  switch (k.id) {
    case 'irradiation': {
      // arrow ➜ pointing right
      const p = [
        [x - s, y - s * 0.32], [x + s * 0.1, y - s * 0.32], [x + s * 0.1, y - s * 0.85],
        [x + s * 1.05, y], [x + s * 0.1, y + s * 0.85], [x + s * 0.1, y + s * 0.32], [x - s, y + s * 0.32],
      ];
      return [{ tag: 'polygon', attrs: { points: p.map(q => q.map(r1).join(',')).join(' '), fill: c, stroke: '#ffffff', 'stroke-width': 0.8, 'stroke-linejoin': 'round' } }];
    }
    case 'paresthesie': {
      // asterisk ✳ (three crossing strokes)
      const g = [];
      for (const a of [90, 30, -30]) {
        const rad = a * Math.PI / 180, dx = Math.cos(rad) * s, dy = Math.sin(rad) * s;
        g.push({ tag: 'line', attrs: { x1: r1(x - dx), y1: r1(y - dy), x2: r1(x + dx), y2: r1(y + dy), stroke: c, 'stroke-width': r1(s * 0.42), 'stroke-linecap': 'round' } });
      }
      return g;
    }
    case 'raideur':
      return [{ tag: 'rect', attrs: { x: r1(x - s * 0.82), y: r1(y - s * 0.82), width: r1(s * 1.64), height: r1(s * 1.64), fill: c, stroke: '#ffffff', 'stroke-width': 0.8 } }];
    default:
      return [{ tag: 'circle', attrs: { cx: r1(x), cy: r1(y), r: r1(s * 0.85), fill: c, stroke: '#ffffff', 'stroke-width': 0.8 } }];
  }
}

/** Shapes for a mark placed in a view (view coordinates). */
export function markShapes(mark, s = 6) {
  const x = clamp01(mark.x) * VIEW_W, y = clamp01(mark.y) * VIEW_H;
  const out = symbolShapes(mark.kind, x, y, s);
  if (mark.kind === 'douleur' && Number.isFinite(mark.intensity)) {
    out.push({
      tag: 'text',
      attrs: { x: r1(x + s * 1.0), y: r1(y - s * 0.5), 'font-size': r1(s * 1.9), 'font-family': 'Helvetica, Arial, sans-serif', 'font-weight': 'bold', fill: KIND_BY_ID.douleur.color },
      text: String(mark.intensity),
    });
  }
  return out;
}

export function clamp01(n) {
  n = Number(n);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;
}

export function normalizeMarks(value) {
  const marks = value && Array.isArray(value.marks) ? value.marks : [];
  return marks
    .filter(m => m && (m.view === 'face' || m.view === 'dos'))
    .map(m => {
      const o = { x: clamp01(m.x), y: clamp01(m.y), view: m.view, kind: KIND_BY_ID[m.kind] ? m.kind : 'douleur' };
      if (o.kind === 'douleur' && m.intensity !== undefined && m.intensity !== null && m.intensity !== '' && Number.isFinite(Number(m.intensity))) {
        o.intensity = Math.min(10, Math.max(0, Math.round(Number(m.intensity))));
      }
      return o;
    });
}

// --- string serialization (no DOM) ---
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function shapeToString(sh) {
  const a = Object.entries(sh.attrs || {}).map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
  if (sh.children) return `<${sh.tag}${a}>${sh.children.map(shapeToString).join('')}</${sh.tag}>`;
  if (sh.text !== undefined) return `<${sh.tag}${a}>${esc(sh.text)}</${sh.tag}>`;
  return `<${sh.tag}${a}/>`;
}
