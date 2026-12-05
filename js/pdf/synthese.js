// Page 1 « Fiche de synthèse du bilan-diagnostic kinésithérapique » (NGAP / HAS), autonome, une page A4.
// Pure (no DOM): testable under Node. Content adapts to the bilan type (initial vs intermédiaire / final).
import { formatDateFR, ageFromBirthdate, BILAN_TYPES } from '../utils.js';
import { okImage } from './images.js';
import { COLORS, fmtNum, toNumber, isFilled, isVisible, optionLabel, formatSimpleValue } from './format.js';
import { describeOrientation } from '../schema/adaptive.js';
import {
  patientName, ctxFor, fmtIndicator, fmtDiff, arrow, flattenText, shortDate, SHORT_TYPES, collectIndicators,
} from './build.js';

const SEXES = { F: 'Femme', M: 'Homme' };
// Per truncation level: max characters of a free text, max rows of the evolution table, max amplitudes.
const LEVELS = [
  { chars: 330, evoRows: 10, roms: 5, optional: true, font: 8.6 },
  { chars: 230, evoRows: 8, roms: 4, optional: true, font: 8.5 },
  { chars: 160, evoRows: 7, roms: 3, optional: false, font: 8.4 },
  { chars: 110, evoRows: 6, roms: 3, optional: false, font: 8.2 },
  { chars: 75, evoRows: 5, roms: 2, optional: false, font: 8 },
];
export const SYNTHESIS_LEVELS = LEVELS.length;

const SUITE = ' […]';

export function fieldLabel(field) {
  return (field && (field.pdfLabel || field.label || field.id)) || '';
}

function clip(text, max) {
  const s = String(text || '').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, ' · ').trim();
  if (s.length <= max) return { text: s, cut: false };
  const cut = s.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return { text: (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.·—-]+$/, ''), cut: true };
}

/** Short interpretation: drops parenthesised reference ranges and secondary clauses. */
function shortInterp(s) {
  return String(s || '').split(/\s[(—]|;/)[0].trim();
}

/**
 * Builds the synthesis page.
 * @returns {{ content: any[], shown: Set<string> }} shown = 'sectionId.fieldId' fully printed on page 1
 */
export function buildSynthesis({ bilan, patient, previousBilans = [], settings = {}, level = 0, width }, deps = {}, sections = []) {
  const L = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, level | 0))];
  const data = bilan.data || {};
  const ctx = ctxFor(bilan, patient);
  const shown = new Set();
  let anyCut = false;
  const suivi = bilan.type === 'intermediaire' || bilan.type === 'final';
  const secById = new Map(sections.filter(Boolean).map(s => [s.id, s]));

  // ---- field access helpers ----
  const fieldOf = (sid, fid) => (secById.get(sid)?.fields || []).find(f => f && f.id === fid);
  const has = (sid, fid) => {
    const f = fieldOf(sid, fid);
    const vals = data[sid] || {};
    if (!f) return false;
    try { return isVisible(f, vals) && isFilled(f, vals[fid]); } catch { return false; }
  };
  const raw = (sid, fid) => (data[sid] || {})[fid];
  const textOf = (sid, fid) => {
    if (!has(sid, fid)) return '';
    try { return flattenText(formatSimpleValue(fieldOf(sid, fid), raw(sid, fid), ctx, deps.SCALES)); } catch { return ''; }
  };
  /** Value node for a free text, clipped; marks the field as shown when printed in full. */
  const clipped = (sid, fid, max = L.chars) => {
    const t = textOf(sid, fid);
    if (!t) return null;
    const c = clip(t, max);
    if (!c.cut) shown.add(`${sid}.${fid}`);
    else anyCut = true;
    return c.cut ? { text: [c.text, { text: SUITE, color: COLORS.muted }] } : { text: c.text };
  };
  const plain = (sid, fid) => {
    const t = textOf(sid, fid);
    if (t) shown.add(`${sid}.${fid}`);
    return t;
  };
  const labelOf = (sid, fid) => fieldLabel(fieldOf(sid, fid));

  // ---- header ----
  const typeTitle = bilan.type === 'final' ? 'Bilan final — compte rendu de fin de traitement' : (BILAN_TYPES[bilan.type] || 'Bilan');
  const cab = [];
  if (settings.nomCabinet) cab.push({ text: settings.nomCabinet, bold: true, fontSize: 9, color: COLORS.text });
  const prat = [settings.praticien, settings.titre].filter(Boolean).join(', ');
  if (prat) cab.push({ text: prat, fontSize: 8 });
  const addr = [settings.adresse, [settings.codePostal, settings.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  if (addr) cab.push({ text: addr, fontSize: 7.5, color: COLORS.muted });
  const contact = [settings.telephone && `Tél. ${settings.telephone}`, settings.email].filter(Boolean).join('  ·  ');
  if (contact) cab.push({ text: contact, fontSize: 7.5, color: COLORS.muted });
  const ids = [settings.rpps && `RPPS ${settings.rpps}`, settings.adeli && `ADELI ${settings.adeli}`].filter(Boolean).join('  ·  ');
  if (ids) cab.push({ text: ids, fontSize: 7.5, color: COLORS.muted });
  const cabBlock = { stack: cab.length ? cab : [{ text: ' ' }], alignment: 'right', lineHeight: 1.12 };
  const right = okImage(settings.logo)
    ? { columns: [cabBlock, { image: settings.logo, fit: [42, 42], width: 42 }], columnGap: 8, width: 'auto' }
    : { ...cabBlock, width: 'auto' };

  const content = [
    {
      columns: [
        {
          width: '*',
          stack: [
            { text: 'FICHE DE SYNTHÈSE', fontSize: 7.5, bold: true, color: COLORS.accent, characterSpacing: 1.2 },
            { text: 'Bilan-diagnostic kinésithérapique', fontSize: 15, bold: true, color: COLORS.text, margin: [0, 1, 0, 1] },
            { text: [{ text: typeTitle, bold: true, color: COLORS.accent }, bilan.date ? `  ·  ${formatDateFR(bilan.date)}` : ''], fontSize: 9.5 },
            bilan.status === 'brouillon' ? { text: 'Document provisoire', fontSize: 7.5, italics: true, color: COLORS.faint } : '',
          ],
        },
        right,
      ],
      columnGap: 12,
    },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: width, y2: 0, lineWidth: 1.2, lineColor: COLORS.accent }], margin: [0, 5, 0, 6] },
  ];

  // ---- identity strip: patient | prescription / accès direct | motif ----
  const p = patient || {};
  const age = ageFromBirthdate(p.dateNaissance, bilan.date);
  const small = (t, extra = {}) => ({ text: t, fontSize: 8, ...extra });
  const capLabel = (t) => ({ text: t, fontSize: 6.8, bold: true, color: COLORS.muted, characterSpacing: 0.8, margin: [0, 0, 0, 2] });
  const pat = [capLabel('PATIENT'), { text: patientName(p), bold: true, fontSize: 10.5 }];
  const born = [p.dateNaissance && `${p.sexe === 'F' ? 'Née' : p.sexe === 'M' ? 'Né' : 'Né(e)'} le ${formatDateFR(p.dateNaissance)}`, age !== null && `${age} ans`, SEXES[p.sexe]].filter(Boolean).join(' · ');
  if (born) pat.push(small(born));
  const prof = p.profession || plain('anamnese', 'profession');
  const lat = has('anamnese', 'lateralite') ? plain('anamnese', 'lateralite') : '';
  const profLine = [prof, lat].filter(Boolean).join(' · ');
  if (profLine) pat.push(small(profLine, { color: COLORS.muted }));

  const direct = raw('prescription', 'acces_direct') === true;
  if (has('prescription', 'acces_direct')) shown.add('prescription.acces_direct');
  const presc = [capLabel(direct ? 'ACCÈS DIRECT' : 'PRESCRIPTION')];
  if (direct) presc.push(small('Sans prescription médicale', { bold: true }));
  else {
    const who = plain('prescription', 'prescripteur') || p.medecinPrescripteur;
    if (who) presc.push(small(who, { bold: true }));
    const dt = has('prescription', 'date_prescription') ? `du ${plain('prescription', 'date_prescription')}` : '';
    const nb = has('prescription', 'nb_seances') ? `${plain('prescription', 'nb_seances')} séances prescrites` : '';
    if (dt || nb) presc.push(small([dt, nb].filter(Boolean).join(' · ')));
  }
  const mt = plain('prescription', 'medecin_traitant');
  if (mt) presc.push(small([{ text: 'Médecin traitant : ', color: COLORS.muted }, mt]));
  if (presc.length === 1) presc.push(small('—', { color: COLORS.faint }));

  const motif = [capLabel('MOTIF ET DIAGNOSTIC MÉDICAL')];
  const dm = clipped('prescription', 'diagnostic_medical', Math.min(L.chars, 200));
  if (dm) motif.push({ ...dm, fontSize: 8, bold: true });
  const orient = describeOrientation(bilan.orientation);
  if (orient) motif.push(small([{ text: 'Orientation : ', color: COLORS.muted }, { text: orient, bold: true }]));
  const mo = clipped('prescription', 'motif', Math.min(L.chars, 260));
  if (mo) motif.push({ ...mo, fontSize: 8 });
  else if (has('prescription', 'motifs')) motif.push(small(plain('prescription', 'motifs')));
  const side0 = affectedSide(bilan, sections, data);
  if (side0) motif.push(small([{ text: 'Côté atteint : ', color: COLORS.muted }, { text: side0 === 'g' ? 'gauche' : side0 === 'd' ? 'droit' : 'bilatéral', bold: true }]));
  if (motif.length === 1) motif.push(small('—', { color: COLORS.faint }));

  content.push({
    table: { widths: ['30%', '32%', '*'], body: [[{ stack: pat }, { stack: presc }, { stack: motif }]] },
    layout: {
      hLineWidth: () => 0.6, vLineWidth: (i, node) => (i === 0 || i === node.table.widths.length ? 0.6 : 0.4),
      hLineColor: () => COLORS.rule, vLineColor: () => COLORS.rule,
      fillColor: () => '#f7f9f9',
      paddingLeft: () => 7, paddingRight: () => 7, paddingTop: () => 5, paddingBottom: () => 5,
    },
    lineHeight: 1.12,
    margin: [0, 0, 0, 0],
  });

  // ---- rubric helpers ----
  let num = 0;
  const LABEL_W = 104;
  const rubric = (title, rows, extra = []) => {
    rows = rows.filter(r => r && r[1]);
    if (!rows.length && !extra.length) return;
    num += 1;
    const head = {
      columns: [
        {
          width: 14,
          table: { widths: [10], body: [[{ text: String(num), color: '#ffffff', bold: true, fontSize: 7.5, alignment: 'center', fillColor: COLORS.accent }]] },
          layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0.5, paddingBottom: () => 0 },
        },
        { text: title.toUpperCase(), bold: true, fontSize: 8.8, color: COLORS.accent, characterSpacing: 0.5, margin: [0, 0.5, 0, 0] },
      ],
      columnGap: 3,
    };
    const body = [];
    if (extra.length) body.push(...extra);
    if (rows.length) {
      body.push({
        table: {
          widths: [LABEL_W, '*'],
          body: rows.map(([l, v]) => [{ text: l, fontSize: 7.6, color: COLORS.muted, margin: [0, 0.6, 0, 0] }, typeof v === 'string' ? { text: v } : v]),
        },
        layout: {
          hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 0 : 0.3),
          vLineWidth: () => 0, hLineColor: () => COLORS.ruleLight,
          paddingLeft: () => 0, paddingRight: (i) => (i === 0 ? 8 : 0), paddingTop: () => 1.2, paddingBottom: () => 1.2,
        },
        fontSize: L.font, lineHeight: 1.1,
      });
    }
    content.push({
      stack: [head, { canvas: [{ type: 'line', x1: 0, y1: 0, x2: width, y2: 0, lineWidth: 0.5, lineColor: COLORS.accent }], margin: [0, 1.5, 0, 2] }, ...body],
      margin: [0, 5, 0, 0],
    });
  };
  const joinNodes = (parts, sep = '  ·  ') => {
    const out = [];
    parts.filter(Boolean).forEach((p2, i) => { if (i) out.push({ text: sep, color: COLORS.faint }); out.push(p2); });
    return out.length ? { text: out } : null;
  };
  const optionLabels = (sid, fid, max = 99) => {
    if (!has(sid, fid)) return [];
    const f = fieldOf(sid, fid);
    const v = raw(sid, fid);
    const labs = (Array.isArray(v) ? v : [v]).filter(x => x !== '' && x != null).map(x => optionLabel(f, x));
    if (labs.length <= max) shown.add(`${sid}.${fid}`);
    return labs.length > max ? [...labs.slice(0, max), `+ ${labs.length - max} autre(s)`] : labs;
  };

  // ---- clinical extraction ----
  const side = affectedSide(bilan, sections, data);
  const romFindings = romDeficits(sections, data, side);
  const mmtWeak = weakMuscles(sections, data, side);
  const positives = positiveTests(sections, data);
  const evas = [];
  const scores = [];
  for (const s of sections) {
    if (!s) continue;
    for (const f of s.fields || []) {
      if (!f || !has(s.id, f.id)) continue;
      if (f.type === 'eva') evas.push({ s, f });
      if (f.type === 'questionnaire') scores.push({ s, f });
    }
  }

  const painNode = () => {
    const parts = evas.slice(0, 4).map(({ s, f }) => {
      shown.add(`${s.id}.${f.id}`);
      return { text: [`${fieldLabel(f).replace(/^EVA\s+/i, '')} `, { text: `${fmtNum(toNumber(raw(s.id, f.id)), 1)}/10`, bold: true }] };
    });
    const sc = plain('douleur', 'echelle');
    if (parts.length && sc) parts.unshift({ text: sc.split(' (')[0], color: COLORS.muted });
    if (has('douleur', 'controlee_traitement')) {
      parts.push({ text: [{ text: 'contrôlée par le traitement : ', color: COLORS.muted }, raw('douleur', 'controlee_traitement') ? 'oui' : 'non'] });
      shown.add('douleur.controlee_traitement');
    }
    return joinNodes(parts);
  };
  const scoreNodes = () => scores.slice(0, 5).map(({ s, f }) => {
    const sc = deps.SCALES && deps.SCALES[f.scale];
    if (!sc) return null;
    let r = null;
    try { r = sc.compute((raw(s.id, f.id) || {}).answers || {}, ctx); } catch { r = null; }
    if (!r || typeof r.score !== 'number') return null;
    const val = r.unit === '%' ? `${fmtNum(r.score, 1)} %` : (typeof r.max === 'number' ? `${fmtNum(r.score, 1)}/${fmtNum(r.max)}` : fmtNum(r.score, 1));
    return { text: [`${sc.shortTitle || sc.title || fieldLabel(f)} `, { text: val, bold: true },
      r.interpretation ? { text: ` — ${shortInterp(r.interpretation)}`, italics: true } : '',
      r.complete === false ? { text: ' (incomplet)', color: COLORS.muted } : ''] };
  }).filter(Boolean);

  const flagsNode = () => {
    const parts = [];
    for (const [fid, name] of [['rouges', 'Drapeaux rouges'], ['jaunes', 'Drapeaux jaunes']]) {
      if (!has('drapeaux', fid)) continue;
      const v = raw('drapeaux', fid);
      const vals = Array.isArray(v) ? v : [v];
      if (vals.length === 1 && vals[0] === 'aucun') {
        parts.push({ text: [{ text: `${name} : `, color: COLORS.muted }, 'aucun'] });
      } else {
        const labs = vals.filter(x => x !== 'aucun').map(x => optionLabel(fieldOf('drapeaux', fid), x));
        parts.push({ text: [{ text: `${name} : `, bold: fid === 'rouges' }, { text: labs.join(', '), bold: fid === 'rouges' }] });
      }
      shown.add(`drapeaux.${fid}`);
    }
    return joinNodes(parts);
  };

  const functionRows = () => {
    const rows = [];
    const auto = [];
    if (has('fonctionnel', 'autonomie')) auto.push({ text: [{ text: 'AVQ : ', color: COLORS.muted }, plain('fonctionnel', 'autonomie')] });
    if (has('fonctionnel', 'troubles_equilibre')) auto.push({ text: [{ text: 'troubles de l\'équilibre : ', color: COLORS.muted }, raw('fonctionnel', 'troubles_equilibre') ? 'oui' : 'non'] });
    if (has('fonctionnel', 'troubles_equilibre')) shown.add('fonctionnel.troubles_equilibre');
    if (has('fonctionnel', 'perimetre_marche')) auto.push({ text: [{ text: 'périmètre de marche : ', color: COLORS.muted }, plain('fonctionnel', 'perimetre_marche')] });
    if (auto.length) rows.push(['Autonomie', joinNodes(auto)]);
    rows.push([labelOf('fonctionnel', 'limitations') || 'Limitations', clipped('fonctionnel', 'limitations')]);
    if (L.optional) {
      rows.push([labelOf('fonctionnel', 'gestes_professionnels'), clipped('fonctionnel', 'gestes_professionnels', Math.min(L.chars, 160))]);
      rows.push([labelOf('fonctionnel', 'activites_importantes'), clipped('fonctionnel', 'activites_importantes', Math.min(L.chars, 160))]);
    }
    return rows;
  };

  const protocolRows = () => {
    const rows = [];
    const tech = optionLabels('plan_traitement', 'techniques', L.optional ? 7 : 5);
    if (tech.length) rows.push(['Techniques', { text: tech.join('  ·  ') }]);
    if (L.optional) rows.push(['Précisions', clipped('plan_traitement', 'techniques_detail', Math.min(L.chars, 180))]);
    const seances = [];
    const nb = plain('plan_traitement', 'nb_seances');
    if (nb) seances.push({ text: `${nb} séances`, bold: true });
    const rythme = plain('plan_traitement', 'frequence');
    if (rythme) seances.push(rythme);
    const lieu = plain('plan_traitement', 'lieu');
    if (lieu) seances.push(lieu);
    const mod = optionLabels('plan_traitement', 'modalite');
    if (mod.length) seances.push(mod.join(' et '));
    if (seances.length) rows.push([suivi ? 'Séances, rythme, lieu' : 'Séances, rythme, lieu', joinNodes(seances)]);
    return rows;
  };

  const nextBdk = () => {
    if (!has('suivi', 'nb_seances_effectuees') || typeof deps.nextBdkDue !== 'function') return null;
    let n = null;
    try { n = deps.nextBdkDue(raw('suivi', 'nb_seances_effectuees'), { neuro: (bilan.modules || []).includes('neuro') }); } catch { n = null; }
    return typeof n === 'number' ? n : null;
  };

  // ---- rubrics ----
  const evalRows = [];
  evalRows.push(['Douleur', painNode()]);

  if (!suivi) {
    // Initial: everything current, inline.
    if (romFindings.length) {
      evalRows.push(['Amplitudes déficitaires', { text: joinNodes(romFindings.slice(0, L.roms).map(r => ({ text: [`${r.label} `, { text: `${fmtNum(r.value)}°`, bold: true }, { text: ` / ${fmtNum(r.norm)}°`, color: COLORS.muted }] }))).text }]);
    }
    const sn = scoreNodes();
    if (sn.length) evalRows.push(['Scores', { stack: sn }]);
  }
  if (mmtWeak.length) evalRows.push(['Force (cotation < 4)', joinNodes(mmtWeak.slice(0, 5).map(m => ({ text: [`${m.label} `, { text: m.value, bold: true }] })))]);
  if (positives.length) evalRows.push(['Tests positifs', { text: positives.slice(0, 6).join('  ·  ') + (positives.length > 6 ? ` (+ ${positives.length - 6})` : '') }]);
  if (!suivi || L.optional) evalRows.push(...functionRows());
  else evalRows.push(...functionRows().slice(0, 1));
  if (L.optional) {
    const skin = [];
    for (const fid of ['peau', 'cicatrice_desc', 'oedeme_desc']) {
      const c = fid === 'peau' ? (optionLabels('observation', 'peau').join(', ') || null) : clipped('observation', fid, 110);
      if (c) skin.push(typeof c === 'string' ? c : c);
    }
    if (skin.length) evalRows.push(['Peau, cicatrice, œdème', joinNodes(skin)]);
    evalRows.push([labelOf('fonctionnel', 'cardio_respiratoire'), clipped('fonctionnel', 'cardio_respiratoire', 140)]);
  }
  evalRows.push(['Drapeaux', flagsNode()]);

  if (suivi) {
    // 1. Traitement effectué
    const tr = [];
    const nbEff = plain('suivi', 'nb_seances_effectuees');
    if (nbEff) {
      const at = has('suivi', 'date_point') ? ` à la date du ${plain('suivi', 'date_point')}` : '';
      const pres = has('prescription', 'nb_seances') ? ` (${plain('prescription', 'nb_seances')} prescrites)` : '';
      tr.push(['Séances effectuées', { text: [{ text: `${nbEff} séances`, bold: true }, at, { text: pres, color: COLORS.muted }] }]);
    }
    tr.push(...protocolRows());
    if (has('suivi', 'evolution_inattendue')) {
      const v = raw('suivi', 'evolution_inattendue');
      const vals = Array.isArray(v) ? v : [v];
      const none = vals.length === 1 && vals[0] === 'aucun';
      const labs = vals.filter(x => x !== 'aucun').map(x => optionLabel(fieldOf('suivi', 'evolution_inattendue'), x));
      shown.add('suivi.evolution_inattendue');
      const prec = clipped('suivi', 'evolution_precision', Math.min(L.chars, 160));
      tr.push(['Évolution inattendue', none ? { text: 'Aucun signe' } : { text: [{ text: labs.join(', '), bold: true }, prec ? { text: ['  —  ', ...[].concat(prec.text)] } : ''] }]);
    }
    tr.push([labelOf('suivi', 'evenements') || 'Événements', clipped('suivi', 'evenements', Math.min(L.chars, 200))]);
    rubric('Traitement effectué', tr);

    // 2. Évaluation et évolution (mini-table first)
    const table = evolutionMiniTable({ bilan, patient, previousBilans, deps, sections, side, maxRows: L.evoRows, width });
    rubric('Évaluation et évolution', evalRows, table ? [table] : []);
  } else {
    rubric('Évaluation', evalRows);
  }

  // Diagnostic kinésithérapique (D / L / R / hypothèses)
  const diagRows = ['deficiences', 'limitations', 'restrictions', 'hypotheses'].map(fid => [labelOf('diagnostic_kine', fid), clipped('diagnostic_kine', fid)]);
  if (L.optional) diagRows.push([labelOf('diagnostic_kine', 'facteurs'), clipped('diagnostic_kine', 'facteurs', Math.min(L.chars, 160))]);
  rubric('Diagnostic kinésithérapique', diagRows);

  if (suivi) {
    // Résultats vs objectif initial
    const first = [...(previousBilans || [])].filter(b => b && b.id !== bilan.id).sort((a, b2) => String(a.date).localeCompare(String(b2.date)))[0];
    const objSrc = first && first.data && first.data.objectifs ? first.data.objectifs : (data.objectifs || {});
    const objTxt = ['court_terme', 'long_terme'].map(k => objSrc[k]).filter(x => typeof x === 'string' && x.trim()).join(' · ');
    const res = [];
    if (objTxt) {
      const c = clip(objTxt, Math.min(L.chars, 220));
      if (c.cut) anyCut = true;
      res.push([first ? `Objectifs initiaux (${shortDate(first.date)})` : 'Objectifs', { text: c.cut ? [c.text, { text: SUITE, color: COLORS.muted }] : c.text }]);
      if (!first) { shown.add('objectifs.court_terme'); shown.add('objectifs.long_terme'); }
    }
    res.push([labelOf('suivi', 'resultats') || 'Résultats obtenus', clipped('suivi', 'resultats')]);
    if (L.optional) res.push([labelOf('objectifs', 'patient') || 'Projet du patient', clipped('objectifs', 'patient', Math.min(L.chars, 140))]);
    rubric('Résultats par rapport aux objectifs', res);
  } else {
    rubric('Objectifs', [
      [labelOf('objectifs', 'patient'), clipped('objectifs', 'patient', Math.min(L.chars, 180))],
      [labelOf('objectifs', 'court_terme'), clipped('objectifs', 'court_terme')],
      [labelOf('objectifs', 'long_terme'), clipped('objectifs', 'long_terme')],
    ]);
    rubric('Protocole thérapeutique', protocolRows());
  }

  // Conclusion et propositions
  const concl = [];
  concl.push([labelOf('conclusion', 'conseils_donnes'), clipped('conclusion', 'conseils_donnes', Math.min(L.chars, 200))]);
  const items = bilan.programme && Array.isArray(bilan.programme.items) ? bilan.programme.items.length : 0;
  if (items) concl.push(['Exercices', { text: `Programme d'exercices remis au patient (${items} exercice${items > 1 ? 's' : ''})` }]);
  const props = optionLabels('conclusion', 'propositions');
  if (props.length) concl.push(['Propositions', { text: props.join('  ·  '), bold: true }]);
  const pro = [];
  const nbPro = plain('conclusion', 'prolongation_nb_seances');
  if (nbPro) pro.push({ text: `${nbPro} séances supplémentaires`, bold: true });
  if (pro.length) concl.push(['Prolongation', joinNodes(pro)]);
  concl.push([labelOf('conclusion', 'prolongation_motifs'), clipped('conclusion', 'prolongation_motifs', Math.min(L.chars, 220))]);
  concl.push([labelOf('conclusion', 'prolongation_modalites'), clipped('conclusion', 'prolongation_modalites', Math.min(L.chars, 180))]);
  concl.push([labelOf('conclusion', 'motif_arret'), clipped('conclusion', 'motif_arret', Math.min(L.chars, 180))]);
  concl.push([labelOf('conclusion', 'motif_reorientation'), clipped('conclusion', 'motif_reorientation', Math.min(L.chars, 180))]);
  concl.push([labelOf('conclusion', 'conclusion') || 'Conclusion', clipped('conclusion', 'conclusion')]);
  rubric(suivi ? 'Conclusion et propositions' : 'Conclusion', concl);

  // ---- signature ----
  // No reminder on a final bilan that ends the treatment.
  const ends = bilan.type === 'final' && [].concat(raw('conclusion', 'propositions') || []).includes('arret');
  const nb = ends ? null : nextBdk();
  const place = settings.ville ? `Fait à ${settings.ville}, le ${formatDateFR(bilan.date)}` : `Fait le ${formatDateFR(bilan.date)}`;
  const sig = [{ text: 'Signature et cachet du praticien', fontSize: 7.5, color: COLORS.muted }];
  if (okImage(settings.signature)) sig.push({ image: settings.signature, fit: [130, 34], margin: [0, 1, 0, 0] });
  else sig.push({ text: ' ', margin: [0, 0, 0, 22] });
  if (settings.praticien) sig.push({ text: [settings.praticien, settings.titre ? { text: `, ${settings.titre}`, color: COLORS.muted, fontSize: 7.5 } : ''], fontSize: 8.5, bold: true });
  content.push({
    columns: [
      {
        width: '*',
        stack: [
          { text: place, fontSize: 8.8 },
          nb ? { text: `Prochain BDK attendu : séance ${nb}`, fontSize: 7.8, color: COLORS.muted, margin: [0, 3, 0, 0] } : '',
          { text: 'Fiche tenue à la disposition du patient et du service médical.', fontSize: 7, color: COLORS.faint, margin: [0, 3, 0, 0] },
          anyCut ? { text: '[…] texte abrégé : voir le bilan détaillé.', fontSize: 7, color: COLORS.faint, margin: [0, 1, 0, 0] } : '',
        ],
        margin: [0, 6, 0, 0],
      },
      { width: 200, stack: sig },
    ],
    unbreakable: true,
    margin: [0, 8, 0, 0],
  });

  return { content, shown };
}

// ---------- clinical helpers ----------

/** 'g' | 'd' | 'b' | null — from a module 'cote' field, else from the most deficient side of the ROM. */
export function affectedSide(bilan, sections, data) {
  for (const s of sections) {
    if (!s || !Array.isArray(s.fields)) continue;
    for (const f of s.fields) {
      if (f && /^cote/.test(f.id) && (f.type === 'radio' || f.type === 'select')) {
        const v = (data[s.id] || {})[f.id];
        if (v === 'g' || v === 'd') return v;
        if (v === 'bilateral' || v === 'b') return 'b';
      }
    }
  }
  const sum = { g: 0, d: 0, n: 0 };
  for (const s of sections) {
    for (const f of (s && s.fields) || []) {
      if (!f || f.type !== 'rom' || !f.bilateral) continue;
      const v = (data[s.id] || {})[f.id] || {};
      for (const mv of f.movements || []) {
        const e = v[mv.id];
        if (!e || typeof mv.norm !== 'number' || !mv.norm) continue;
        const g = toNumber(e.g), d = toNumber(e.d);
        if (g === null || d === null) continue;
        sum.g += g / mv.norm; sum.d += d / mv.norm; sum.n += 1;
      }
    }
  }
  if (!sum.n || Math.abs(sum.g - sum.d) / sum.n < 0.05) return null;
  return sum.g < sum.d ? 'g' : 'd';
}

const sideKeys = (field, side) => (!field.bilateral ? ['v'] : side === 'g' ? ['g'] : side === 'd' ? ['d'] : ['g', 'd']);
const sideSuffix = (k) => (k === 'g' ? ' G' : k === 'd' ? ' D' : '');

/** Most deficient amplitudes (value / norm), active ROM first. */
export function romDeficits(sections, data, side) {
  const out = [];
  for (const s of sections) {
    for (const f of (s && s.fields) || []) {
      if (!f || f.type !== 'rom') continue;
      const v = (data[s.id] || {})[f.id] || {};
      const passive = /passi/i.test(`${f.id} ${f.label || ''}`);
      for (const mv of f.movements || []) {
        if (typeof mv.norm !== 'number' || mv.norm <= 0 || mv.better === 'lower') continue;
        for (const k of sideKeys(f, side)) {
          const n = toNumber((v[mv.id] || {})[k]);
          if (n === null) continue;
          const ratio = n / mv.norm;
          if (ratio >= 0.9) continue;
          out.push({
            key: `${s.id}.${f.id}.${mv.id}.${k}`, ratio: ratio + (passive ? 0.5 : 0), value: n, norm: mv.norm,
            label: `${shortMv(mv)}${sideKeys(f, side).length > 1 || !side ? sideSuffix(k) : ''}${passive ? ' (passif)' : ''}`,
          });
        }
      }
    }
  }
  return out.sort((a, b) => a.ratio - b.ratio);
}

function shortMv(mv) {
  const l = String(mv.pdfLabel || mv.label || mv.id);
  // « Antépulsion (flexion) » -> keep; « Rotation externe coude au corps (RE1) » -> « RE1 »-style abbreviation when long.
  const m = l.match(/\(([A-Z]{1,3}\d)\)\s*$/);
  if (m && l.length > 24) return l.replace(/\s*\(.*\)\s*$/, '').replace(/^Rotation externe.*/, `RE (${m[1]})`).replace(/^Rotation interne.*/, `RI (${m[1]})`);
  return l;
}

function mmtValue(v) {
  const s = String(v ?? '').trim();
  const m = s.match(/^([0-5])\s*([+-])?$/);
  if (!m) return null;
  return Number(m[1]) + (m[2] === '+' ? 0.5 : m[2] === '-' ? -0.25 : 0);
}

export function weakMuscles(sections, data, side) {
  const out = [];
  for (const s of sections) {
    for (const f of (s && s.fields) || []) {
      if (!f || f.type !== 'mmt') continue;
      const v = (data[s.id] || {})[f.id] || {};
      for (const mu of f.muscles || []) {
        for (const k of sideKeys(f, side)) {
          const raw = (v[mu.id] || {})[k];
          const n = mmtValue(raw);
          if (n === null || n >= 4) continue;
          out.push({ n, label: `${mu.pdfLabel || mu.label}${sideKeys(f, side).length > 1 || !side ? sideSuffix(k) : ''}`, value: `${String(raw).trim()}/5` });
        }
      }
    }
  }
  return out.sort((a, b) => a.n - b.n);
}

export function positiveTests(sections, data) {
  const out = [];
  for (const s of sections) {
    for (const f of (s && s.fields) || []) {
      if (!f || f.type !== 'tests') continue;
      const v = (data[s.id] || {})[f.id] || {};
      for (const t of f.tests || []) {
        const e = v[t.id] || {};
        const sides = ['g', 'd'].filter(k => e[k] === 'pos').map(k => k.toUpperCase());
        if (e.v === 'pos' || sides.length) out.push(`${t.pdfLabel || t.label}${sides.length ? ` (${sides.join(', ')})` : ''}`);
      }
    }
  }
  return out;
}

// ---------- mini evolution table ----------

function evolutionMiniTable({ bilan, patient, previousBilans, deps, sections, side, maxRows, width }) {
  const ind = collectIndicators(bilan, patient, previousBilans, deps, 3);
  if (!ind) return null;
  const { all, byKey } = ind;
  const n = all.length;
  const typeOfKey = new Map();
  for (const s of sections) for (const f of (s && s.fields) || []) if (f) typeOfKey.set(`${s.id}.${f.id}`, f);
  // Region prefix (« Épaule — Flexion D ») when several modules are active.
  const regionOf = new Map();
  const active = (deps.MODULES || []).filter(m => (bilan.modules || []).includes(m.id));
  if (active.length > 1) for (const m of active) for (const s of m.sections || []) regionOf.set(s.id, m.title);
  const withRegion = (key, label) => {
    const r = regionOf.get(String(key).split('.')[0]);
    return r && !String(label).startsWith(r) ? `${r} — ${label}` : label;
  };

  const pick = [];
  const add = (key, label) => { if (byKey.has(key) && !pick.some(p => p.key === key) && pick.length < maxRows) pick.push({ key, label }); };
  // EVA, then scores, then the most deficient amplitudes of the affected side.
  const curData = bilan.data || {};
  const defs = romDeficits(sections, curData, side === 'b' ? null : side).filter(d => byKey.has(d.key));
  const romWanted = Math.min(defs.length, maxRows >= 8 ? 4 : 3);
  const evaKeys = [...byKey.keys()].filter(k => typeOfKey.get(k)?.type === 'eva');
  // EVA: current and maximal intensity first (minimal intensity only if room is left).
  evaKeys.sort((a, b) => /min/.test(a) - /min/.test(b));
  for (const k of evaKeys.slice(0, 2)) add(k, byKey.get(k).label);
  const scoreKeys = [...byKey.keys()].filter(k => typeOfKey.get(k)?.type === 'questionnaire');
  for (const k of scoreKeys.slice(0, Math.max(1, maxRows - pick.length - romWanted))) add(k, byKey.get(k).label);
  const romBudget = Math.max(romWanted, maxRows - pick.length);
  let r = 0;
  for (const d of defs) { if (r >= romBudget) break; if (byKey.has(d.key)) { add(d.key, d.label); r++; } }
  // Fill with the largest changes elsewhere (périmètres, distances…) if room is left.
  if (pick.length < maxRows) {
    const rest = [...byKey.entries()].filter(([k, row]) => !pick.some(p => p.key === k) && row.unit !== '/5' && row.unit !== '°' &&
      typeof row.values[n - 1] === 'number' && row.values.filter(x => typeof x === 'number').length > 1);
    rest.slice(0, Math.min(2, maxRows - pick.length)).forEach(([k, row]) => add(k, row.label));
  }
  const rows = pick.filter(p => byKey.get(p.key).values.filter(x => typeof x === 'number').length >= 2);
  if (!rows.length) return null;

  const colW = 46;
  const head = (t, o = {}) => ({ text: t, fontSize: 7, color: COLORS.muted, ...o });
  const body = [[
    head('Indicateur clé', { bold: true }),
    ...all.map((b, i) => ({ stack: [head(SHORT_TYPES[b.type] || 'Bilan', { bold: i === n - 1, color: i === n - 1 ? COLORS.text : COLORS.muted }), head(shortDate(b.date))], alignment: 'center' })),
    head('Évolution', { margin: [0, 3, 0, 0] }),
  ]];
  for (const p of rows) {
    const row = byKey.get(p.key);
    const vals = row.values;
    const cur = vals[n - 1];
    const ref = vals.find(x => typeof x === 'number');
    body.push([
      { text: withRegion(p.key, p.label) },
      ...vals.map((v, i) => ({ text: fmtIndicator(v, row.unit), alignment: 'center', bold: i === n - 1, color: v === undefined ? COLORS.faint : undefined })),
      typeof cur === 'number' ? evoCell(ref, cur, row.unit, row.better) : { text: '' },
    ]);
  }
  return {
    table: { widths: ['*', ...new Array(n).fill(colW), 66], body, headerRows: 1 },
    layout: {
      hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 0.5 : i === 1 ? 0.5 : 0.3),
      vLineWidth: () => 0, hLineColor: (i) => (i <= 1 ? '#aab4ba' : COLORS.ruleLight),
      fillColor: (ri) => (ri === 0 ? COLORS.headFill : null),
      paddingLeft: (i) => (i === 0 ? 4 : 2), paddingRight: () => 3, paddingTop: () => 1.4, paddingBottom: () => 1.4,
    },
    fontSize: 8.2, lineHeight: 1.1,
    margin: [0, 0, 0, 4],
  };
}

function evoCell(ref, cur, unit, better) {
  if (typeof ref !== 'number' || typeof cur !== 'number') return { text: '' };
  const d = cur - ref;
  if (Math.abs(d) < 1e-9) return { text: '= stable', color: COLORS.muted, fontSize: 7.5 };
  const improved = better === 'lower' ? d < 0 : d > 0;
  const color = improved ? COLORS.good : COLORS.bad;
  return {
    columns: [
      arrow(d > 0, color),
      { text: [{ text: fmtDiff(d, unit), bold: true }, improved ? '' : { text: ' moins bien', fontSize: 6.8 }], color, width: '*' },
    ],
    columnGap: 2,
  };
}
