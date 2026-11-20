// Programme d'exercices — éditeur (#/programme/:bilanId).
// Suggestions automatiques + bibliothèque + exercices personnalisés, sauvegarde auto dans bilan.programme.
import { h, uid, ageFromBirthdate, formatDateFR, BILAN_TYPES } from '../utils.js';
import { getBilan, getPatient, getBilans, saveBilan } from '../db.js';
import { MODULES } from '../schema/index.js';
import { topbar, toast, confirmDialog, openSheet, field } from './screens/common.js';
import { previousBilansOf } from './screens/pdf.js';
import { writeDraft, clearDraft, takeNewerDraft } from './screens/common.js';

const SAVE_DELAY = 600;
const LEVELS = { 1: 'Débutant', 2: 'Intermédiaire', 3: 'Avancé' };
const SIDES = [['', '—'], ['G', 'Gauche'], ['D', 'Droite'], ['bilateral', 'Les deux côtés']];
const FREQ_PRESETS = ['Tous les jours', '5 jours sur 7', '1 jour sur 2', '3 fois par semaine'];
const DOSAGE_FIELDS = [
  { key: 'sets', label: 'Séries', max: 50 },
  { key: 'reps', label: 'Répétitions', max: 500 },
  { key: 'holdSec', label: 'Maintien (s)', max: 3600 },
  { key: 'durationMin', label: 'Durée (min)', max: 600 },
  { key: 'perDay', label: 'Fois / jour', max: 24 },
];
const DOSAGE_KEYS = ['sets', 'reps', 'holdSec', 'durationMin', 'restSec', 'perDay', 'perWeek'];

/** Dynamic import that never throws (modules written by other agents may be missing). */
async function loadOptional(path) {
  try { return await import(path); } catch (err) { console.warn('Module indisponible :', path, err); return null; }
}

const clone = v => (typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)));
const fold = s => String(s || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const lines = s => String(s || '').split('\n').map(l => l.trim()).filter(Boolean);

function parseNum(raw) {
  const s = String(raw ?? '').trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

function cleanDosage(d) {
  const out = {};
  for (const k of DOSAGE_KEYS) {
    const v = d?.[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  }
  if (['G', 'D', 'bilateral'].includes(d?.side)) out.side = d.side;
  return out;
}

function normalizeProgramme(p) {
  const src = p && typeof p === 'object' ? p : {};
  const items = (Array.isArray(src.items) ? src.items : []).filter(Boolean).map(it => {
    const item = { exerciseId: it.exerciseId || null, dosage: cleanDosage(it.dosage), note: it.note || '' };
    if (!item.exerciseId) {
      item.custom = {
        title: it.custom?.title || '',
        instructions: Array.isArray(it.custom?.instructions) ? [...it.custom.instructions] : [],
        precautions: Array.isArray(it.custom?.precautions) ? [...it.custom.precautions] : [],
      };
    }
    return item;
  });
  const weeks = Number(src.dureeSemaines);
  return {
    items,
    conseils: src.conseils || '',
    frequence: src.frequence || '',
    dureeSemaines: src.dureeSemaines !== null && src.dureeSemaines !== '' && Number.isFinite(weeks) ? weeks : null,
    updatedAt: src.updatedAt || null,
  };
}

/** Exact storage format of the contract (docs/ARCHITECTURE.md, V1). */
function serialize(prog) {
  return {
    items: prog.items.map(it => {
      const out = { exerciseId: it.exerciseId || null };
      if (!it.exerciseId) {
        out.custom = { title: (it.custom?.title || '').trim(), instructions: [...(it.custom?.instructions || [])] };
        if (it.custom?.precautions?.length) out.custom.precautions = [...it.custom.precautions];
      }
      out.dosage = cleanDosage(it.dosage);
      if (it.note && it.note.trim()) out.note = it.note.trim();
      return out;
    }),
    conseils: prog.conseils || '',
    frequence: prog.frequence || '',
    dureeSemaines: prog.dureeSemaines ?? null,
    updatedAt: new Date().toISOString(),
  };
}

export function formatDosage(d = {}) {
  const parts = [];
  if (d.sets && d.reps) parts.push(`${d.sets} × ${d.reps}`);
  else if (d.sets) parts.push(`${d.sets} série${d.sets > 1 ? 's' : ''}`);
  else if (d.reps) parts.push(`${d.reps} répétitions`);
  if (d.holdSec) parts.push(`tenir ${d.holdSec} s`);
  if (d.durationMin) parts.push(`${d.durationMin} min`);
  if (d.perDay) parts.push(`${d.perDay}×/jour`);
  if (d.perWeek) parts.push(`${d.perWeek}×/semaine`);
  if (d.side) parts.push(d.side === 'bilateral' ? 'des deux côtés' : d.side === 'G' ? 'côté gauche' : 'côté droit');
  return parts.join(' · ');
}

export async function renderProgrammeEditor(container, { bilanId, onExit, onPdf } = {}) {
  container.replaceChildren(h('div', { class: 'be-loading' }, 'Chargement du programme…'));

  let bilan = null, patient = null, allBilans = [];
  try {
    bilan = await getBilan(bilanId);
    if (bilan) {
      [patient, allBilans] = await Promise.all([getPatient(bilan.patientId), getBilans(bilan.patientId).catch(() => [])]);
    }
  } catch (e) { console.error(e); }
  if (!bilan) {
    container.replaceChildren(topbar({ title: "Programme d'exercices", back: () => onExit && onExit() }),
      h('main', { class: 'screen' }, h('div', { class: 'empty-state' },
        h('p', {}, 'Bilan introuvable.'),
        h('button', { type: 'button', class: 'btn btn-primary', onclick: () => onExit && onExit() }, 'Retour'))));
    return;
  }
  patient = patient || { nom: '', prenom: '', dateNaissance: '' };
  const ctx = { patient, ageAns: ageFromBirthdate(patient.dateNaissance, bilan.date || undefined), bilan };
  const draftKey = 'programme:' + bilanId;
  const recovered = takeNewerDraft(draftKey, bilan.programme?.updatedAt || bilan.updatedAt);
  const prog = normalizeProgramme(recovered || bilan.programme);
  const activeModules = Array.isArray(bilan.modules) ? bilan.modules : [];

  // ---------- optional modules (library + suggestions) ----------
  const [libMod, suggestMod] = await Promise.all([
    loadOptional('../exercises/library.js'), loadOptional('../exercises/suggest.js'),
  ]);
  const EXERCISES = Array.isArray(libMod?.EXERCISES) ? libMod.EXERCISES : null;
  const CATS = libMod?.EXERCISE_CATEGORIES || {};
  const exById = new Map((EXERCISES || []).map(e => [e.id, e]));
  const getEx = id => exById.get(id) || (typeof libMod?.getExercise === 'function' ? libMod.getExercise(id) : null) || null;

  let suggestions = null; // null = unavailable
  if (typeof suggestMod?.suggestExercises === 'function') {
    try {
      const res = await suggestMod.suggestExercises(bilan, ctx, { max: 8 });
      suggestions = (Array.isArray(res) ? res : []).filter(s => s && s.exerciseId);
    } catch (err) { console.error('suggestExercises', err); }
  }

  const prevWithProg = previousBilansOf(bilan, allBilans || [])
    .filter(b => b.programme?.items?.length)
    .sort((a, b) => `${a.date}|${a.createdAt}`.localeCompare(`${b.date}|${b.createdAt}`))
    .pop() || null;

  // ---------- autosave ----------
  let dirty = false, timer = null, chain = Promise.resolve(), alive = true, inFlight = 0;
  const saveStatus = h('span', { class: 'save-status pe-save', 'aria-live': 'polite' });
  const setSaveStatus = state => {
    saveStatus.dataset.state = state;
    saveStatus.textContent = { saved: 'Enregistré ✓', pending: 'Modifié…', saving: 'Enregistrement…', error: 'Erreur d’enregistrement' }[state];
  };
  setSaveStatus('saved');

  function persist() {
    dirty = false;
    const snapshot = serialize(prog);
    setSaveStatus('saving');
    inFlight++;
    // Re-read the bilan so that only `programme` is written (the bilan editor owns the rest).
    chain = chain.then(async () => {
      const cur = (await getBilan(bilanId)) || bilan;
      bilan = await saveBilan({ ...cur, programme: snapshot });
      inFlight--;
      prog.updatedAt = snapshot.updatedAt;
      if (!dirty && !timer) { setSaveStatus('saved'); if (!inFlight) clearDraft(draftKey); }
    }).catch(err => {
      inFlight--;
      console.error('saveBilan (programme)', err);
      dirty = true;
      setSaveStatus('error');
    });
    return chain;
  }
  function scheduleSave() {
    dirty = true;
    setSaveStatus('pending');
    clearTimeout(timer);
    timer = setTimeout(() => { timer = null; persist(); }, SAVE_DELAY);
  }
  async function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (dirty) persist();
    await chain;
  }
  const saveDraftNow = () => { if (dirty || timer || inFlight) writeDraft(draftKey, serialize(prog)); };
  const onVisibility = () => { if (!root.isConnected) return cleanup(); if (document.visibilityState === 'hidden') { saveDraftNow(); flush(); } };
  const onLeave = e => { if (e?.type === 'pagehide') saveDraftNow(); flush(); if (!root.isConnected) cleanup(); };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onLeave);
  window.addEventListener('hashchange', onLeave);
  function cleanup() {
    if (!alive) return;
    alive = false;
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onLeave);
    window.removeEventListener('hashchange', onLeave);
  }
  async function exit() { await flush(); cleanup(); onExit && onExit(); }
  async function pdf() {
    await flush();
    if (!prog.items.length) { toast('Ajoutez au moins un exercice au programme.', 'warning'); return; }
    onPdf && onPdf(bilanId);
  }

  // ---------- helpers ----------
  const levelLabel = l => (LEVELS[l] ? `Niveau ${l}` : '');
  const catLabel = c => CATS[c] || c || '';
  const modLabel = id => (id === 'general' ? 'Général' : MODULES.find(m => m.id === id)?.title || id);
  const inProgramme = id => prog.items.some(it => it.exerciseId === id);

  function itemInfo(item) {
    if (!item.exerciseId) {
      return { title: item.custom?.title || 'Exercice personnalisé', meta: 'Exercice personnalisé', custom: true,
        instructions: item.custom?.instructions || [], precautions: item.custom?.precautions || [] };
    }
    const ex = getEx(item.exerciseId);
    if (!ex) return { title: item.exerciseId, meta: EXERCISES ? 'Exercice introuvable dans la bibliothèque' : 'Bibliothèque indisponible', missing: true, instructions: [], precautions: [] };
    return { ...ex, meta: [catLabel(ex.category), levelLabel(ex.level)].filter(Boolean).join(' · ') };
  }

  function addExercise(id, dosage) {
    if (inProgramme(id)) return false;
    const ex = getEx(id);
    prog.items.push({ exerciseId: id, dosage: cleanDosage(clone(dosage || ex?.dosage || {})), note: '' });
    return true;
  }
  function addSuggestions(list) {
    let n = 0;
    for (const s of list) if (addExercise(s.exerciseId, s.dosage)) n++;
    if (n) { scheduleSave(); renderAll(); }
    return n;
  }

  // ---------- start card (empty programme) ----------
  const startHost = h('div');
  function renderStart() {
    if (prog.items.length) { startHost.replaceChildren(); return; }
    const pending = (suggestions || []).filter(s => !inProgramme(s.exerciseId));
    startHost.replaceChildren(h('section', { class: 'card pe-start' },
      h('h2', { class: 'card-title' }, 'Composer le programme'),
      h('p', { class: 'muted small' }, pending.length
        ? `${pending.length} exercice${pending.length > 1 ? 's sont proposés' : ' est proposé'} d'après le bilan. Vous pourrez ensuite ajuster, retirer ou compléter.`
        : 'Ajoutez des exercices depuis la bibliothèque ou créez un exercice personnalisé.'),
      h('div', { class: 'pe-start-actions' },
        pending.length ? h('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => {
          suggOpen = false;
          const n = addSuggestions(pending);
          toast(`${n} exercice${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''}`, 'success');
        } }, `Démarrer avec les ${pending.length} suggestion${pending.length > 1 ? 's' : ''}`) : null,
        prevWithProg ? h('button', { type: 'button', class: `btn btn-block pe-reuse${pending.length ? '' : ' btn-primary'}`, onclick: reusePrevious },
          h('span', {}, 'Reprendre le programme précédent'),
          h('span', { class: 'pe-reuse-sub' }, `${BILAN_TYPES[prevWithProg.type] || 'Bilan'} du ${formatDateFR(prevWithProg.date)} · `
            + `${prevWithProg.programme.items.length} exercice${prevWithProg.programme.items.length > 1 ? 's' : ''}`)) : null,
        !pending.length ? h('button', { type: 'button', class: `btn btn-block${prevWithProg ? '' : ' btn-primary'}`, onclick: openLibrary }, 'Parcourir la bibliothèque') : null)));
  }
  function reusePrevious() {
    const p = normalizeProgramme(clone(prevWithProg.programme));
    prog.items = p.items;
    if (!prog.frequence) prog.frequence = p.frequence;
    if (prog.dureeSemaines === null) prog.dureeSemaines = p.dureeSemaines;
    if (!prog.conseils) prog.conseils = p.conseils;
    scheduleSave();
    renderAll();
    renderGeneral();
    toast('Programme du bilan précédent repris', 'success');
  }

  // ---------- suggestions ----------
  const suggHost = h('div');
  let suggOpen = prog.items.length === 0;
  function renderSuggestions() {
    if (suggestions === null) {
      suggHost.replaceChildren(h('section', { class: 'card card-note pe-unavailable' },
        h('p', { class: 'muted small' }, 'Suggestions indisponibles. Ajoutez les exercices depuis la bibliothèque.')));
      return;
    }
    const pending = suggestions.filter(s => !inProgramme(s.exerciseId));
    const count = h('span', { class: 'be-count' + (pending.length ? ' is-some' : '') },
      suggestions.length ? (pending.length ? `${pending.length} à ajouter` : 'toutes ajoutées') : '');
    const head = h('button', { type: 'button', class: 'be-section-head', 'aria-expanded': String(suggOpen),
      onclick: () => { suggOpen = !suggOpen; renderSuggestions(); } },
      h('span', { class: 'be-section-title' }, 'Suggestions'), count, h('span', { class: 'f-chevron', 'aria-hidden': 'true' }, '▾'));
    let body = null;
    if (suggOpen) {
      body = h('div', { class: 'be-section-body pe-sugg-body' },
        !suggestions.length
          ? h('p', { class: 'muted small' }, 'Aucune suggestion : renseignez les modules et les déficits du bilan (amplitudes, force, équilibre, scores).')
          : [
              h('p', { class: 'pe-hint' }, "Proposées d'après les modules, l'âge et les déficits relevés. À valider par vos soins."),
              h('ul', { class: 'pe-sugg-list' }, suggestions.map(s => {
                const ex = getEx(s.exerciseId);
                const added = inProgramme(s.exerciseId);
                return h('li', { class: `pe-sugg${added ? ' is-added' : ''}` },
                  h('div', { class: 'pe-sugg-main' },
                    h('div', { class: 'pe-sugg-title' }, ex?.title || s.exerciseId),
                    h('div', { class: 'pe-meta' }, [ex ? catLabel(ex.category) : '', ex ? levelLabel(ex.level) : '', formatDosage(s.dosage || ex?.dosage)].filter(Boolean).join(' · ')),
                    s.reasons?.length ? h('ul', { class: 'pe-reasons' }, s.reasons.map(r => h('li', {}, r))) : null),
                  added
                    ? h('span', { class: 'chip chip-sm chip-success pe-added' }, '✓ Ajouté')
                    : h('button', { type: 'button', class: 'btn btn-sm pe-add-btn', 'aria-label': `Ajouter ${ex?.title || s.exerciseId}`,
                        onclick: () => { addExercise(s.exerciseId, s.dosage); scheduleSave(); renderAll(); } }, '+ Ajouter'),
                  added ? null : (s.warnings?.length
                    ? proWarning([], s.warnings, { compact: true })
                    : proWarning(ex?.contraindications, [], { compact: true })));
              })),
              pending.length > 1 ? h('button', { type: 'button', class: 'btn btn-block pe-add-all', onclick: () => {
                const n = addSuggestions(pending);
                toast(`${n} exercices ajoutés`, 'success');
              } }, `Ajouter toutes les suggestions (${pending.length})`) : null,
            ]);
    }
    suggHost.replaceChildren(h('section', { class: `card be-section pe-sugg-card${suggOpen ? ' is-open' : ''}` }, head, body));
  }

  // ---------- programme items ----------
  const progHost = h('div');
  const expanded = new Set(); // item objects whose details are open

  function numberCell(item, f, title) {
    const id = 'pe-' + uid();
    const input = h('input', {
      type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'next', id,
      class: 'input pe-num', value: item.dosage[f.key] ?? '', placeholder: '—',
      'aria-label': `${f.label} — ${title}`,
      oninput: e => {
        const n = parseNum(e.target.value);
        const bad = Number.isNaN(n) || (n !== null && n > f.max);
        input.classList.toggle('is-invalid', bad);
        if (bad) return;
        if (n === null) delete item.dosage[f.key]; else item.dosage[f.key] = n;
        scheduleSave();
      },
    });
    return h('div', { class: 'pe-dose-cell' }, h('label', { class: 'pe-dose-label', for: id }, f.label), input);
  }

  function dosageEditor(item, title) {
    const id = 'pe-' + uid();
    const side = h('select', { class: 'input pe-side', id, 'aria-label': `Côté — ${title}`, onchange: e => {
      if (e.target.value) item.dosage.side = e.target.value; else delete item.dosage.side;
      scheduleSave();
    } }, SIDES.map(([v, l]) => h('option', { value: v }, l)));
    side.value = item.dosage.side || '';
    return h('div', { class: 'pe-dosage' },
      DOSAGE_FIELDS.map(f => numberCell(item, f, title)),
      h('div', { class: 'pe-dose-cell' }, h('label', { class: 'pe-dose-label', for: id }, 'Côté'), side));
  }

  function autoGrow(ta) {
    const grow = () => { ta.style.height = 'auto'; if (ta.scrollHeight) ta.style.height = ta.scrollHeight + 2 + 'px'; };
    ta.addEventListener('input', grow);
    requestAnimationFrame(grow);
    return ta;
  }

  function textList(title, arr, cls = '') {
    return arr?.length ? h('div', { class: `pe-detail ${cls}` }, h('div', { class: 'pe-detail-title' }, title),
      h(cls === 'pe-steps' ? 'ol' : 'ul', {}, arr.map(t => h('li', {}, t)))) : null;
  }

  function variantsBlock(v) {
    if (!v || (!v.easier && !v.harder)) return null;
    return h('div', { class: 'pe-detail pe-variants' }, h('div', { class: 'pe-detail-title' }, 'Variantes'),
      v.easier ? h('p', {}, h('span', { class: 'pe-var-tag pe-var-easy' }, 'Plus facile'), ' ', v.easier) : null,
      v.harder ? h('p', {}, h('span', { class: 'pe-var-tag pe-var-hard' }, 'Plus difficile'), ' ', v.harder) : null);
  }
  // Practitioner-only warning (contre-indications, avertissements de suggestion) — never printed.
  function proWarning(contra, warnings, { compact = false } = {}) {
    const ci = (contra || []).filter(Boolean);
    const w = (warnings || []).filter(Boolean);
    if (!ci.length && !w.length) return null;
    return h('div', { class: `pe-pro-warn${compact ? ' is-compact' : ''}` },
      h('div', { class: 'pe-detail-title' }, h('span', { 'aria-hidden': 'true' }, '⚠ '),
        compact ? 'À vérifier — praticien, non imprimé' : 'Contre-indications — praticien, non imprimé'),
      h('ul', {},
        w.map(t => h('li', { class: 'pe-warn-item' }, t)),
        ci.map(t => h('li', {}, compact ? 'CI : ' : '', t))));
  }

  function detailsPanel(item, info, titleEl) {
    if (info.custom) {
      const t = h('input', { class: 'input', type: 'text', value: item.custom.title, placeholder: "Nom de l'exercice", oninput: e => {
        item.custom.title = e.target.value; titleEl.textContent = e.target.value || 'Exercice personnalisé'; scheduleSave();
      } });
      const ins = autoGrow(h('textarea', { class: 'input pe-ta', rows: 3, placeholder: 'Une consigne par ligne', oninput: e => {
        item.custom.instructions = lines(e.target.value); scheduleSave();
      } }));
      ins.value = item.custom.instructions.join('\n');
      const pre = autoGrow(h('textarea', { class: 'input pe-ta', rows: 2, placeholder: 'Une précaution par ligne (facultatif)', oninput: e => {
        item.custom.precautions = lines(e.target.value); scheduleSave();
      } }));
      pre.value = (item.custom.precautions || []).join('\n');
      return h('div', { class: 'pe-details' }, field('Titre', t), field('Consignes', ins, 'Une consigne par ligne'), field('Précautions', pre));
    }
    if (info.missing) return h('div', { class: 'pe-details' }, h('p', { class: 'muted small' }, 'Détails indisponibles pour cet exercice.'));
    return h('div', { class: 'pe-details' },
      info.objective ? h('p', { class: 'pe-objective' }, info.objective) : null,
      info.position ? h('div', { class: 'pe-detail' }, h('div', { class: 'pe-detail-title' }, 'Position de départ'), h('p', {}, info.position)) : null,
      textList('Consignes', info.instructions, 'pe-steps'),
      textList('Précautions', info.precautions, 'pe-precautions'),
      variantsBlock(info.variants),
      proWarning(info.contraindications));
  }

  function move(index, delta, focusSel) {
    const j = index + delta;
    if (j < 0 || j >= prog.items.length) return;
    const [it] = prog.items.splice(index, 1);
    prog.items.splice(j, 0, it);
    scheduleSave();
    renderProgramme();
    const target = progHost.querySelectorAll('.pe-item')[j]?.querySelector(focusSel);
    if (target && !target.disabled) target.focus({ preventScroll: false });
  }

  async function remove(index) {
    const item = prog.items[index];
    const info = itemInfo(item);
    if ((item.note && item.note.trim()) || (info.custom && item.custom.instructions.length)) {
      if (!await confirmDialog(`Retirer « ${info.title} » du programme ? La consigne saisie sera perdue.`,
        { title: "Retirer l'exercice", okLabel: 'Retirer', danger: true })) return;
    }
    prog.items.splice(index, 1);
    expanded.delete(item);
    scheduleSave();
    renderAll();
    toast(`« ${info.title} » retiré`, 'info', { duration: 2000 });
  }

  function renderItem(item, index, total) {
    const info = itemInfo(item);
    const titleEl = h('div', { class: 'pe-item-title' }, info.title);
    const open = expanded.has(item);
    const note = autoGrow(h('textarea', { class: 'input pe-note', rows: 1, placeholder: 'Consigne personnelle (facultatif)',
      'aria-label': `Consigne personnelle — ${info.title}`, oninput: e => { item.note = e.target.value; scheduleSave(); } }));
    note.value = item.note || '';
    const panel = h('div', { class: 'pe-details-wrap', hidden: !open }, open ? detailsPanel(item, info, titleEl) : null);
    const toggle = h('button', { type: 'button', class: 'btn btn-ghost btn-sm pe-toggle', 'aria-expanded': String(open), onclick: () => {
      const now = !expanded.has(item);
      if (now) expanded.add(item); else expanded.delete(item);
      if (now && !panel.firstChild) panel.append(detailsPanel(item, info, titleEl));
      panel.hidden = !now;
      toggle.setAttribute('aria-expanded', String(now));
    } }, info.custom ? 'Modifier le contenu' : 'Consignes et précautions', h('span', { class: 'f-chevron', 'aria-hidden': 'true' }, '▾'));
    return h('li', { class: `card pe-item${info.missing ? ' is-missing' : ''}`, dataset: { index } },
      h('div', { class: 'pe-item-head' },
        h('span', { class: 'pe-num-badge', 'aria-hidden': 'true' }, String(index + 1)),
        h('div', { class: 'pe-item-titles' }, titleEl, h('div', { class: 'pe-meta' }, info.meta)),
        h('div', { class: 'pe-move' },
          h('button', { type: 'button', class: 'btn btn-ghost btn-icon pe-up', 'aria-label': `Monter ${info.title}`, disabled: index === 0,
            onclick: () => move(index, -1, '.pe-up') }, '↑'),
          h('button', { type: 'button', class: 'btn btn-ghost btn-icon pe-down', 'aria-label': `Descendre ${info.title}`, disabled: index === total - 1,
            onclick: () => move(index, 1, '.pe-down') }, '↓'))),
      dosageEditor(item, info.title),
      note,
      h('div', { class: 'pe-item-foot' }, toggle,
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm pe-remove', onclick: () => remove(index) }, 'Retirer')),
      panel);
  }

  function renderProgramme() {
    const n = prog.items.length;
    progHost.replaceChildren(
      h('div', { class: 'section-head' },
        h('h2', { class: 'section-title' }, 'Programme', n ? ` (${n})` : ''),
        n ? h('span', { class: 'muted small' }, 'Ordre du PDF') : null),
      n ? h('ol', { class: 'pe-list' }, prog.items.map((it, i) => renderItem(it, i, n)))
        : h('div', { class: 'empty-state empty-state-sm' }, h('p', { class: 'muted' }, 'Aucun exercice dans le programme.')),
      h('div', { class: 'pe-add-row' },
        h('button', { type: 'button', class: 'btn', onclick: openLibrary }, '+ Bibliothèque'),
        h('button', { type: 'button', class: 'btn', onclick: openCustom }, '+ Personnalisé')));
  }

  function renderAll() { renderStart(); renderSuggestions(); renderProgramme(); }

  // ---------- library sheet ----------
  function openLibrary() {
    if (!EXERCISES) { toast("Bibliothèque d'exercices indisponible.", 'error'); return; }
    const hasActive = activeModules.length > 0;
    const state = { q: '', module: hasActive ? '__actifs' : '', cat: '', level: 0 };
    const modulesInLib = new Set(EXERCISES.flatMap(e => e.modules || []));
    const moduleOpts = [
      hasActive ? ['__actifs', 'Modules du bilan'] : null,
      ['', 'Tous'],
      ...activeModules.filter(id => modulesInLib.has(id)).map(id => [id, modLabel(id)]),
      modulesInLib.has('general') ? ['general', 'Général'] : null,
      ...MODULES.filter(m => !activeModules.includes(m.id) && modulesInLib.has(m.id)).map(m => [m.id, m.title]),
    ].filter(Boolean);

    const results = h('ul', { class: 'pe-lib-list' });
    const countEl = h('div', { class: 'pe-lib-count muted small', 'aria-live': 'polite' });
    const search = h('input', { type: 'search', class: 'input search-input', placeholder: 'Rechercher un exercice…', enterkeyhint: 'search',
      'aria-label': 'Rechercher un exercice', oninput: e => { state.q = e.target.value; refresh(); } });

    const modChips = h('div', { class: 'pe-chip-scroll', role: 'radiogroup', 'aria-label': 'Module' }, moduleOpts.map(([v, l]) =>
      h('button', { type: 'button', role: 'radio', class: 'chip pe-chip', dataset: { v }, onclick: () => { state.module = v; refresh(); } }, l)));
    const catSel = h('select', { class: 'input pe-cat', 'aria-label': 'Catégorie', onchange: e => { state.cat = e.target.value; refresh(); } },
      h('option', { value: '' }, 'Catégorie'),
      Object.entries(CATS).filter(([k]) => EXERCISES.some(e => e.category === k)).map(([k, l]) => h('option', { value: k }, l)));
    const levelChips = h('div', { class: 'f-chips f-segmented pe-levels', role: 'radiogroup', 'aria-label': 'Niveau' },
      [[0, 'Tous'], [1, '1'], [2, '2'], [3, '3']].map(([v, l]) => h('button', { type: 'button', role: 'radio', class: 'chip f-chip pe-level',
        title: v ? `Niveau ${v} — ${LEVELS[v]}` : 'Tous niveaux', dataset: { v: String(v) }, onclick: () => { state.level = v; refresh(); } }, l)));

    const matches = ex => {
      const mods = ex.modules || [];
      if (state.module === '__actifs' && !mods.some(m => m === 'general' || activeModules.includes(m))) return false;
      if (state.module && state.module !== '__actifs' && !mods.includes(state.module)) return false;
      if (state.cat && ex.category !== state.cat) return false;
      if (state.level && ex.level !== state.level) return false;
      if (state.q.trim()) {
        const hay = fold([ex.title, ex.objective, ...(ex.instructions || []), catLabel(ex.category), ...mods.map(modLabel)].join(' '));
        if (!fold(state.q).split(/\s+/).filter(Boolean).every(w => hay.includes(w))) return false;
      }
      return true;
    };
    const rank = ex => ((ex.modules || []).some(m => activeModules.includes(m)) ? 0 : 1);

    function libItem(ex) {
      const added = inProgramme(ex.id);
      let details = null;
      const main = h('button', { type: 'button', class: 'pe-lib-main', 'aria-expanded': 'false', onclick: () => {
        if (details) { details.remove(); details = null; main.setAttribute('aria-expanded', 'false'); return; }
        details = h('div', { class: 'pe-lib-details' },
          ex.position ? h('p', { class: 'small' }, h('strong', {}, 'Position : '), ex.position) : null,
          textList('Consignes', ex.instructions, 'pe-steps'),
          textList('Précautions', ex.precautions, 'pe-precautions'),
          variantsBlock(ex.variants),
          proWarning(ex.contraindications),
          ex.dosage ? h('p', { class: 'small muted' }, 'Dosage par défaut : ', formatDosage(ex.dosage) || '—') : null);
        li.append(details);
        main.setAttribute('aria-expanded', 'true');
      } },
        h('span', { class: 'pe-lib-title' }, ex.title),
        h('span', { class: 'pe-meta' }, [catLabel(ex.category), levelLabel(ex.level), (ex.modules || []).map(modLabel).join(', ')].filter(Boolean).join(' · ')),
        ex.objective ? h('span', { class: 'pe-lib-obj' }, ex.objective) : null);
      const btn = h('button', { type: 'button', class: `btn btn-sm pe-lib-add${added ? ' is-added' : ''}`, disabled: added,
        'aria-label': added ? `${ex.title} : déjà dans le programme` : `Ajouter ${ex.title}`, onclick: () => {
          if (!addExercise(ex.id)) return;
          scheduleSave(); renderAll();
          btn.textContent = '✓'; btn.disabled = true; btn.classList.add('is-added');
          toast(`« ${ex.title} » ajouté`, 'success', { duration: 1600 });
        } }, added ? '✓' : '+');
      const li = h('li', { class: 'pe-lib-item' }, h('div', { class: 'pe-lib-row' }, main, btn));
      return li;
    }

    function refresh() {
      for (const b of modChips.children) {
        const on = b.dataset.v === state.module;
        b.setAttribute('aria-checked', String(on)); b.classList.toggle('chip-active', on);
      }
      for (const b of levelChips.children) {
        const on = Number(b.dataset.v) === state.level;
        b.setAttribute('aria-checked', String(on)); b.classList.toggle('is-on', on);
      }
      const list = EXERCISES.filter(matches).sort((a, b) => rank(a) - rank(b) || (a.level || 0) - (b.level || 0) || String(a.title).localeCompare(String(b.title), 'fr'));
      countEl.textContent = `${list.length} exercice${list.length > 1 ? 's' : ''}`;
      results.replaceChildren(...(list.length ? list.map(libItem)
        : [h('li', { class: 'pe-lib-empty muted' }, 'Aucun exercice ne correspond. Modifiez les filtres ou créez un exercice personnalisé.')]));
    }

    const content = h('div', { class: 'pe-lib' },
      h('div', { class: 'pe-lib-filters' }, search, modChips, h('div', { class: 'pe-lib-row2' }, catSel, levelChips), countEl),
      results,
      h('button', { type: 'button', class: 'btn btn-block pe-lib-custom', onclick: () => { sheet.close(); openCustom(); } },
        '+ Créer un exercice personnalisé'));
    const sheet = openSheet("Bibliothèque d'exercices", content);
    sheet.el.classList.add('pe-sheet-tall');
    refresh();
  }

  // ---------- custom exercise ----------
  function openCustom() {
    const title = h('input', { class: 'input', type: 'text', placeholder: 'ex. Montée de marche', autocomplete: 'off', enterkeyhint: 'next' });
    const ins = autoGrow(h('textarea', { class: 'input pe-ta', rows: 4, placeholder: 'Placez-vous debout face à la marche\nMontez le pied droit…' }));
    const pre = autoGrow(h('textarea', { class: 'input pe-ta', rows: 2, placeholder: 'Arrêtez en cas de douleur vive' }));
    const form = h('form', { class: 'form', onsubmit: e => {
      e.preventDefault();
      if (!title.value.trim()) { title.focus(); toast("Indiquez le nom de l'exercice.", 'warning'); return; }
      prog.items.push({ exerciseId: null, custom: { title: title.value.trim(), instructions: lines(ins.value), precautions: lines(pre.value) }, dosage: {}, note: '' });
      scheduleSave();
      sheet.close();
      renderAll();
      toast('Exercice personnalisé ajouté — réglez son dosage', 'success');
      requestAnimationFrame(() => progHost.querySelector('.pe-item:last-child')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    } },
      field("Nom de l'exercice", title),
      field('Consignes', ins, 'Une consigne par ligne, dans l\'ordre.'),
      field('Précautions', pre, 'Une par ligne (facultatif). Imprimées sur le PDF patient.'),
      h('div', { class: 'form-actions' },
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => sheet.close() }, 'Annuler'),
        h('button', { type: 'submit', class: 'btn btn-primary' }, 'Ajouter')));
    const sheet = openSheet('Exercice personnalisé', form);
    setTimeout(() => title.focus(), 280);
  }

  // ---------- general settings ----------
  const generalHost = h('div');
  function renderGeneral() {
    const freq = h('input', { class: 'input', type: 'text', value: prog.frequence, placeholder: 'ex. Tous les jours, 1 fois', autocomplete: 'off',
      oninput: e => { prog.frequence = e.target.value; refreshPresets(); scheduleSave(); } });
    const presets = h('div', { class: 'pe-presets' }, FREQ_PRESETS.map(p => h('button', { type: 'button', class: 'chip pe-chip', onclick: () => {
      prog.frequence = p; freq.value = p; refreshPresets(); scheduleSave();
    } }, p)));
    const refreshPresets = () => { for (const b of presets.children) b.classList.toggle('chip-active', b.textContent === prog.frequence); };
    refreshPresets();
    const weeks = h('input', { class: 'input pe-weeks', id: 'pe-weeks', type: 'text', inputmode: 'numeric', value: prog.dureeSemaines ?? '', placeholder: '—', autocomplete: 'off',
      oninput: e => {
        const n = parseNum(e.target.value);
        const bad = Number.isNaN(n) || (n !== null && n > 104);
        weeks.classList.toggle('is-invalid', bad);
        if (bad) return;
        prog.dureeSemaines = n; scheduleSave();
      } });
    const conseils = autoGrow(h('textarea', { class: 'input pe-ta', rows: 3,
      placeholder: "ex. Réalisez les exercices lentement, sans douleur vive. Arrêtez et contactez-moi en cas d'aggravation.",
      oninput: e => { prog.conseils = e.target.value; scheduleSave(); } }));
    conseils.value = prog.conseils;
    generalHost.replaceChildren(
      h('div', { class: 'section-head' }, h('h2', { class: 'section-title' }, 'Consignes générales')),
      h('section', { class: 'card pe-general' },
        field('Fréquence', freq), presets,
        h('div', { class: 'form-row' }, h('label', { class: 'form-label', for: 'pe-weeks' }, 'Durée du programme'),
          h('div', { class: 'pe-inline' }, weeks, h('span', { class: 'muted' }, 'semaines'))),
        field('Conseils au patient', conseils, 'Imprimés sur le PDF patient, en plus des consignes générales de sécurité.')));
  }

  // ---------- layout ----------
  const fullName = [String(patient.nom || '').toUpperCase(), patient.prenom].filter(Boolean).join(' ') || 'Patient';
  const subtitle = `${fullName} · bilan du ${formatDateFR(bilan.date)}`;
  const footer = h('footer', { class: 'pe-footer' },
    h('button', { type: 'button', class: 'btn', onclick: openLibrary }, '+ Ajouter'),
    h('button', { type: 'button', class: 'btn btn-primary', onclick: pdf }, 'PDF patient'));
  const root = h('div', { class: 'pe-root' },
    topbar({ title: "Programme d'exercices", subtitle, back: exit, actions: [saveStatus] }),
    h('main', { class: 'screen pe-screen' }, startHost, suggHost, progHost, generalHost),
    footer);

  renderAll();
  renderGeneral();
  container.replaceChildren(root);
  if (recovered) { dirty = true; persist(); toast('Modifications non enregistrées récupérées.', 'info'); }
}
