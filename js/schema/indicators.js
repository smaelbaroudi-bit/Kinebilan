// Indicateurs numériques d'un bilan pour le tableau d'évolution (docs/ARCHITECTURE.md).
//
// Règles :
// - eva → '/10', lower
// - number / measure : uniquement les champs qui déclarent `better` (sinon donnée descriptive, ex. taille).
//   unit = unité du champ (peut être 'cm', 'm/s', 'bpm'…). Libellé : field.label, ou valeur du champ texte
//   `indicatorLabelFrom` de la même section (+ G/D) si renseigné.
// - rom : '°', higher (sauf movement.better), un indicateur par mouvement et par côté.
// - mmt : '/5', higher ; '4+' → 4.5, '4-' → 3.75.
// - questionnaire : uniquement si compute().complete ; unit = celle du score, better = scale.better.

import { getSectionsForBilan, SCALES } from './index.js';
import { isFieldVisible } from './helpers.js';

const SIDE = { g: 'G', d: 'D', v: '' };
const isNum = v => typeof v === 'number' && Number.isFinite(v);

export function mmtToNumber(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).trim().replace(',', '.');
  const m = s.match(/^([0-5])\s*([+-])?$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (m[2] === '+') return Math.min(5, n + 0.5);
  if (m[2] === '-') return n - 0.25;
  return n;
}

function sidedEntries(val) {
  if (!val || typeof val !== 'object') return [];
  return ['g', 'd', 'v'].filter(k => val[k] !== undefined && val[k] !== null && val[k] !== '').map(k => [k, val[k]]);
}

function sideLabel(label, side) {
  return SIDE[side] ? `${label} ${SIDE[side]}` : label;
}

export function extractIndicators(bilan, ctx) {
  const out = [];
  const data = bilan?.data || {};
  const fullCtx = { ...(ctx || {}), bilan: ctx?.bilan || bilan };

  for (const section of getSectionsForBilan(bilan)) {
    const values = data[section.id] || {};
    const group = section.title;

    for (const field of section.fields) {
      const v = values[field.id];
      if (v === undefined || v === null || v === '') continue;
      if (!isFieldVisible(field, values)) continue; // hidden by showIf: stale value, not an indicator
      const base = `${section.id}.${field.id}`;

      switch (field.type) {
        case 'eva':
          if (isNum(v)) out.push({ key: base, group, label: field.label, value: v, unit: '/10', better: 'lower' });
          break;

        case 'number':
        case 'measure': {
          if (!isNum(v) || !field.better) break;
          let label = field.label;
          const custom = field.indicatorLabelFrom && values[field.indicatorLabelFrom];
          if (custom && String(custom).trim()) {
            const side = field.id.endsWith('_g') ? ' G' : field.id.endsWith('_d') ? ' D' : '';
            label = `${String(custom).trim()}${side}`;
          }
          out.push({ key: base, group, label, value: v, unit: field.unit || '', better: field.better });
          break;
        }

        case 'rom':
          for (const mv of field.movements || []) {
            for (const [side, n] of sidedEntries(v[mv.id])) {
              if (!isNum(n)) continue;
              const suffix = field.shortLabel ? ` (${field.shortLabel})` : '';
              out.push({
                key: `${base}.${mv.id}.${side}`, group, label: sideLabel(mv.label, side) + suffix,
                value: n, unit: '°', better: mv.better || 'higher',
              });
            }
          }
          break;

        case 'mmt':
          for (const mu of field.muscles || []) {
            for (const [side, raw] of sidedEntries(v[mu.id])) {
              const n = mmtToNumber(raw);
              if (n === null) continue;
              out.push({ key: `${base}.${mu.id}.${side}`, group, label: sideLabel(mu.label, side), value: n, unit: '/5', better: 'higher' });
            }
          }
          break;

        case 'questionnaire': {
          const scale = SCALES[field.scale];
          if (!scale) break;
          const res = scale.compute(v.answers || {}, fullCtx);
          if (!res || !res.complete || !isNum(res.score)) break;
          out.push({
            key: base, group, label: scale.shortTitle, value: res.score,
            unit: res.unit || 'pts', better: scale.better || 'higher',
          });
          break;
        }

        default:
          break;
      }
    }
  }
  return out;
}
