// Touch signature pad: smoothed strokes, HiDPI canvas, exports a cropped transparent PNG dataURL.
import { h } from '../utils.js';

const INK = '#14213d';
const LINE = 2.4; // CSS px

/**
 * createSignaturePad(value /* dataURL|'' *\/, onChange) -> HTMLElement
 * onChange(dataURL) on « Valider », onChange('') on « Effacer ».
 */
export function createSignaturePad(value, onChange) {
  const canvas = h('canvas', { class: 'sig-canvas', 'aria-label': 'Zone de signature' });
  const placeholder = h('span', { class: 'sig-placeholder', 'aria-hidden': 'true' }, 'Signez ici');
  const status = h('p', { class: 'sig-status', 'aria-live': 'polite' });
  const ctx = canvas.getContext('2d');

  let strokes = [];        // [[{x,y}]] in CSS px
  let current = null;
  let bgImage = null;      // existing signature
  let dirty = false;       // drawn since last validation
  let dpr = 1, cssW = 0, cssH = 0;

  const validateBtn = h('button', { type: 'button', class: 'sig-btn sig-primary', onclick: validate }, 'Valider');
  const clearBtn = h('button', { type: 'button', class: 'sig-btn', onclick: clear }, 'Effacer');

  function hasContent() { return !!bgImage || strokes.length > 0; }

  function updateUi() {
    placeholder.hidden = hasContent();
    validateBtn.disabled = !dirty || !strokes.length;
    clearBtn.disabled = !hasContent();
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    dpr = window.devicePixelRatio || 1;
    cssW = r.width; cssH = r.height;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    redraw();
  }

  function redraw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (bgImage && bgImage.complete && bgImage.naturalWidth) {
      const s = Math.min((cssW - 16) / bgImage.naturalWidth, (cssH - 16) / bgImage.naturalHeight, 1);
      const w = bgImage.naturalWidth * s, ht = bgImage.naturalHeight * s;
      ctx.drawImage(bgImage, (cssW - w) / 2, (cssH - ht) / 2, w, ht);
    }
    for (const s of strokes) drawStroke(s);
  }

  function drawStroke(pts) {
    ctx.strokeStyle = INK; ctx.fillStyle = INK;
    ctx.lineWidth = LINE; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (pts.length === 1) {
      ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, LINE / 2, 0, Math.PI * 2); ctx.fill();
      return;
    }
    // quadratic smoothing through midpoints
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }

  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  canvas.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    current = { id: e.pointerId, pts: [pos(e)] };
    strokes.push(current.pts);
    dirty = true; status.textContent = '';
    redraw(); updateUi();
  });
  canvas.addEventListener('pointermove', e => {
    if (!current || current.id !== e.pointerId) return;
    e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of (evs.length ? evs : [e])) {
      const p = pos(ev), q = current.pts[current.pts.length - 1];
      if (Math.hypot(p.x - q.x, p.y - q.y) >= 1.2) current.pts.push(p);
    }
    redraw();
  });
  // QA-007: each finished stroke is saved automatically (a pad left without « Valider » no longer loses it)
  const end = e => { if (current && current.id === e.pointerId) { current = null; redraw(); validate(true); } };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  function clear() {
    strokes = []; bgImage = null; current = null; dirty = false;
    redraw(); updateUi();
    status.textContent = 'Signature effacée.';
    if (typeof onChange === 'function') onChange('');
  }

  function validate(auto) {
    const url = croppedPng();
    dirty = false; updateUi();
    status.textContent = url ? (auto === true ? 'Signature enregistrée automatiquement.' : 'Signature enregistrée.') : '';
    if (typeof onChange === 'function') onChange(url);
  }

  // Crop canvas to the bounding box of non-transparent pixels (+ margin), transparent background.
  function croppedPng() {
    const { width: w, height: ht } = canvas;
    if (!w || !ht) return '';
    const data = ctx.getImageData(0, 0, w, ht).data;
    let x0 = w, y0 = ht, x1 = -1, y1 = -1;
    for (let y = 0; y < ht; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 8) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return '';
    const m = Math.round(4 * dpr);
    x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m);
    x1 = Math.min(w - 1, x1 + m); y1 = Math.min(ht - 1, y1 + m);
    const out = document.createElement('canvas');
    out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
    out.getContext('2d').drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }

  if (value) {
    bgImage = new Image();
    bgImage.onload = () => redraw();
    bgImage.src = value;
  }

  const root = h('div', { class: 'sig' },
    h('div', { class: 'sig-area' }, canvas, placeholder, h('span', { class: 'sig-line', 'aria-hidden': 'true' })),
    h('div', { class: 'sig-actions' }, clearBtn, validateBtn),
    status);

  if ('ResizeObserver' in window) new ResizeObserver(() => resize()).observe(canvas);
  else window.addEventListener('resize', resize);
  requestAnimationFrame(resize);
  updateUi();
  return root;
}
