// Body chart widget (editor) + standalone SVG export for the PDF.
import { h } from '../utils.js';
import {
  VIEW_W, VIEW_H, MARK_KINDS, KIND_BY_ID, VIEWS,
  silhouetteShapes, symbolShapes, markShapes, normalizeMarks, shapeToString,
} from './body-paths.js';

const TAP_SLOP = 10;      // px of movement still counted as a tap
const HIT_RADIUS = 30;    // view units: fallback radius of the invisible hit circle while the chart has no size yet
const HIT_PX = 46;        // QA-019: on-screen diameter of the hit circle (≥ 44 px), whatever the chart width

function toNode(sh) {
  const el = h('svg:' + sh.tag, sh.attrs);
  if (sh.text !== undefined) el.textContent = sh.text;
  if (sh.children) sh.children.forEach(c => el.appendChild(toNode(c)));
  return el;
}

function miniIcon(kind) {
  return h('svg:svg', { viewBox: '0 0 20 20', width: 20, height: 20, 'aria-hidden': 'true', class: 'bc-icon' },
    symbolShapes(kind, kind === 'irradiation' ? 9.5 : 10, 10, 8).map(toNode));
}

/**
 * createBodyChart(value, onChange) -> HTMLElement
 * value: { marks: [{ x, y, view, kind, intensity? }] } | null
 */
export function createBodyChart(value, onChange) {
  let marks = normalizeMarks(value);
  let kind = 'douleur';
  let intensity = null;

  const emit = () => { if (typeof onChange === 'function') onChange({ marks: marks.map(m => ({ ...m })) }); };

  // --- toolbar ---
  const kindButtons = MARK_KINDS.map(k => h('button', {
    type: 'button', class: 'bc-kind', 'aria-pressed': String(k.id === kind), dataset: { kind: k.id },
    onclick: () => { kind = k.id; syncToolbar(); },
  }, miniIcon(k.id), h('span', {}, k.label)));

  const intensitySelect = h('select', {
    class: 'bc-intensity-select', 'aria-label': 'Intensité de la douleur',
    onchange: e => { intensity = e.target.value === '' ? null : Number(e.target.value); },
  }, h('option', { value: '' }, '—'), Array.from({ length: 11 }, (_, i) => h('option', { value: String(i) }, String(i))));
  const intensityRow = h('label', { class: 'bc-intensity' }, h('span', {}, 'Intensité (0–10)'), intensitySelect);

  const undoBtn = h('button', { type: 'button', class: 'bc-action', onclick: () => {
    if (!marks.length) return;
    marks = marks.slice(0, -1); refresh(); emit();
  } }, 'Annuler la dernière');
  const clearBtn = h('button', { type: 'button', class: 'bc-action bc-danger', onclick: () => {
    if (!marks.length) return;
    if (!confirm('Effacer toutes les marques du schéma ?')) return;
    marks = []; refresh(); emit();
  } }, 'Tout effacer');
  const countEl = h('span', { class: 'bc-count', 'aria-live': 'polite' });

  function syncToolbar() {
    kindButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === kind)));
    intensityRow.hidden = kind !== 'douleur';
  }

  // --- views ---
  const layers = {};
  const viewEls = VIEWS.map(v => {
    const marksLayer = h('svg:g', { class: 'bc-marks' });
    layers[v.id] = marksLayer;
    const svg = h('svg:svg', {
      class: 'bc-svg', viewBox: `0 0 ${VIEW_W} ${VIEW_H}`, role: 'img',
      'aria-label': `Schéma corporel, vue de ${v.label.toLowerCase()}`,
    },
    h('svg:rect', { x: 0, y: 0, width: VIEW_W, height: VIEW_H, fill: 'transparent' }),
    h('svg:g', { class: 'bc-body' }, silhouetteShapes(v.id, { stroke: 'currentColor', fill: 'var(--bc-body-fill)', detail: 'currentColor' }).map(toNode)),
    h('svg:text', { x: 8, y: 22, class: 'bc-side' }, v.left),
    h('svg:text', { x: VIEW_W - 8, y: 22, class: 'bc-side', 'text-anchor': 'end' }, v.right),
    marksLayer);
    attachTap(svg, v.id);
    return h('figure', { class: 'bc-view' }, h('figcaption', { class: 'bc-view-title' }, v.label), svg);
  });

  // Invisible hit circles keep a constant on-screen size (the drawn mark is unchanged).
  let hitR = HIT_RADIUS;
  function updateHitRadius() {
    const w = viewEls[0].lastChild.getBoundingClientRect().width;
    if (!(w > 0)) return;
    hitR = Math.round((HIT_PX / 2) * (VIEW_W / w) * 10) / 10;
    for (const v of VIEWS) layers[v.id].querySelectorAll('.bc-hit').forEach(c => c.setAttribute('r', hitR));
  }
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(updateHitRadius).observe(viewEls[0].lastChild);

  function attachTap(svg, viewId) {
    let start = null;
    svg.addEventListener('pointerdown', e => {
      if (e.button !== undefined && e.button > 0) return;
      start = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    svg.addEventListener('pointercancel', () => { start = null; });
    svg.addEventListener('pointerup', e => {
      if (!start || start.id !== e.pointerId) return;
      const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      start = null;
      if (moved > TAP_SLOP) return; // it was a scroll gesture
      e.preventDefault();
      const hit = e.target.closest && e.target.closest('[data-mark-index]');
      if (hit) {
        const idx = Number(hit.getAttribute('data-mark-index'));
        marks = marks.filter((_, i) => i !== idx);
      } else {
        const p = toViewCoords(svg, e.clientX, e.clientY);
        if (!p) return;
        const m = { x: round4(p.x / VIEW_W), y: round4(p.y / VIEW_H), view: viewId, kind };
        if (kind === 'douleur' && intensity !== null) m.intensity = intensity;
        marks = [...marks, m];
      }
      refresh(); emit();
    });
  }

  function refresh() {
    for (const v of VIEWS) layers[v.id].replaceChildren();
    marks.forEach((m, i) => {
      const g = h('svg:g', { class: 'bc-mark', 'data-mark-index': String(i), role: 'button',
        'aria-label': `${KIND_BY_ID[m.kind].label}${m.intensity !== undefined ? ' ' + m.intensity + '/10' : ''} — toucher pour supprimer` },
        h('svg:circle', { cx: m.x * VIEW_W, cy: m.y * VIEW_H, r: hitR, fill: 'transparent', class: 'bc-hit' }),
        markShapes(m, 8).map(toNode));
      layers[m.view].appendChild(g);
    });
    undoBtn.disabled = clearBtn.disabled = !marks.length;
    countEl.textContent = marks.length ? `${marks.length} marque${marks.length > 1 ? 's' : ''}` : 'Aucune marque';
  }

  const legend = h('ul', { class: 'bc-legend', 'aria-label': 'Légende' },
    MARK_KINDS.map(k => h('li', {}, miniIcon(k.id), h('span', {}, k.label))),
    h('li', { class: 'bc-legend-hint' }, 'Touchez le schéma pour ajouter, une marque pour la supprimer.'));

  const root = h('div', { class: 'bc' },
    h('div', { class: 'bc-toolbar', role: 'group', 'aria-label': 'Type de marque' }, kindButtons),
    intensityRow,
    h('div', { class: 'bc-views' }, viewEls),
    h('div', { class: 'bc-actions' }, countEl, undoBtn, clearBtn),
    legend);

  syncToolbar();
  refresh();
  return root;
}

function toViewCoords(svg, cx, cy) {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const pt = svg.createSVGPoint();
  pt.x = cx; pt.y = cy;
  const p = pt.matrixTransform(ctm.inverse());
  if (p.x < 0 || p.y < 0 || p.x > VIEW_W || p.y > VIEW_H) return null;
  return p;
}

const round4 = n => Math.round(n * 10000) / 10000;

/**
 * bodyChartToSVG(value, { width = 300 }) -> standalone SVG string (no DOM, no CSS):
 * front + back side by side, marks, compact legend. Uses only svg-to-pdfkit friendly elements.
 */
export function bodyChartToSVG(value, { width = 300 } = {}) {
  const marks = normalizeMarks(value);
  const PAD = 10, GAP = 24, TOP = 26, LEG_H = 34;
  const W = PAD * 2 + VIEW_W * 2 + GAP;
  const H = TOP + VIEW_H + 8 + LEG_H;
  const height = Math.round(width * H / W * 10) / 10;
  const font = 'Helvetica, Arial, sans-serif';
  const parts = [];

  VIEWS.forEach((v, i) => {
    const ox = PAD + i * (VIEW_W + GAP);
    const children = [
      ...silhouetteShapes(v.id, { stroke: '#4a4a4a', fill: '#ffffff', detail: '#a0a0a0', sw: 1.5 }),
      ...marks.filter(m => m.view === v.id).flatMap(m => markShapes(m, 7)),
    ];
    parts.push({ tag: 'g', attrs: { transform: `translate(${ox} ${TOP})` }, children });
    parts.push({ tag: 'text', attrs: { x: ox + VIEW_W / 2, y: 16, 'text-anchor': 'middle', 'font-family': font, 'font-size': 14, 'font-weight': 'bold', fill: '#222222' }, text: v.label });
    parts.push({ tag: 'text', attrs: { x: ox + 6, y: TOP + 16, 'font-family': font, 'font-size': 13, 'font-weight': 'bold', fill: '#666666' }, text: v.left });
    parts.push({ tag: 'text', attrs: { x: ox + VIEW_W - 6, y: TOP + 16, 'text-anchor': 'end', 'font-family': font, 'font-size': 13, 'font-weight': 'bold', fill: '#666666' }, text: v.right });
  });

  // legend: 4 items on one row
  const ly = TOP + VIEW_H + 8 + LEG_H / 2;
  const colW = (W - PAD * 2) / MARK_KINDS.length;
  parts.push({ tag: 'line', attrs: { x1: PAD, y1: ly - LEG_H / 2 + 2, x2: W - PAD, y2: ly - LEG_H / 2 + 2, stroke: '#dddddd', 'stroke-width': 1 } });
  MARK_KINDS.forEach((k, i) => {
    const x = PAD + colW * i + 14;
    parts.push(...symbolShapes(k.id, x, ly, 7));
    parts.push({ tag: 'text', attrs: { x: x + 13, y: ly + 5, 'font-family': font, 'font-size': 14, fill: '#333333' }, text: k.label });
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${W} ${H}">`
    + parts.map(shapeToString).join('') + '</svg>';
}
