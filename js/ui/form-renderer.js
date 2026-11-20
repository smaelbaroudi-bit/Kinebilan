// Form renderer — turns schema fields (docs/ARCHITECTURE.md) into touch-friendly DOM.
import { h, uid } from '../utils.js';
import { SCALES } from '../schema/index.js';
import { createBodyChart } from './bodychart.js';

const MMT_GRADES = ['0', '1', '2', '3', '4-', '4', '4+', '5'];
const TEST_RESULTS = [
  { value: 'pos', label: '+', title: 'Positif' },
  { value: 'neg', label: '−', title: 'Négatif' },
  { value: 'nt', label: 'NT', title: 'Non testé' },
];

// ---------- value helpers (exported for the editor / counters) ----------

export function parseDecimal(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().replace(/\s/g, '').replace(',', '.');
  if (s === '' || s === '-' || s === '.') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

export function formatDecimal(n) {
  if (n === null || n === undefined || n === '' || !Number.isFinite(Number(n))) return '';
  return String(n).replace('.', ',');
}

function hasSubValue(obj) {
  if (!obj || typeof obj !== 'object') return false;
  return Object.values(obj).some(entry => entry && typeof entry === 'object'
    && Object.values(entry).some(v => v !== null && v !== undefined && v !== ''));
}

/** True when a field holds meaningful data. */
export function isFilled(field, value) {
  if (value === null || value === undefined) return false;
  switch (field.type) {
    case 'info': return false;
    case 'text': case 'textarea': case 'date': case 'select': case 'radio':
      return String(value).trim() !== '';
    case 'number': case 'measure': case 'eva':
      return typeof value === 'number' && Number.isFinite(value);
    case 'bool': return value === true || value === false;
    case 'checkboxes': return Array.isArray(value) && value.length > 0;
    case 'rom': case 'mmt': case 'tests': return hasSubValue(value);
    case 'questionnaire': return !!value.answers && Object.values(value.answers).some(v => v !== null && v !== undefined);
    case 'bodychart': return Array.isArray(value.marks) && value.marks.length > 0;
    default:
      if (Array.isArray(value)) return value.length > 0;
      if (typeof value === 'object') return Object.keys(value).length > 0;
      return String(value).trim() !== '';
  }
}

function notEmpty(v) {
  if (v === null || v === undefined || v === '') return false;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') return Object.keys(v).length > 0;
  return true;
}

/** Evaluates field.showIf against the values of the same section. */
export function isVisible(field, sectionValues = {}) {
  const cond = field.showIf;
  if (!cond) return true;
  const v = sectionValues[cond.field];
  if ('equals' in cond) {
    if (Array.isArray(cond.equals)) return cond.equals.includes(v);
    if (Array.isArray(v)) return v.includes(cond.equals);
    return v === cond.equals;
  }
  if (cond.notEmpty) {
    if (Array.isArray(v)) return v.some(x => x !== 'aucun'); // « Aucun » seul = rien à préciser
    return notEmpty(v);
  }
  return true;
}

/** { filled, total } over visible, value-bearing fields. */
export function countFilled(section, sectionValues = {}) {
  let filled = 0, total = 0;
  for (const f of section.fields || []) {
    if (f.type === 'info' || !isVisible(f, sectionValues)) continue;
    total++;
    if (isFilled(f, sectionValues[f.id])) filled++;
  }
  return { filled, total };
}

// ---------- small building blocks ----------

function helpToggle(text) {
  if (!text) return { button: null, panel: null };
  const id = 'f-help-' + uid();
  const panel = h('div', { class: 'f-help', id, hidden: true }, text);
  const button = h('button', {
    type: 'button', class: 'f-help-btn', 'aria-label': 'Aide', 'aria-expanded': 'false', 'aria-controls': id,
    onclick: (e) => {
      e.preventDefault(); e.stopPropagation();
      panel.hidden = !panel.hidden;
      button.setAttribute('aria-expanded', String(!panel.hidden));
    },
  }, 'ⓘ');
  return { button, panel };
}

function fieldShell(field, control, { labelFor, extra } = {}) {
  const { button, panel } = helpToggle(field.help);
  const labelText = [field.label, field.required ? h('span', { class: 'f-req', 'aria-hidden': 'true' }, ' *') : null];
  const label = field.label
    ? h(labelFor ? 'label' : 'div', { class: 'f-label', for: labelFor || null }, labelText)
    : null;
  return h('div', { class: `f-field f-type-${field.type}`, dataset: { fieldId: field.id } },
    (label || button) ? h('div', { class: 'f-label-row' }, label, button) : null,
    panel, control, extra || null);
}

/** Tap-to-select chip group. multi=false: re-tap deselects. */
function chipGroup(options, isOn, onToggle, { multi = false, label = '', className = '' } = {}) {
  const buttons = [];
  const group = h('div', { class: `f-chips ${className}`, role: multi ? 'group' : 'radiogroup', 'aria-label': label || null });
  const refresh = () => buttons.forEach(({ btn, opt }) => {
    const on = isOn(opt.value);
    btn.classList.toggle('is-on', on);
    btn.setAttribute(multi ? 'aria-pressed' : 'aria-checked', String(on));
  });
  for (const opt of options) {
    const btn = h('button', {
      type: 'button', class: 'chip f-chip', role: multi ? null : 'radio', title: opt.title || null,
      onclick: () => { onToggle(opt.value); refresh(); },
    }, opt.label);
    buttons.push({ btn, opt });
    group.appendChild(btn);
  }
  refresh();
  group.refresh = refresh;
  return group;
}

function autoGrow(ta) {
  const grow = () => { ta.style.height = 'auto'; if (ta.scrollHeight) ta.style.height = ta.scrollHeight + 2 + 'px'; };
  ta.addEventListener('input', grow);
  ta.addEventListener('focus', grow);
  requestAnimationFrame(grow);
  // Grow once the element becomes visible (accordions render collapsed).
  if (typeof ResizeObserver !== 'undefined') {
    let lastW = 0;
    new ResizeObserver(entries => {
      const w = entries[0].contentRect.width;
      if (w && w !== lastW) { lastW = w; grow(); }
    }).observe(ta);
  }
}

function decimalInput(value, onValue, { id, min, max, placeholder, compact = false, ariaLabel } = {}) {
  const input = h('input', {
    type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'next',
    class: compact ? 'f-input f-input-num f-input-compact' : 'f-input f-input-num',
    id: id || null, placeholder: placeholder || null, 'aria-label': ariaLabel || null,
    value: formatDecimal(value),
  });
  input.addEventListener('input', () => {
    const n = parseDecimal(input.value);
    const invalid = Number.isNaN(n)
      || (n !== null && ((min !== undefined && n < min) || (max !== undefined && n > max)));
    input.classList.toggle('is-invalid', invalid);
    input.setAttribute('aria-invalid', String(invalid));
    if (Number.isNaN(n)) return; // keep typing, don't emit garbage
    onValue(n);
  });
  return input;
}

function safeInterpret(fn, value, ctx) {
  if (typeof fn !== 'function' || value === null || value === undefined) return '';
  try { return fn(value, ctx) || ''; } catch (e) { console.warn('interpret()', e); return ''; }
}

function sidesOf(field) {
  return field.bilateral ? [{ key: 'g', label: 'G' }, { key: 'd', label: 'D' }] : [{ key: 'v', label: 'Valeur' }];
}

/** Immutable update of nested {rowId: {side: val}} objects. */
function setNested(obj, rowId, side, val) {
  const row = { ...((obj || {})[rowId] || {}) };
  if (val === null || val === undefined || val === '') delete row[side]; else row[side] = val;
  const next = { ...(obj || {}) };
  if (Object.keys(row).length) next[rowId] = row; else delete next[rowId];
  return next;
}

// ---------- field types ----------

const renderers = {
  text(field, value, onChange) {
    const id = 'f-' + uid();
    const input = h('input', {
      type: 'text', id, class: 'f-input', value: value ?? '', placeholder: field.placeholder || null,
      autocomplete: 'off', oninput: (e) => onChange(e.target.value),
    });
    return fieldShell(field, input, { labelFor: id });
  },

  textarea(field, value, onChange) {
    const id = 'f-' + uid();
    const ta = h('textarea', {
      id, class: 'f-input f-textarea', rows: field.rows || 3, placeholder: field.placeholder || null,
      oninput: (e) => onChange(e.target.value),
    });
    ta.value = value ?? '';
    autoGrow(ta);
    return fieldShell(field, ta, { labelFor: id });
  },

  number(field, value, onChange, ctx) {
    const id = 'f-' + uid();
    const interp = h('div', { class: 'f-interpret', 'aria-live': 'polite' });
    const showInterp = (v) => {
      const t = safeInterpret(field.interpret, v, ctx);
      interp.textContent = t;
      interp.hidden = !t;
    };
    const input = decimalInput(value, (n) => { showInterp(n); onChange(n); },
      { id, min: field.min, max: field.max, placeholder: field.placeholder });
    showInterp(value);
    const control = h('div', { class: 'f-num-wrap' }, input,
      field.unit ? h('span', { class: 'f-unit' }, field.unit) : null);
    return fieldShell(field, control, { labelFor: id, extra: interp });
  },

  date(field, value, onChange) {
    const id = 'f-' + uid();
    const input = h('input', { type: 'date', id, class: 'f-input f-date', value: value || '',
      onchange: (e) => onChange(e.target.value), oninput: (e) => onChange(e.target.value) });
    return fieldShell(field, input, { labelFor: id });
  },

  select(field, value, onChange) {
    const id = 'f-' + uid();
    const sel = h('select', { id, class: 'f-input f-select', onchange: (e) => onChange(e.target.value) },
      h('option', { value: '' }, '— Choisir —'),
      (field.options || []).map(o => h('option', { value: String(o.value) }, o.label)));
    sel.value = value ?? '';
    return fieldShell(field, sel, { labelFor: id });
  },

  radio(field, value, onChange) {
    let current = value ?? '';
    const group = chipGroup(field.options || [], v => v === current,
      v => { current = current === v ? '' : v; onChange(current); }, { label: field.label });
    return fieldShell(field, group);
  },

  checkboxes(field, value, onChange) {
    let current = Array.isArray(value) ? value : [];
    const group = chipGroup(field.options || [], v => current.includes(v), v => {
      const exclusive = new Set((field.options || []).filter(o => o.exclusive).map(o => o.value));
      if (current.includes(v)) current = current.filter(x => x !== v);
      else if (exclusive.has(v)) current = [v];                       // « Aucun » efface les autres choix
      else current = [...current.filter(x => !exclusive.has(x)), v];  // un choix efface « Aucun »
      onChange(current);
    }, { multi: true, label: field.label });
    return fieldShell(field, group);
  },

  bool(field, value, onChange) {
    let current = value === true || value === false ? value : null;
    const group = chipGroup([{ value: true, label: 'Oui' }, { value: false, label: 'Non' }], v => v === current,
      v => { current = current === v ? null : v; onChange(current); },
      { label: field.label, className: 'f-segmented' });
    return fieldShell(field, group);
  },

  eva(field, value, onChange) {
    const min = field.min ?? 0, max = field.max ?? 10;
    let current = typeof value === 'number' ? value : null;
    const display = h('span', { class: 'f-eva-value', 'aria-live': 'polite' });
    const clear = h('button', { type: 'button', class: 'btn btn-ghost f-eva-clear', onclick: () => set(null) }, 'Effacer');
    const buttons = [];
    const row = h('div', { class: 'f-eva-row', role: 'radiogroup', 'aria-label': field.label || 'EVA' });
    for (let i = min; i <= max; i++) {
      const hue = Math.round(120 - (120 * (i - min)) / Math.max(1, max - min));
      const b = h('button', {
        type: 'button', class: 'f-eva-btn', role: 'radio', 'aria-label': `${i} sur ${max}`,
        style: `--eva-color: hsl(${hue} 70% 45%)`,
        onclick: () => set(current === i ? null : i),
      }, String(i));
      buttons.push(b); row.appendChild(b);
    }
    function refresh() {
      buttons.forEach((b, idx) => {
        const on = current === idx + min;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-checked', String(on));
      });
      display.textContent = current === null ? '— /' + max : `${current}/${max}`;
      clear.hidden = current === null;
    }
    function set(v) { current = v; refresh(); onChange(v); }
    refresh();
    const control = h('div', { class: 'f-eva' }, row,
      h('div', { class: 'f-eva-foot' }, h('span', { class: 'f-eva-legend' }, 'Pas de douleur'), display, clear,
        h('span', { class: 'f-eva-legend' }, 'Douleur maximale')));
    return fieldShell(field, control);
  },

  rom(field, value, onChange) {
    let current = value && typeof value === 'object' ? value : {};
    const sides = sidesOf(field);
    const head = h('tr', {}, h('th', { scope: 'col' }, 'Mouvement'),
      sides.map(s => h('th', { scope: 'col' }, field.bilateral ? s.label : '°')), h('th', { scope: 'col' }, 'Norme'));
    const rows = (field.movements || []).map(m => {
      const cells = sides.map(s => {
        const td = h('td', { class: 'f-rom-cell' });
        const flag = () => {
          const v = current[m.id]?.[s.key];
          const low = typeof v === 'number' && typeof m.norm === 'number' && m.norm > 0 && Math.abs(v) < 0.75 * m.norm;
          td.classList.toggle('is-low', low);
          input.title = low ? 'Inférieur à 75 % de la norme' : '';
        };
        const input = decimalInput(current[m.id]?.[s.key], (n) => {
          current = setNested(current, m.id, s.key, n);
          flag(); onChange(current);
        }, { compact: true, ariaLabel: `${m.label} ${s.label}` });
        td.appendChild(input);
        flag();
        return td;
      });
      return h('tr', {}, h('th', { scope: 'row', class: 'f-rom-label' }, m.label), cells,
        h('td', { class: 'f-rom-norm' }, m.norm !== undefined && m.norm !== null ? `${m.norm}°` : '—'));
    });
    const table = h('div', { class: 'f-table-wrap' },
      h('table', { class: 'f-table f-rom' }, h('thead', {}, head), h('tbody', {}, rows)));
    return fieldShell(field, table, { extra: h('div', { class: 'f-legend' }, h('span', { class: 'f-low-dot' }), ' < 75 % de la norme') });
  },

  mmt(field, value, onChange) {
    let current = value && typeof value === 'object' ? value : {};
    const sides = sidesOf(field);
    const head = h('tr', {}, h('th', { scope: 'col' }, 'Muscle'),
      sides.map(s => h('th', { scope: 'col' }, field.bilateral ? s.label : 'Cotation')));
    const rows = (field.muscles || []).map(m => h('tr', {},
      h('th', { scope: 'row', class: 'f-rom-label' }, m.label),
      sides.map(s => {
        const sel = h('select', {
          class: 'f-input f-input-compact f-mmt-select', 'aria-label': `${m.label} ${s.label}`,
          onchange: (e) => {
            current = setNested(current, m.id, s.key, e.target.value);
            sel.classList.toggle('is-weak', isWeak(e.target.value));
            onChange(current);
          },
        }, h('option', { value: '' }, '–'), MMT_GRADES.map(g => h('option', { value: g }, g)));
        sel.value = current[m.id]?.[s.key] ?? '';
        sel.classList.toggle('is-weak', isWeak(sel.value));
        return h('td', { class: 'f-rom-cell' }, sel);
      })));
    const table = h('div', { class: 'f-table-wrap' },
      h('table', { class: 'f-table f-mmt' }, h('thead', {}, head), h('tbody', {}, rows)));
    return fieldShell(field, table);
  },

  tests(field, value, onChange) {
    let current = value && typeof value === 'object' ? value : {};
    const sides = sidesOf(field);
    const list = h('div', { class: 'f-tests' }, (field.tests || []).map(t => {
      const { button, panel } = helpToggle(t.help);
      return h('div', { class: 'f-test' },
        h('div', { class: 'f-test-head' }, h('span', { class: 'f-test-label' }, t.label), button),
        panel,
        h('div', { class: 'f-test-sides' }, sides.map(s => h('div', { class: 'f-test-side' },
          field.bilateral ? h('span', { class: 'f-side-label' }, s.label) : null,
          chipGroup(TEST_RESULTS, v => current[t.id]?.[s.key] === v, v => {
            const prev = current[t.id]?.[s.key];
            current = setNested(current, t.id, s.key, prev === v ? null : v);
            onChange(current);
          }, { label: `${t.label} ${s.label}`, className: 'f-segmented f-test-chips' })))));
    }));
    return fieldShell(field, list);
  },

  measure(field, value, onChange, ctx) {
    return renderers.number(field, value, onChange, ctx);
  },

  questionnaire(field, value, onChange, ctx) {
    const scale = SCALES?.[field.scale];
    if (!scale) {
      return fieldShell(field, h('div', { class: 'f-warning' }, `Échelle inconnue : ${field.scale}`));
    }
    let answers = { ...(value?.answers || {}) };
    const bodyId = 'f-q-' + uid();
    const scoreEl = h('span', { class: 'f-q-score' });
    const interpEl = h('div', { class: 'f-q-interp' });
    const warnEl = h('div', { class: 'f-q-warn' });
    const items = scale.items || [];

    function refreshScore() {
      let r = null;
      try { r = scale.compute(answers, ctx); } catch (e) { console.warn('compute()', e); }
      const answered = items.filter(it => answers[it.id] !== undefined && answers[it.id] !== null).length;
      if (!r || r.score === null || r.score === undefined) {
        scoreEl.textContent = answered ? '…' : '—';
      } else {
        const unit = r.unit === '%' ? ' %' : '';
        scoreEl.textContent = r.max !== null && r.max !== undefined && r.unit !== '%'
          ? `${formatDecimal(round(r.score))}/${r.max}` : `${formatDecimal(round(r.score))}${unit || (r.unit === 'pts' ? ' pts' : '')}`;
      }
      interpEl.textContent = r?.interpretation || '';
      interpEl.hidden = !r?.interpretation;
      const incomplete = answered > 0 && r && r.complete === false;
      warnEl.textContent = incomplete ? `Incomplet : ${answered}/${items.length} items renseignés` : '';
      warnEl.hidden = !incomplete;
      box.classList.toggle('is-complete', !!r?.complete);
    }

    const body = h('div', { class: 'f-q-body', id: bodyId, hidden: true },
      scale.description ? h('p', { class: 'f-q-desc' }, scale.description) : null,
      items.map((it, idx) => {
        const name = 'q-' + uid();
        return h('fieldset', { class: 'f-q-item' },
          h('legend', { class: 'f-q-item-label' }, h('span', { class: 'f-q-num' }, `${idx + 1}.`), ' ',
            String(it.label ?? '').replace(/^\s*\d+\s*[.)\-–]\s*/, '')), // labels may already be numbered (QA-016)
          h('div', { class: 'f-q-options' }, (it.options || []).map(o => {
            const input = h('input', { type: 'radio', name, value: String(o.value),
              checked: answers[it.id] === o.value });
            // Re-tapping the checked option clears it
            input.addEventListener('click', () => {
              if (answers[it.id] === o.value) { input.checked = false; const { [it.id]: _, ...rest } = answers; answers = rest; }
              else answers = { ...answers, [it.id]: o.value };
              refreshScore();
              onChange({ ...(value || {}), answers });
            });
            return h('label', { class: 'f-q-option' }, input, h('span', {}, o.label));
          })));
      }),
      scale.reference ? h('p', { class: 'f-q-ref' }, scale.reference) : null);

    const toggle = h('button', {
      type: 'button', class: 'f-q-toggle', 'aria-expanded': 'false', 'aria-controls': bodyId,
      onclick: () => {
        body.hidden = !body.hidden;
        toggle.setAttribute('aria-expanded', String(!body.hidden));
        box.classList.toggle('is-open', !body.hidden);
      },
    },
    h('span', { class: 'f-q-title' }, scale.shortTitle ? h('strong', {}, scale.shortTitle) : null,
      h('span', { class: 'f-q-fulltitle' }, scale.title)),
    h('span', { class: 'f-q-summary' }, scoreEl, h('span', { class: 'f-chevron', 'aria-hidden': 'true' }, '▾')));

    const box = h('div', { class: 'f-q' }, toggle, interpEl, warnEl, body);
    refreshScore();
    return fieldShell(field, box);
  },

  bodychart(field, value, onChange) {
    const val = value && Array.isArray(value.marks) ? value : { marks: [] };
    let el;
    try {
      el = createBodyChart(val, (v) => onChange(v && typeof v === 'object' ? { ...v } : v));
    } catch (e) {
      console.error('createBodyChart', e);
      el = h('div', { class: 'f-warning' }, 'Schéma corporel indisponible.');
    }
    return fieldShell(field, h('div', { class: 'f-bodychart' }, el));
  },

  info(field) {
    return h('div', { class: 'f-info', dataset: { fieldId: field.id } },
      field.label ? h('div', { class: 'f-info-title' }, field.label) : null,
      field.text ? h('p', {}, field.text) : null);
  },
};

function isWeak(g) { return g !== '' && g !== undefined && g !== null && !['4', '4+', '5'].includes(g); }
function round(n) { return Math.round(n * 10) / 10; }

// ---------- public API ----------

export function renderField(field, value, onChange, ctx) {
  const r = renderers[field.type];
  if (!r) {
    console.warn('Type de champ inconnu :', field.type);
    return fieldShell(field, h('div', { class: 'f-warning' }, `Type de champ non géré : ${field.type}`));
  }
  return r(field, value, onChange, ctx);
}

export function renderSection(section, sectionValues, onChange, ctx) {
  let values = { ...(sectionValues || {}) };
  const entries = [];
  const root = h('div', { class: 'f-section', dataset: { sectionId: section.id } },
    section.description ? h('p', { class: 'f-section-desc' }, section.description) : null);

  const applyVisibility = () => {
    for (const { field, el } of entries) el.hidden = !isVisible(field, values);
  };

  for (const field of section.fields || []) {
    const el = renderField(field, values[field.id], (v) => {
      values = { ...values, [field.id]: v };
      if (entries.some(e => e.field.showIf?.field === field.id)) applyVisibility();
      onChange(field.id, v);
    }, ctx);
    entries.push({ field, el });
    root.appendChild(el);
  }
  applyVisibility();
  return root;
}
