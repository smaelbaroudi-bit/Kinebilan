// Guided bilan editor (« Vue guidée », route #/bilan/:id) — 4 steps, orientation zone › articulation › profil › côté,
// essential fields first. Presentation only: the values stay in bilan.data[sectionId][fieldId] (docs/ARCHITECTURE.md,
// V1.1). What to show comes from the resolver (js/schema/adaptive.js): no clinical rule lives here.
import { h, formatDateFR, BILAN_TYPES } from '../utils.js';
import { getModule } from '../schema/index.js';
import { STEPS, modulesForOrientation, buildStepPlan } from '../schema/adaptive.js';
import { ZONES, ARTICULATIONS, PROFILES } from '../schema/profiles/index.js';
import { renderField, isFilled, isVisible, sidesOf } from './form-renderer.js';
import { toast, confirmDialog } from './screens/common.js';
import { openBilanSession, rememberView } from './bilan-session.js';

// Sections offering an automatic draft (js/automation/synthesis.js), as in the full editor.
const DRAFT_SECTIONS = {
  diagnostic_kine: ['deficiences', 'limitations', 'restrictions', 'hypotheses'],
  conclusion: ['conclusion'],
};
const LEVELS = ['zone', 'articulation', 'profil', 'cote'];
const LEVEL_QUESTION = {
  zone: 'Quelle zone ?', articulation: 'Quelle articulation ou quel bilan ?',
  profil: 'Quel profil clinique ?', cote: 'Quel côté est atteint ?',
};
const SIDES = [{ id: 'd', label: 'Droit' }, { id: 'g', label: 'Gauche' }, { id: 'bilat', label: 'Bilatéral' }];
const SIDE_SHORT = { d: 'D', g: 'G', bilat: 'bilatéral' };
const NUM = ['①', '②', '③', '④', '⑤', '⑥'];

async function loadOptional(path) {
  try { return await import(path); } catch (err) { console.warn('Module indisponible :', path, err); return null; }
}
const storage = {
  get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } },
};
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const emptyText = v => v === null || v === undefined || String(v).trim() === '';
const clone = v => (typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)));

export async function renderBilanAdaptive(container, { bilanId, onExit, onPdf, onFullView } = {}) {
  container.replaceChildren(h('div', { class: 'be-loading' }, 'Chargement du bilan…'));

  const session = await openBilanSession(bilanId);
  if (!session) {
    container.replaceChildren(h('div', { class: 'be-error card' },
      h('p', {}, 'Bilan introuvable.'),
      h('button', { type: 'button', class: 'btn btn-primary', onclick: () => onExit && onExit() }, 'Retour')));
    return;
  }
  const { patient, ctx, saveStatus } = session;
  const B = () => session.bilan;
  const data = () => (isObj(B().data) ? B().data : {});
  const sectionValues = sid => (isObj(data()[sid]) ? data()[sid] : {});
  const orientation = () => (isObj(B().orientation) ? B().orientation : {});
  rememberView(B().id, 'guidee');
  const stepKey = 'kinebilan-etape:' + B().id;

  let plan = null;
  let stepIdx = Math.min(Math.max(Number(storage.get(stepKey)) || 0, 0), STEPS.length - 1);
  let pickLevel = null;            // orientation level reopened from the breadcrumb (null = first missing level)
  const expanded = new Set();      // block ids showing « Plus d'éléments »
  const flagsOpen = new Set();     // block ids showing the full red-flag checklist
  const drafted = {};              // sectionId -> Set(fieldId) filled by an automatic draft, not yet edited
  const autoDrafted = new Set();   // diagnostic fields already drafted automatically in this session
  const prefilled = new Set();     // prefills already applied in this session
  // QA-101 : reprise des marques « à relire » enregistrées, seulement si le texte n'a pas changé depuis.
  for (const [sid, marks] of Object.entries(isObj(B().autoDraft) ? B().autoDraft : {})) {
    if (!isObj(marks)) continue;
    const ids = Object.keys(marks).filter(id => typeof marks[id] === 'string' && sectionValues(sid)[id] === marks[id]);
    if (ids.length) { drafted[sid] = new Set(ids); if (sid === 'diagnostic_kine') ids.forEach(id => autoDrafted.add(id)); }
  }
  let mounted = [];                // blocks on screen: { block, card, fieldsWrap, items, refreshShortcuts }

  session.attach(() => root.isConnected);
  session.onUpdate(() => refreshAlerts());

  // ---------- navigation ----------
  async function leave(go) { await session.flush(); session.cleanup(); go(); }
  const exit = () => leave(() => onExit && onExit());
  const fullView = () => leave(() => (onFullView ? onFullView(B().id) : (location.hash = `#/bilan/${encodeURIComponent(B().id)}/complet`)));
  const openProgramme = () => leave(() => { location.hash = `#/programme/${encodeURIComponent(B().id)}`; });
  async function pdf() { await session.flush(); if (onPdf) onPdf(B().id); }

  // ---------- prefill (only empty fields, once per session) ----------
  function prefill() {
    if (B().status === 'termine') return; // a finished bilan is never modified silently
    const d = data();
    const next = {};
    const put = (key, sid, fid, value) => {
      if (prefilled.has(key) || value === null || value === undefined || emptyText(value)) return;
      if (!emptyText((next[sid] || d[sid] || {})[fid])) { prefilled.add(key); return; }
      next[sid] = { ...(isObj(d[sid]) ? d[sid] : {}), ...(next[sid] || {}), [fid]: value };
      prefilled.add(key);
    };
    put('profession', 'anamnese', 'profession', patient.profession);
    put('prescripteur', 'prescription', 'prescripteur', patient.medecinPrescripteur);
    const nb = d.prescription?.nb_seances;
    if (typeof nb === 'number' && Number.isFinite(nb)) put('nb_seances', 'plan_traitement', 'nb_seances', nb);
    if (Object.keys(next).length && isObj(B().data)) session.update({ data: { ...B().data, ...next } });
  }

  // ---------- orientation ----------
  function moduleHasData(modId) {
    return (getModule(modId)?.sections || []).some(s => (s.fields || []).some(f => isFilled(f, sectionValues(s.id)[f.id])));
  }
  const profilesOf = artId => (ARTICULATIONS[artId]?.profils || []).filter(id => PROFILES[id]);
  function firstMissing(o = orientation()) {
    if (!o.zone) return 'zone';
    if (!o.articulation) return 'articulation';
    if (!o.profil && profilesOf(o.articulation).length) return 'profil';
    if (ARTICULATIONS[o.articulation]?.bilateral && !o.cote) return 'cote';
    return null;
  }
  const activeLevel = () => pickLevel || firstMissing();

  function applyOrientation(next) {
    const prev = orientation();
    const oldMods = modulesForOrientation(prev);
    const newMods = modulesForOrientation(next);
    const cur = B().modules || [];
    // Never erase: keep modules holding data and modules added by hand (not brought by the previous orientation).
    const keep = cur.filter(m => newMods.includes(m) || moduleHasData(m) || !oldMods.includes(m));
    const modules = [...keep, ...newMods.filter(m => !keep.includes(m))];
    const changed = (prev.articulation && prev.articulation !== next.articulation)
      || (prev.profil && prev.profil !== next.profil);
    session.update({ orientation: next, modules });
    if (changed) toast('Orientation modifiée — données conservées', 'success');
  }

  function choose(level, id) {
    const prev = orientation();
    let o = { zone: null, articulation: null, profil: null, cote: null, comparer: false, ...prev };
    const same = o[level] === id;
    if (!same) {
      o[level] = id;
      if (level === 'zone') { o.articulation = null; o.profil = null; o.cote = null; }
      if (level === 'articulation') { o.profil = null; o.cote = null; }
    }
    pickLevel = null;
    if (!same) applyOrientation(o);
    // Advance to the next missing level, or close the picker.
    renderStep({ keepScroll: true });
    if (!firstMissing()) {
      requestAnimationFrame(() => root.querySelector('.ba-blocks')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    }
  }

  function openPicker(level) {
    pickLevel = level;
    if (stepIdx !== 0) { goToStep(0, { focusPicker: true }); return; }
    renderStep({ keepScroll: true });
    requestAnimationFrame(() => root.querySelector('.ba-pick')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  }

  function breadcrumb() {
    const crumbs = (plan?.breadcrumb || []).map(c => (c.level === 'profil' && PROFILES[c.id]?.shortLabel
      ? { ...c, label: PROFILES[c.id].shortLabel, full: c.label } : c));
    const main = crumbs.filter(c => c.level !== 'cote');
    // The side is not a breadcrumb level of the resolver: read it from the orientation (bilateral articulation only).
    const o = orientation();
    const side = crumbs.find(c => c.level === 'cote')
      || (ARTICULATIONS[o.articulation]?.bilateral && SIDE_SHORT[o.cote] ? { level: 'cote', id: o.cote, label: SIDE_SHORT[o.cote] } : null);
    const nav = h('nav', { class: 'ba-crumbs', 'aria-label': 'Orientation du bilan' });
    if (!main.length) {
      nav.append(h('button', { type: 'button', class: 'ba-crumb ba-crumb-empty', dataset: { level: 'zone' }, onclick: () => openPicker('zone') },
        'Orientation à préciser', h('span', { class: 'ba-edit', 'aria-hidden': 'true' }, ' ✎')));
      return nav;
    }
    main.forEach((c, i) => {
      if (i) nav.append(h('span', { class: 'ba-crumb-sep', 'aria-hidden': 'true' }, '›'));
      nav.append(h('button', { type: 'button', class: 'ba-crumb', dataset: { level: c.level },
        'aria-label': `Modifier : ${c.full || c.label}`, title: c.full || null, onclick: () => openPicker(c.level) }, c.label));
    });
    if (side) {
      nav.append(h('button', { type: 'button', class: 'ba-crumb ba-crumb-side', dataset: { level: 'cote' },
        'aria-label': `Modifier le côté : ${side.label}`, onclick: () => openPicker('cote') }, `(${SIDE_SHORT[side.id] || side.label})`));
    }
    const last = firstMissing() || 'zone';
    nav.append(h('button', { type: 'button', class: 'ba-crumb ba-crumb-edit', dataset: { level: last },
      'aria-label': "Modifier l'orientation", onclick: () => openPicker(firstMissing() || main[main.length - 1].level) }, '✎'));
    return nav;
  }

  function picker() {
    const level = activeLevel();
    if (!level) return null;
    const o = orientation();
    let choices = [];
    if (level === 'zone') choices = ZONES.map(z => ({ id: z.id, label: z.label }));
    if (level === 'articulation') {
      const zone = ZONES.find(z => z.id === o.zone);
      choices = (zone?.articulations || []).filter(id => ARTICULATIONS[id]).map(id => ({ id, label: ARTICULATIONS[id].label }));
    }
    if (level === 'profil') {
      choices = [...profilesOf(o.articulation).map(id => ({ id, label: PROFILES[id].shortLabel || PROFILES[id].label, title: PROFILES[id].label })),
        { id: 'inconnu', label: 'Je ne sais pas encore', unknown: true }];
    }
    if (level === 'cote') choices = SIDES;
    const backLevel = LEVELS[LEVELS.indexOf(level) - 1];
    return h('section', { class: 'card ba-pick', dataset: { level }, 'aria-label': LEVEL_QUESTION[level] },
      h('h3', { class: 'ba-pick-q' }, LEVEL_QUESTION[level]),
      level === 'profil' ? h('p', { class: 'ba-hint' }, 'Le bilan se spécialise selon le profil. « Je ne sais pas encore » propose un examen de dépistage.') : null,
      pickLevel ? h('p', { class: 'ba-hint ba-hint-safe' }, 'Changer l’orientation ne supprime aucune donnée déjà saisie.') : null,
      h('div', { class: `ba-choices${level === 'cote' ? ' ba-choices-3' : ''}`, role: 'group', 'aria-label': LEVEL_QUESTION[level] },
        choices.map(c => {
          const on = o[level] === c.id;
          return h('button', { type: 'button', class: `ba-choice${on ? ' is-on' : ''}${c.unknown ? ' is-unknown' : ''}`,
            'aria-pressed': String(on), dataset: { value: c.id }, title: c.title || null, onclick: () => choose(level, c.id) }, c.label);
        })),
      (pickLevel || backLevel) ? h('div', { class: 'ba-pick-foot' },
        backLevel && o[backLevel] ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => openPicker(backLevel) }, '‹ Niveau précédent') : h('span'),
        pickLevel && !firstMissing() ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => { pickLevel = null; renderStep({ keepScroll: true }); } }, 'Fermer') : null) : null);
  }

  // ---------- header ----------
  const fullName = [String(patient.nom || '').toUpperCase(), patient.prenom].filter(Boolean).join(' ') || 'Patient';
  const ageEl = h('span', { class: 'be-age' });
  const refreshAge = () => { ageEl.textContent = ctx.ageAns !== null && ctx.ageAns !== undefined ? ` · ${ctx.ageAns} ans` : ''; };
  refreshAge();
  const statusBadge = h('span', { class: 'be-status' });
  const statusBtn = h('button', { type: 'button', class: 'btn be-status-btn', onclick: () => {
    session.update({ status: B().status === 'termine' ? 'brouillon' : 'termine' });
    refreshStatus();
  } });
  function refreshStatus() {
    const done = B().status === 'termine';
    statusBadge.textContent = done ? 'Terminé' : 'Brouillon';
    statusBadge.dataset.status = B().status;
    statusBtn.textContent = done ? '↺ Rouvrir' : '✓ Terminer';
    statusBtn.title = done ? 'Repasser en brouillon' : 'Marquer comme terminé';
    statusBtn.setAttribute('aria-label', statusBtn.title);
  }

  const alertBanner = h('div', { class: 'be-alert', role: 'alert', hidden: true });
  const alertChip = h('button', { type: 'button', class: 'be-alert-chip', hidden: true,
    onclick: () => alertBanner.scrollIntoView({ block: 'start', behavior: 'smooth' }) });

  const stepButtons = STEPS.map((s, i) => h('button', {
    type: 'button', class: 'ba-step', dataset: { step: s.id }, onclick: () => goToStep(i),
    'aria-label': `Étape ${i + 1} : ${s.title}`,
  }, h('span', { class: 'ba-step-num', 'aria-hidden': 'true' }, String(i + 1)),
  h('span', { class: 'ba-step-label', 'aria-hidden': 'true' }, s.title.split(' ')[0])));
  function refreshStepper() {
    stepButtons.forEach((b, i) => {
      b.classList.toggle('is-current', i === stepIdx);
      if (i === stepIdx) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      const st = plan?.steps[i];
      const filled = st ? st.blocks.some(bl => bl.full.some(f => isFilled(f, sectionValues(bl.sectionId)[f.id]))) : false;
      b.classList.toggle('has-data', filled);
    });
  }

  const header = h('header', { class: 'be-header ba-header' },
    h('div', { class: 'be-header-row' },
      h('button', { type: 'button', class: 'btn btn-ghost be-back', 'aria-label': 'Retour', onclick: exit }, '‹'),
      h('div', { class: 'be-who' },
        h('div', { class: 'be-name' }, h('span', { class: 'be-name-text' }, fullName), ageEl),
        h('div', { class: 'be-meta' }, statusBadge, alertChip, saveStatus)),
      h('button', { type: 'button', class: 'btn be-view-btn ba-view-btn', onclick: fullView,
        title: 'Afficher toutes les sections (accordéon)', 'aria-label': 'Passer en vue complète' }, 'Vue complète')),
    h('nav', { class: 'ba-stepper', 'aria-label': 'Étapes du bilan' }, stepButtons));

  // ---------- red flags (js/automation/alerts.js) ----------
  let alertsMod = null;
  let lastAlertKey = '';
  function stepOfSection(sid) {
    return plan ? plan.steps.findIndex(st => st.blocks.some(b => b.sectionId === sid)) : -1;
  }
  function refreshAlerts() {
    let flags = [];
    if (typeof alertsMod?.detectRedFlags === 'function') {
      try { flags = alertsMod.detectRedFlags(B()) || []; } catch (e) { console.warn('detectRedFlags', e); }
    }
    const key = JSON.stringify(flags.map(f => [f.label, f.sectionId]));
    if (key === lastAlertKey) return;
    lastAlertKey = key;
    alertBanner.hidden = alertChip.hidden = !flags.length;
    if (!flags.length) { alertBanner.replaceChildren(); return; }
    const n = flags.length;
    alertChip.textContent = `⚠ ${n}`;
    alertChip.setAttribute('aria-label', `${n} drapeau${n > 1 ? 'x' : ''} rouge${n > 1 ? 's' : ''} : voir l'alerte`);
    alertBanner.replaceChildren(
      h('div', { class: 'be-alert-head' },
        h('span', { class: 'be-alert-icon', 'aria-hidden': 'true' }, '⚠'),
        h('div', {},
          h('strong', {}, n > 1 ? `${n} signes d'alerte (drapeaux rouges)` : "Signe d'alerte (drapeau rouge)"),
          h('div', { class: 'be-alert-sub' }, 'Avis médical à envisager avant de poursuivre la prise en charge.'))),
      h('ul', { class: 'be-alert-list' }, flags.map(f => h('li', {},
        f.sectionId && stepOfSection(f.sectionId) >= 0
          ? h('button', { type: 'button', class: 'be-alert-link', onclick: () => showSection(f.sectionId) },
            f.label, h('span', { 'aria-hidden': 'true' }, ' ›'))
          : h('span', {}, f.label)))));
  }
  async function showSection(sid) {
    const i = stepOfSection(sid);
    if (i < 0) return;
    if (i !== stepIdx) await goToStep(i);
    requestAnimationFrame(() => root.querySelector(`.ba-block[data-section-id="${sid}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }

  // ---------- automatic drafts (js/automation/synthesis.js) ----------
  let synthMod = null;
  async function synth() { synthMod = synthMod || await import('../automation/synthesis.js'); return synthMod; }
  function markDrafted(sid, ids) { drafted[sid] = new Set([...(drafted[sid] || []), ...ids]); }

  // QA-101 : marque « à relire » enregistrée dans le bilan (bilan.autoDraft = { sectionId: { fieldId: texte } }) ;
  // elle disparaît dès que le texte est modifié (dans l'une ou l'autre vue).
  function draftMarks() {
    const out = {};
    for (const [sid, set] of Object.entries(drafted)) {
      const vals = sectionValues(sid);
      const keep = [...set].filter(id => typeof vals[id] === 'string' && vals[id].trim());
      if (keep.length) out[sid] = Object.fromEntries(keep.map(id => [id, vals[id]]));
    }
    return out;
  }
  function saveDraftMarks() { session.update({ autoDraft: draftMarks() }); }

  /** Step 4 opened: fills the EMPTY diagnostic fields once (marked « à relire »). Guided bilans only. */
  async function autoDraftDiagnostic() {
    if (B().status === 'termine') return;
    if (!orientation().articulation) return; // ancien bilan ou orientation absente : bouton « Proposer un brouillon » seulement
    if (!plan.steps[stepIdx].blocks.some(b => b.shortcuts.includes('diagnostic'))) return;
    const cur = sectionValues('diagnostic_kine');
    const ids = DRAFT_SECTIONS.diagnostic_kine.filter(id => !autoDrafted.has(id) && emptyText(cur[id]));
    if (!ids.length) return;
    let draft = {};
    try { draft = (await synth()).draftDiagnostic(B(), ctx) || {}; } catch (e) { console.error('synthesis', e); return; }
    const targets = ids.filter(id => typeof draft[id] === 'string' && draft[id].trim());
    if (!targets.length || !isObj(B().data)) return;
    const next = { ...sectionValues('diagnostic_kine') };
    for (const id of targets) { next[id] = draft[id].trim(); autoDrafted.add(id); }
    markDrafted('diagnostic_kine', targets);
    session.update({ data: { ...B().data, diagnostic_kine: next } });
    saveDraftMarks();
    toast('Brouillon du diagnostic proposé — à relire', 'info');
  }

  /** Manual « Proposer un brouillon » (same behaviour as the full editor). */
  async function proposeDraft(block) {
    const sid = block.sectionId;
    let draft = {};
    try {
      const m = await synth();
      draft = sid === 'conclusion' ? { conclusion: m.draftSynthesisText(B(), ctx) || '' } : (m.draftDiagnostic(B(), ctx) || {});
    } catch (err) {
      console.error('synthesis', err);
      toast('Brouillon automatique indisponible.', 'error');
      return;
    }
    const cur = sectionValues(sid);
    const ids = DRAFT_SECTIONS[sid].filter(id => typeof draft[id] === 'string' && draft[id].trim());
    if (!ids.length) { toast('Pas assez de données saisies pour proposer un brouillon.', 'warning'); return; }
    let targets = ids.filter(id => emptyText(cur[id]));
    const conflicts = ids.filter(id => !emptyText(cur[id]) && String(cur[id]).trim() !== draft[id].trim());
    if (conflicts.length) {
      const labels = conflicts.map(id => block.full.find(f => f.id === id)?.label || id);
      const replace = await confirmDialog(
        `Ces champs sont déjà remplis :\n• ${labels.join('\n• ')}\n\nLes remplacer par le brouillon automatique ?`
        + (targets.length ? ' Les champs vides seront remplis dans tous les cas.' : ''),
        { title: 'Proposer un brouillon', okLabel: 'Remplacer', cancelLabel: targets.length ? 'Garder les miens' : 'Annuler' });
      if (replace) targets = [...targets, ...conflicts];
    }
    if (!targets.length) return;
    const next = { ...cur };
    for (const id of targets) next[id] = draft[id].trim();
    markDrafted(sid, targets);
    session.update({ data: { ...B().data, [sid]: next } });
    saveDraftMarks();
    rerenderBlock(block.id, { recompute: true });
    toast(`Brouillon proposé (${targets.length} champ${targets.length > 1 ? 's' : ''}) — à relire`, 'success');
  }

  // ---------- shortcuts ----------
  const shownFields = m => (expanded.has(m.block.id) ? m.block.full : m.block.essential)
    .filter(f => isVisible(f, sectionValues(m.block.sectionId)));

  function fillEmpty(m, type, valueOf) {
    const sid = m.block.sectionId;
    const vals = sectionValues(sid);
    const next = { ...vals };
    let n = 0;
    for (const f of shownFields(m).filter(x => x.type === type)) {
      const rows = (type === 'rom' ? f.movements : f.muscles) || [];
      const cur = isObj(next[f.id]) ? { ...next[f.id] } : {};
      for (const row of rows) {
        const v = valueOf(row);
        if (v === null || v === undefined) continue;
        const cell = { ...(cur[row.id] || {}) };
        for (const s of sidesOf(f)) {
          if (cell[s.key] === undefined || cell[s.key] === null || cell[s.key] === '') { cell[s.key] = v; n++; }
        }
        cur[row.id] = cell;
      }
      next[f.id] = cur;
    }
    if (!n) { toast('Aucune case vide à remplir.', 'info'); return; }
    session.update({ data: { ...B().data, [sid]: next } });
    rerenderBlock(m.block.id);
    toast(`${n} case${n > 1 ? 's' : ''} remplie${n > 1 ? 's' : ''} — modifiez les valeurs anormales`, 'success');
  }

  const objectifLines = () => String(sectionValues('objectifs').court_terme || '').split('\n');
  const hasObjectif = t => objectifLines().some(l => l.replace(/^\s*[•\-–]\s*/, '').trim() === t.trim());
  function toggleObjectif(m, text) {
    let lines = objectifLines();
    if (hasObjectif(text)) lines = lines.filter(l => l.replace(/^\s*[•\-–]\s*/, '').trim() !== text.trim());
    else lines = [...lines.filter(l => l.trim()), `• ${text}`];
    const value = lines.join('\n').replace(/^\n+|\n+$/g, '');
    session.setField('objectifs', 'court_terme', value);
    rerenderBlock(m.block.id);
  }

  function techniquesField(m) { return m.block.full.find(f => f.id === 'techniques'); }
  function suggestedTechniques(m) {
    const field = techniquesField(m);
    const valid = new Set((field?.options || []).map(o => o.value));
    return (m.block.suggestions?.techniques || []).filter(v => valid.has(v));
  }
  function checkTechniques(m) {
    const sugg = suggestedTechniques(m);
    const cur = Array.isArray(sectionValues('plan_traitement').techniques) ? sectionValues('plan_traitement').techniques : [];
    const next = [...cur, ...sugg.filter(v => !cur.includes(v))];
    if (next.length === cur.length) { toast('Les techniques suggérées sont déjà cochées.', 'info'); return; }
    session.setField('plan_traitement', 'techniques', next);
    rerenderBlock(m.block.id);
  }

  function shortcutBar(m) {
    const { block } = m;
    const items = [];
    const refreshers = [];
    for (const sc of block.shortcuts || []) {
      if (sc === 'aucun-drapeau' && block.full.some(f => f.id === 'rouges')) {
        const btn = h('button', { type: 'button', class: 'ba-sc ba-sc-strong', dataset: { shortcut: sc } });
        const refresh = () => {
          const cur = Array.isArray(sectionValues(block.sectionId).rouges) ? sectionValues(block.sectionId).rouges : [];
          const on = cur.length === 1 && cur[0] === 'aucun';
          const others = cur.some(v => v !== 'aucun');
          btn.textContent = on ? '✓ Aucun drapeau rouge' : others ? 'Drapeaux rouges cochés' : 'Aucun drapeau rouge';
          btn.disabled = others;
          btn.classList.toggle('is-on', on);
          btn.setAttribute('aria-pressed', String(on));
        };
        btn.addEventListener('click', () => {
          const cur = Array.isArray(sectionValues(block.sectionId).rouges) ? sectionValues(block.sectionId).rouges : [];
          if (cur.some(v => v !== 'aucun')) return;
          session.setField(block.sectionId, 'rouges', cur.includes('aucun') ? [] : ['aucun']);
          rerenderBlock(block.id);
        });
        refresh(); refreshers.push(refresh); items.push(btn);
        if (flagsCollapsed(block, { id: 'rouges' }, sectionValues(block.sectionId))) {
          items.push(h('button', { type: 'button', class: 'ba-sc ba-sc-ghost', dataset: { shortcut: 'signaler-drapeau' },
            'aria-expanded': 'false', onclick: () => { flagsOpen.add(block.id); rerenderBlock(block.id); } }, 'Signaler un drapeau rouge…'));
        }
      }
      if (sc === 'rom-normal' && shownFields(m).some(f => f.type === 'rom')) {
        items.push(h('button', { type: 'button', class: 'ba-sc', dataset: { shortcut: sc },
          title: 'Remplit les cases vides affichées avec la norme du mouvement',
          onclick: () => fillEmpty(m, 'rom', row => (typeof row.norm === 'number' ? row.norm : null)) }, 'Amplitudes normales'));
      }
      if (sc === 'mmt-5' && shownFields(m).some(f => f.type === 'mmt')) {
        items.push(h('button', { type: 'button', class: 'ba-sc', dataset: { shortcut: sc },
          title: 'Cote 5 les cases vides affichées', onclick: () => fillEmpty(m, 'mmt', () => '5') }, '5/5 partout'));
      }
      if (sc === 'techniques' && suggestedTechniques(m).length) {
        items.push(h('button', { type: 'button', class: 'ba-sc', dataset: { shortcut: sc }, onclick: () => checkTechniques(m) },
          `Cocher les techniques suggérées (${suggestedTechniques(m).length})`));
      }
    }
    const bar = items.length ? h('div', { class: 'ba-shortcuts' }, items) : null;
    let objectifs = null;
    if ((block.shortcuts || []).includes('objectifs') && block.suggestions?.objectifs?.length
      && block.full.some(f => f.id === 'court_terme')) {
      const chips = block.suggestions.objectifs.map(text => {
        const btn = h('button', { type: 'button', class: 'chip f-chip ba-sugg', dataset: { shortcut: 'objectifs' },
          onclick: () => toggleObjectif(m, text) }, text);
        const refresh = () => { const on = hasObjectif(text); btn.classList.toggle('is-on', on); btn.setAttribute('aria-pressed', String(on)); };
        refresh(); refreshers.push(refresh);
        return btn;
      });
      objectifs = h('div', { class: 'ba-sugg-wrap' },
        h('div', { class: 'ba-sugg-title' }, 'Objectifs suggérés — un toucher ajoute ou retire la ligne'),
        h('div', { class: 'f-chips' }, chips));
    }
    m.refreshShortcuts = () => refreshers.forEach(fn => fn());
    return [bar, objectifs];
  }

  function highlightSuggestions(m) {
    const field = techniquesField(m);
    if (!field) return;
    const sugg = new Set(suggestedTechniques(m));
    const labels = new Set((field.options || []).filter(o => sugg.has(o.value)).map(o => o.label));
    const el = m.fieldsWrap.querySelector('[data-field-id="techniques"]');
    el?.querySelectorAll('button.f-chip').forEach(b => {
      if (labels.has(b.textContent)) { b.classList.add('ba-suggested'); b.title = 'Technique suggérée pour ce profil'; }
    });
  }

  // ---------- blocks ----------
  function draftBar(block) {
    const n = drafted[block.sectionId]?.size || 0;
    return h('div', { class: `be-draft${n ? ' has-draft' : ''}` },
      h('button', { type: 'button', class: 'btn btn-sm be-draft-btn', onclick: () => proposeDraft(block) },
        h('span', { 'aria-hidden': 'true' }, '✎'), 'Proposer un brouillon'),
      h('span', { class: 'be-draft-hint' }, n
        ? 'Brouillon automatique — à relire et compléter.'
        : 'Rédigé à partir des données saisies ; ne remplit que les champs vides.'));
  }

  function previousButton(block) {
    const prev = session.previousBilan();
    const prevVals = prev?.data?.[block.sectionId];
    if (!isObj(prevVals)) return null;
    const ids = block.full.map(f => f.id).filter(id => isFilled(block.full.find(f => f.id === id), prevVals[id]));
    if (!ids.length) return null;
    return h('button', { type: 'button', class: 'btn btn-ghost be-prev-btn ba-prev-btn',
      title: `Reprendre les valeurs du bilan du ${formatDateFR(prev.date)}`,
      onclick: async () => {
        const cur = sectionValues(block.sectionId);
        const has = ids.some(id => isFilled(block.full.find(f => f.id === id), cur[id]));
        const msg = `Reprendre les valeurs du bilan du ${formatDateFR(prev.date)} pour « ${block.title} » ?`
          + (has ? '\nLes valeurs actuelles de ce bloc seront remplacées.' : '');
        if (!await confirmDialog(msg, { title: 'Bilan précédent', okLabel: 'Reprendre' })) return;
        const next = { ...cur };
        for (const id of ids) next[id] = clone(prevVals[id]);
        if (!isObj(B().data)) return;
        session.update({ data: { ...B().data, [block.sectionId]: next } });
        rerenderBlock(block.id, { recompute: true });
      } }, `↺ Reprendre (${formatDateFR(prev.date)})`);
  }

  function applyVisibility(sid) {
    const vals = sectionValues(sid);
    for (const m of mounted) {
      if (m.block.sectionId !== sid) continue;
      for (const it of m.items) it.el.hidden = !isVisible(it.field, vals);
    }
  }

  function renderFields(m) {
    const { block } = m;
    const sid = block.sectionId;
    const vals = sectionValues(sid);
    const fields = (expanded.has(block.id) ? block.full : block.essential).filter(f => !flagsCollapsed(block, f, vals));
    const controllers = new Set(sectionFieldsShowIf(block));
    m.items = fields.map(field => {
      const el = renderField(field, vals[field.id], (v) => {
        session.setField(sid, field.id, v);
        if (drafted[sid]?.delete(field.id)) {
          saveDraftMarks();
          el.classList.remove('is-draft');
          el.querySelector('.be-draft-tag')?.remove();
          if (!drafted[sid].size) m.card.querySelector('.be-draft')?.replaceWith(draftBar(block));
        }
        if (controllers.has(field.id)) applyVisibility(sid);
        m.refreshShortcuts?.();
      }, ctx);
      if (drafted[sid]?.has(field.id)) {
        el.classList.add('is-draft');
        el.querySelector('.f-label-row')?.append(h('span', { class: 'be-draft-tag' }, 'Brouillon auto — à relire'));
      }
      return { field, el };
    });
    m.fieldsWrap.replaceChildren(...m.items.map(it => it.el));
    if (!m.items.length && !m.card?.querySelector('.ba-shortcuts')) {
      m.fieldsWrap.append(h('p', { class: 'ba-hint ba-empty' }, 'Rien d’essentiel ici : touchez « Plus d’éléments » si besoin.'));
    }
    for (const it of m.items) it.el.hidden = !isVisible(it.field, vals);
    if (m.objectifs) {
      const target = m.fieldsWrap.querySelector('[data-field-id="court_terme"]');
      if (target) target.before(m.objectifs); else m.fieldsWrap.append(m.objectifs);
    }
    highlightSuggestions(m);
  }
  /** With the « Aucun drapeau rouge » shortcut, the checklist stays folded until a flag must be reported. */
  function flagsCollapsed(block, field, vals) {
    if (field.id !== 'rouges' || !(block.shortcuts || []).includes('aucun-drapeau') || flagsOpen.has(block.id)) return false;
    const cur = Array.isArray(vals.rouges) ? vals.rouges : [];
    return !cur.some(v => v !== 'aucun');
  }
  function sectionFieldsShowIf(block) {
    return block.full.map(f => f.showIf?.field).filter(Boolean);
  }

  function moreCount(block) {
    const ess = new Set(block.essential.map(f => f.id));
    const extraFields = block.full.filter(f => !ess.has(f.id)).length;
    return { extraFields, extraSubs: block.full.some(f => {
      const e = block.essential.find(x => x.id === f.id);
      const key = { rom: 'movements', mmt: 'muscles', tests: 'tests' }[f.type];
      return e && key && (f[key] || []).length > (e[key] || []).length;
    }) };
  }

  function renderBlock(block, { compact = false } = {}) {
    const m = { block, items: [], compact };
    const open = expanded.has(block.id);
    const { extraFields, extraSubs } = moreCount(block);
    m.fieldsWrap = h('div', { class: 'f-section ba-fields', dataset: { sectionId: block.sectionId } });
    const [bar, objectifs] = shortcutBar(m);
    const hasMore = typeof block.hasMore === 'boolean' ? block.hasMore : !!(extraFields || extraSubs);
    const moreBtn = (hasMore || open) ? h('button', {
      type: 'button', class: `btn ba-more${open ? ' is-open' : ''}`, 'aria-expanded': String(open),
      onclick: () => {
        if (expanded.has(block.id)) expanded.delete(block.id); else expanded.add(block.id);
        rerenderBlock(block.id, { recompute: true, focusMore: true });
      },
    }, open ? '− Moins' : `+ Plus d'éléments${extraFields ? ` (${extraFields})` : ''}`) : null;
    const titleId = 'ba-t-' + block.id.replace(/[^\w-]/g, '_');
    const kindLabel = { 'deja-saisi': 'Hors de l’orientation actuelle — données conservées', 'module-ajoute': 'Module ajouté au bilan' }[block.kind];
    m.card = h('section', { class: `card ba-block${compact ? ' ba-compact' : ''}${open ? ' is-open' : ''}${block.kind ? ` ba-kind-${block.kind}` : ''}`,
      dataset: { blockId: block.id, sectionId: block.sectionId, ...(block.kind ? { kind: block.kind } : {}) },
      'aria-labelledby': titleId },
    h('div', { class: 'ba-block-head' },
      h('h3', { class: 'ba-block-title', id: titleId }, block.title,
        kindLabel ? h('span', { class: 'ba-kind' }, kindLabel) : null),
      previousButton(block)),
    bar,
    DRAFT_SECTIONS[block.sectionId] ? draftBar(block) : null,
    m.fieldsWrap, moreBtn);
    m.objectifs = objectifs;
    mounted.push(m);
    renderFields(m);
    return m.card;
  }

  function rerenderBlock(blockId, { recompute = false, focusMore = false } = {}) {
    const old = mounted.find(m => m.block.id === blockId);
    if (!old) return;
    let block = old.block;
    if (recompute) {
      plan = safePlan();
      block = plan.steps[stepIdx]?.blocks.find(b => b.id === blockId);
      if (!block) { renderStep({ keepScroll: true }); return; }
    }
    mounted = mounted.filter(m => m !== old);
    const card = renderBlock(block, { compact: old.compact });
    old.card.replaceWith(card);
    if (focusMore) card.querySelector('.ba-more')?.focus({ preventScroll: true });
  }

  // ---------- steps ----------
  function safePlan() {
    try {
      const p = buildStepPlan(B(), { patient });
      // The resolver may add the modules of the orientation: store them, otherwise their sections are not printed.
      const cur = Array.isArray(B().modules) ? B().modules : [];
      if (Array.isArray(p.modules) && (p.modules.length !== cur.length || p.modules.some(m => !cur.includes(m)))) {
        session.update({ modules: [...p.modules] });
      }
      return p;
    } catch (e) {
      console.error('buildStepPlan', e);
      return { steps: STEPS.map(s => ({ id: s.id, title: s.title, blocks: [] })), breadcrumb: [], profile: null };
    }
  }

  function bilanCard() {
    const typeSelect = h('select', { class: 'f-input be-type', 'aria-label': 'Type de bilan',
      onchange: (e) => { session.update({ type: e.target.value }); renderStep({ keepScroll: true }); } },
    Object.entries(BILAN_TYPES).map(([v, l]) => h('option', { value: v }, l)));
    typeSelect.value = B().type;
    const dateInput = h('input', { type: 'date', class: 'f-input be-date', 'aria-label': 'Date du bilan', value: B().date || '',
      onchange: (e) => {
        if (!e.target.value) { // QA-010: the date is mandatory
          e.target.value = B().date || '';
          toast('La date du bilan est obligatoire.', 'warning');
          return;
        }
        session.update({ date: e.target.value }); refreshAge();
      } });
    return h('div', { class: 'ba-bilan-row' }, typeSelect, dateInput);
  }

  function compareToggle() {
    const o = orientation();
    if (!ARTICULATIONS[o.articulation]?.bilateral || (o.cote !== 'g' && o.cote !== 'd')) return null;
    const on = !!o.comparer;
    return h('button', { type: 'button', class: `ba-switch${on ? ' is-on' : ''}`, role: 'switch', 'aria-checked': String(on),
      onclick: () => { session.update({ orientation: { ...o, comparer: !on } }); renderStep({ keepScroll: true }); } },
    h('span', { class: 'ba-switch-track', 'aria-hidden': 'true' }, h('span', { class: 'ba-switch-thumb' })),
    h('span', {}, `Comparer au côté sain (${o.cote === 'd' ? 'G' : 'D'})`));
  }

  const stepWrap = h('div', { class: 'ba-step-wrap' });
  const nextBtn = h('button', { type: 'button', class: 'btn btn-primary ba-footer-next' });
  function renderStep({ keepScroll = false } = {}) {
    plan = safePlan();
    mounted = [];
    const step = plan.steps[stepIdx] || { id: STEPS[stepIdx].id, title: STEPS[stepIdx].title, blocks: [] };
    const last = stepIdx === STEPS.length - 1;
    const nextStep = STEPS[stepIdx + 1];
    // QA-103 / QA-107 : les blocs sans élément essentiel (complémentaires, sections vides d'un module hors
    // orientation) sont regroupés en fin d'étape sous forme compacte, sans masquer aucune donnée.
    const isMinor = b => !b.essential.length && !b.shortcuts?.length && !DRAFT_SECTIONS[b.sectionId];
    const main = step.blocks.filter(b => !isMinor(b));
    const minor = step.blocks.filter(isMinor);
    const blocks = h('div', { class: 'ba-blocks' }, main.map(b => renderBlock(b)),
      minor.length ? h('div', { class: 'ba-minor' },
        h('h3', { class: 'ba-minor-title' }, 'Compléments facultatifs'),
        minor.map(b => renderBlock(b, { compact: true }))) : null);
    stepWrap.replaceChildren(...[
      breadcrumb(),
      h('h2', { class: 'ba-step-title' }, h('span', { class: 'ba-step-title-num', 'aria-hidden': 'true' }, NUM[stepIdx]), ' ', step.title),
      stepIdx === 0 ? bilanCard() : null,
      stepIdx === 0 ? picker() : null,
      step.id === 'examen' ? compareToggle() : null,
      blocks,
      h('div', { class: 'ba-step-end' },
        last
          ? [h('button', { type: 'button', class: 'btn btn-primary btn-block ba-end-pdf', onclick: pdf }, 'Générer le PDF'),
            h('button', { type: 'button', class: 'btn btn-block ba-end-status', onclick: () => { statusBtn.click(); renderStep({ keepScroll: true }); } },
              B().status === 'termine' ? '↺ Rouvrir le bilan' : '✓ Marquer le bilan comme terminé'),
            h('button', { type: 'button', class: 'btn btn-block ba-end-full', onclick: fullView }, 'Relire en vue complète')]
          : h('button', { type: 'button', class: 'btn btn-primary btn-block ba-next', onclick: () => goToStep(stepIdx + 1) },
            `Étape suivante : ${nextStep.title} ›`)),
    ].filter(Boolean));
    nextBtn.hidden = last;
    statusBtn.hidden = !last;
    if (!last) {
      nextBtn.textContent = 'Suivant ›';
      nextBtn.setAttribute('aria-label', `Étape suivante : ${nextStep.title}`);
      nextBtn.onclick = () => goToStep(stepIdx + 1);
    }
    refreshStepper();
    lastAlertKey = '';
    refreshAlerts();
    if (!keepScroll) window.scrollTo(0, 0);
  }

  async function goToStep(i, { focusPicker = false } = {}) {
    stepIdx = Math.min(Math.max(i, 0), STEPS.length - 1);
    storage.set(stepKey, String(stepIdx));
    prefill();
    plan = safePlan();
    if (STEPS[stepIdx].id === 'synthese') await autoDraftDiagnostic();
    renderStep();
    if (focusPicker) requestAnimationFrame(() => root.querySelector('.ba-pick')?.scrollIntoView({ block: 'center' }));
    else stepButtons[stepIdx]?.focus({ preventScroll: true });
  }

  // ---------- footer ----------
  const nbExercises = B().programme?.items?.length || 0;
  const footer = h('footer', { class: 'be-footer ba-footer' },
    h('button', { type: 'button', class: 'btn be-prog-btn', onclick: openProgramme,
      'aria-label': `Programme d'exercices (${nbExercises} exercice${nbExercises > 1 ? 's' : ''})` },
    h('span', { class: 'be-prog-label' }, 'Programme'),
    h('span', { class: `be-count${nbExercises ? ' is-some' : ''}` }, String(nbExercises))),
    h('button', { type: 'button', class: 'btn ba-footer-pdf', 'aria-label': 'Générer le PDF du bilan', onclick: pdf }, 'PDF'),
    statusBtn, nextBtn);

  const root = h('div', { class: 'ba-root' }, header,
    h('main', { class: 'be-main ba-main' }, alertBanner, stepWrap), footer);

  refreshStatus();
  prefill();
  plan = safePlan();
  if (STEPS[stepIdx].id === 'synthese') await autoDraftDiagnostic();
  renderStep();
  container.replaceChildren(root);
  if (session.persistRecovered()) toast('Saisie non enregistrée récupérée.', 'info');
  loadOptional('../automation/alerts.js').then(m => { alertsMod = m; if (session.alive) { lastAlertKey = ''; refreshAlerts(); } });
}
