// Bilan editor screen — header, modules, accordion sections, autosave.
import { h, ageFromBirthdate, formatDateFR, BILAN_TYPES } from '../utils.js';
import { getBilan, getPatient, saveBilan, getBilans } from '../db.js';
import { getSectionsForBilan, MODULES } from '../schema/index.js';
import { renderSection, countFilled, isFilled } from './form-renderer.js';
import { toast, confirmDialog } from './screens/common.js';
import { writeDraft, clearDraft, takeNewerDraft, addFlushHook } from './screens/common.js';

const SAVE_DELAY = 600;
const MODULE_CATEGORIES = ['Musculo-squelettique', 'Gériatrie', 'Neurologique', 'Respiratoire'];
// Sections offering an automatic draft (js/automation/synthesis.js): sectionId -> fieldIds filled.
const DRAFT_SECTIONS = {
  diagnostic_kine: ['deficiences', 'limitations', 'restrictions', 'hypotheses'],
  conclusion: ['conclusion'],
};

/** Optional modules written by other agents: never block the editor if missing. */
async function loadOptional(path) {
  try { return await import(path); } catch (err) { console.warn('Module indisponible :', path, err); return null; }
}

export async function renderBilanEditor(container, { bilanId, onExit, onPdf } = {}) {
  container.replaceChildren(h('div', { class: 'be-loading' }, 'Chargement du bilan…'));

  let bilan, patient;
  try {
    bilan = await getBilan(bilanId);
    patient = bilan ? await getPatient(bilan.patientId) : null;
  } catch (e) {
    console.error(e);
  }
  if (!bilan) {
    container.replaceChildren(h('div', { class: 'be-error card' },
      h('p', {}, 'Bilan introuvable.'),
      h('button', { type: 'button', class: 'btn btn-primary', onclick: () => onExit && onExit() }, 'Retour')));
    return;
  }
  patient = patient || { nom: '', prenom: '', dateNaissance: '' };
  bilan = { modules: [], data: {}, status: 'brouillon', type: 'initial', ...bilan };
  bilan.data = bilan.data || {};
  bilan.modules = Array.isArray(bilan.modules) ? bilan.modules : [];

  // QA-008: re-apply an emergency draft written on pagehide if it is newer than the stored bilan.
  const draftKey = 'bilan:' + bilan.id;
  const recovered = takeNewerDraft(draftKey, bilan.updatedAt);
  if (recovered && recovered.id === bilan.id) {
    bilan = { ...bilan, ...recovered, id: bilan.id, patientId: bilan.patientId, programme: bilan.programme,
      data: recovered.data || bilan.data, modules: Array.isArray(recovered.modules) ? recovered.modules : bilan.modules };
  }

  let allBilans = [];
  try { allBilans = (await getBilans(bilan.patientId)) || []; } catch (e) { console.warn('getBilans', e); }

  // Shared ctx, mutated in place so live interpretations see the current state.
  const ctx = { patient, ageAns: null, bilan };
  const syncCtx = () => { ctx.bilan = bilan; ctx.ageAns = ageFromBirthdate(patient.dateNaissance, bilan.date || undefined); };
  syncCtx();

  // ---------- autosave ----------
  let dirty = false, timer = null, chain = Promise.resolve(), alive = true, inFlight = 0;
  const saveStatus = h('span', { class: 'be-save', 'aria-live': 'polite' });
  const setSaveStatus = (state) => {
    saveStatus.dataset.state = state;
    saveStatus.textContent = { saved: 'Enregistré ✓', pending: 'Modifié…', saving: 'Enregistrement…', error: 'Erreur d’enregistrement' }[state];
  };
  setSaveStatus('saved');

  function persist() {
    dirty = false;
    const snapshot = bilan;
    setSaveStatus('saving');
    inFlight++;
    // The programme editor owns `programme`: keep the latest stored version.
    chain = chain.then(async () => {
      const stored = await getBilan(snapshot.id).catch(() => null);
      return saveBilan(stored && 'programme' in stored ? { ...snapshot, programme: stored.programme } : snapshot);
    }).then(saved => {
      inFlight--;
      if (saved) bilan = { ...bilan, createdAt: saved.createdAt, updatedAt: saved.updatedAt, id: saved.id };
      syncCtx();
      if (!dirty && !timer) { setSaveStatus('saved'); if (!inFlight) clearDraft(draftKey); }
    }).catch(err => {
      inFlight--;
      console.error('saveBilan', err);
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
  function update(patch) {
    bilan = { ...bilan, ...patch };
    syncCtx();
    scheduleSave();
    refreshAlerts();
  }

  // Synchronous emergency copy: the async IndexedDB write may not finish before the page dies.
  const saveDraftNow = () => {
    if (dirty || timer || inFlight) { const { programme, ...rest } = bilan; writeDraft(draftKey, rest); }
  };
  const onVisibility = () => {
    if (!root.isConnected) return cleanup();
    if (document.visibilityState === 'hidden') { saveDraftNow(); flush(); }
  };
  const onPageHide = () => { if (root.isConnected) { saveDraftNow(); flush(); } };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);
  const removeFlushHook = addFlushHook(async () => { saveDraftNow(); await flush(); });
  function cleanup() {
    if (!alive) return;
    alive = false;
    removeFlushHook();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
    closeToc();
  }
  async function exit() {
    await flush();
    cleanup();
    if (onExit) onExit();
  }
  async function pdf() {
    await flush();
    if (onPdf) onPdf(bilan.id);
  }
  async function openProgramme() {
    await flush();
    cleanup();
    location.hash = `#/programme/${encodeURIComponent(bilan.id)}`;
  }

  // ---------- red flags (js/automation/alerts.js) ----------
  let alertsMod = null;
  const alertBanner = h('div', { class: 'be-alert', role: 'alert', hidden: true });
  const alertChip = h('button', { type: 'button', class: 'be-alert-chip', hidden: true,
    onclick: () => alertBanner.scrollIntoView({ block: 'start', behavior: 'smooth' }) });
  let lastAlertKey = '';
  function refreshAlerts() {
    let flags = [];
    if (typeof alertsMod?.detectRedFlags === 'function') {
      try { flags = alertsMod.detectRedFlags(bilan) || []; } catch (e) { console.warn('detectRedFlags', e); }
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
        f.sectionId && sectionEntries.some(e => e.section.id === f.sectionId)
          ? h('button', { type: 'button', class: 'be-alert-link', onclick: () => setOpen(f.sectionId) }, f.label, h('span', { 'aria-hidden': 'true' }, ' ›'))
          : h('span', {}, f.label)))));
  }

  // ---------- automatic drafts (js/automation/synthesis.js) ----------
  let synthMod = null;
  const drafted = {}; // sectionId -> Set(fieldId) filled by the draft and not yet edited
  async function proposeDraft(entry) {
    const sid = entry.section.id;
    let draft = {};
    try {
      synthMod = synthMod || await import('../automation/synthesis.js');
      draft = sid === 'conclusion'
        ? { conclusion: synthMod.draftSynthesisText(bilan, ctx) || '' }
        : (synthMod.draftDiagnostic(bilan, ctx) || {});
    } catch (err) {
      console.error('synthesis', err);
      toast('Brouillon automatique indisponible.', 'error');
      return;
    }
    const cur = bilan.data[sid] || {};
    const ids = DRAFT_SECTIONS[sid].filter(id => typeof draft[id] === 'string' && draft[id].trim());
    if (!ids.length) { toast('Pas assez de données saisies pour proposer un brouillon.', 'warning'); return; }
    const isEmpty = id => !String(cur[id] ?? '').trim();
    let targets = ids.filter(isEmpty);
    const conflicts = ids.filter(id => !isEmpty(id) && String(cur[id]).trim() !== draft[id].trim());
    if (conflicts.length) {
      const labels = conflicts.map(id => entry.section.fields.find(f => f.id === id)?.label || id);
      const replace = await confirmDialog(
        `Ces champs sont déjà remplis :\n• ${labels.join('\n• ')}\n\nLes remplacer par le brouillon automatique ?`
        + (targets.length ? ' Les champs vides seront remplis dans tous les cas.' : ''),
        { title: 'Proposer un brouillon', okLabel: 'Remplacer', cancelLabel: targets.length ? 'Garder les miens' : 'Annuler' });
      if (replace) targets = [...targets, ...conflicts];
    }
    if (!targets.length) return;
    const next = { ...cur };
    for (const id of targets) next[id] = draft[id].trim();
    drafted[sid] = new Set([...(drafted[sid] || []), ...targets]);
    update({ data: { ...bilan.data, [sid]: next } });
    renderBody(entry);
    refreshBadge(entry);
    toast(`Brouillon proposé (${targets.length} champ${targets.length > 1 ? 's' : ''}) — à relire`, 'success');
  }
  function draftBar(entry) {
    const n = drafted[entry.section.id]?.size || 0;
    return h('div', { class: `be-draft${n ? ' has-draft' : ''}` },
      h('button', { type: 'button', class: 'btn btn-sm be-draft-btn', onclick: () => proposeDraft(entry) },
        h('span', { 'aria-hidden': 'true' }, '✎'), 'Proposer un brouillon'),
      h('span', { class: 'be-draft-hint' }, n
        ? 'Brouillon automatique — à relire et compléter.'
        : 'Rédigé à partir des données saisies ; ne remplit que les champs vides.'));
  }

  // ---------- previous bilan ----------
  function previousBilan() {
    if (bilan.type === 'initial') return null;
    const key = b => `${b.date || ''}|${b.createdAt || ''}`;
    const cur = key(bilan);
    const prev = allBilans.filter(b => b.id !== bilan.id && key(b) < cur);
    return prev.length ? prev[prev.length - 1] : null;
  }

  // ---------- header ----------
  const fullName = [String(patient.nom || '').toUpperCase(), patient.prenom].filter(Boolean).join(' ') || 'Patient';
  const ageEl = h('span', { class: 'be-age' });
  const refreshAge = () => { ageEl.textContent = ctx.ageAns !== null && ctx.ageAns !== undefined ? ` · ${ctx.ageAns} ans` : ''; };
  refreshAge();

  const typeSelect = h('select', {
    class: 'f-input be-type', 'aria-label': 'Type de bilan',
    onchange: (e) => { update({ type: e.target.value }); renderSections(); },
  }, Object.entries(BILAN_TYPES).map(([v, l]) => h('option', { value: v }, l)));
  typeSelect.value = bilan.type;

  const dateInput = h('input', {
    type: 'date', class: 'f-input be-date', 'aria-label': 'Date du bilan', value: bilan.date || '',
    onchange: (e) => {
      if (!e.target.value) { // QA-010: the date is mandatory (lists, comparisons, file names)
        e.target.value = bilan.date || '';
        toast('La date du bilan est obligatoire.', 'warning');
        return;
      }
      update({ date: e.target.value }); refreshAge(); renderSections();
    },
  });

  const statusBadge = h('span', { class: 'be-status' });
  const refreshStatus = () => {
    const done = bilan.status === 'termine';
    statusBadge.textContent = done ? 'Terminé' : 'Brouillon';
    statusBadge.dataset.status = bilan.status;
    statusBtn.textContent = done ? '↺ Rouvrir' : '✓ Terminer';
    statusBtn.title = done ? 'Repasser en brouillon' : 'Marquer comme terminé';
    statusBtn.setAttribute('aria-label', statusBtn.title);
  };

  const header = h('header', { class: 'be-header' },
    h('div', { class: 'be-header-row' },
      h('button', { type: 'button', class: 'btn btn-ghost be-back', 'aria-label': 'Retour', onclick: exit }, '‹'),
      h('div', { class: 'be-who' },
        h('div', { class: 'be-name' }, h('span', { class: 'be-name-text' }, fullName), ageEl),
        h('div', { class: 'be-meta' }, statusBadge, alertChip, saveStatus)),
      h('button', { type: 'button', class: 'btn btn-ghost be-toc-btn', 'aria-label': 'Sommaire', onclick: () => openToc() }, '☰'),
      h('button', { type: 'button', class: 'btn btn-primary be-pdf-btn', onclick: pdf }, 'PDF')),
    h('div', { class: 'be-header-row be-header-fields' }, typeSelect, dateInput));

  // ---------- modules ----------
  const modulesBody = h('div', { class: 'be-modules-body' });
  const modulesCount = h('span', { class: 'be-count' });

  function moduleHasData(mod) {
    return (mod.sections || []).some(s => {
      const vals = bilan.data[s.id] || {};
      return (s.fields || []).some(f => isFilled(f, vals[f.id]));
    });
  }
  function toggleModule(mod) {
    const active = bilan.modules.includes(mod.id);
    if (active && moduleHasData(mod)
      && !confirm(`Désactiver le module « ${mod.title} » ?\nLes données saisies sont conservées mais ne seront plus affichées ni imprimées.`)) {
      return;
    }
    update({ modules: active ? bilan.modules.filter(id => id !== mod.id) : [...bilan.modules, mod.id] });
    renderModules();
    renderSections();
  }
  function renderModules() {
    const cats = [...MODULE_CATEGORIES, ...new Set((MODULES || []).map(m => m.category))]
      .filter((c, i, a) => a.indexOf(c) === i);
    modulesBody.replaceChildren(...cats.map(cat => {
      const mods = (MODULES || []).filter(m => m.category === cat);
      if (!mods.length) return null;
      return h('div', { class: 'be-mod-group' },
        h('div', { class: 'be-mod-cat' }, cat),
        h('div', { class: 'f-chips' }, mods.map(m => {
          const on = bilan.modules.includes(m.id);
          return h('button', {
            type: 'button', class: `chip f-chip${on ? ' is-on' : ''}`, 'aria-pressed': String(on),
            onclick: () => toggleModule(m),
          }, on ? '✓ ' : '+ ', m.title);
        })));
    }).filter(Boolean));
    const n = bilan.modules.filter(id => (MODULES || []).some(m => m.id === id)).length;
    modulesCount.textContent = n ? `${n} actif${n > 1 ? 's' : ''}` : 'aucun';
  }

  const modulesCard = h('section', { class: 'card be-section be-modules', id: 'be-sec-__modules' });
  const modulesToggle = h('button', {
    type: 'button', class: 'be-section-head', 'aria-expanded': 'false',
    onclick: () => setOpen(openId === '__modules' ? null : '__modules'),
  }, h('span', { class: 'be-section-title' }, 'Modules'), modulesCount, h('span', { class: 'f-chevron', 'aria-hidden': 'true' }, '▾'));
  const modulesPanel = h('div', { class: 'be-section-body', hidden: true },
    h('p', { class: 'be-hint' }, 'Activez les modules adaptés à la prise en charge.'), modulesBody);
  modulesCard.append(modulesToggle, modulesPanel);

  // ---------- sections ----------
  const sectionsWrap = h('div', { class: 'be-sections' });
  let openId = null;
  let sectionEntries = []; // { section, card, head, body, badge, rendered }

  function orderedSections() {
    let list = [];
    try { list = getSectionsForBilan(bilan) || []; } catch (e) { console.error('getSectionsForBilan', e); }
    // Stable: keep schema order but ensure 'end' sections are last.
    return [...list.filter(s => s.position !== 'end'), ...list.filter(s => s.position === 'end')];
  }

  function refreshBadge(entry) {
    const { filled, total } = countFilled(entry.section, bilan.data[entry.section.id] || {});
    entry.badge.textContent = total ? `${filled}/${total}` : '';
    entry.badge.classList.toggle('is-done', total > 0 && filled === total);
    entry.badge.classList.toggle('is-some', filled > 0 && filled < total);
    entry.filled = filled; entry.total = total;
  }

  function renderBody(entry) {
    const { section } = entry;
    const prev = previousBilan();
    const prevVals = prev?.data?.[section.id];
    const hasPrev = prevVals && Object.keys(prevVals).length > 0;
    const form = renderSection(section, bilan.data[section.id] || {}, (fieldId, value) => {
      const cur = bilan.data[section.id] || {};
      update({ data: { ...bilan.data, [section.id]: { ...cur, [fieldId]: value } } });
      refreshBadge(entry);
      if (drafted[section.id]?.delete(fieldId)) {
        const el = form.querySelector(`[data-field-id="${fieldId}"]`);
        el?.classList.remove('is-draft');
        el?.querySelector('.be-draft-tag')?.remove();
        if (!drafted[section.id].size) entry.body.querySelector('.be-draft')?.replaceWith(draftBar(entry));
      }
    }, ctx);
    for (const fid of drafted[section.id] || []) {
      const el = form.querySelector(`[data-field-id="${fid}"]`);
      el?.classList.add('is-draft');
      el?.querySelector('.f-label-row')?.append(h('span', { class: 'be-draft-tag' }, 'Brouillon auto — à relire'));
    }
    const children = [form];
    if (DRAFT_SECTIONS[section.id]) children.unshift(draftBar(entry));
    if (hasPrev) {
      children.unshift(h('div', { class: 'be-prev' },
        h('button', {
          type: 'button', class: 'btn btn-ghost be-prev-btn', onclick: () => {
            const has = Object.keys(bilan.data[section.id] || {}).length > 0;
            const msg = `Reprendre les valeurs du bilan du ${formatDateFR(prev.date)} pour « ${section.title} » ?`
              + (has ? '\nLes valeurs actuelles de cette section seront remplacées.' : '');
            if (!confirm(msg)) return;
            const copy = typeof structuredClone === 'function' ? structuredClone(prevVals) : JSON.parse(JSON.stringify(prevVals));
            update({ data: { ...bilan.data, [section.id]: copy } });
            renderBody(entry);
            refreshBadge(entry);
          },
        }, `↺ Reprendre les valeurs du bilan précédent (${formatDateFR(prev.date)})`)));
    }
    entry.body.replaceChildren(...children);
    entry.rendered = true;
  }

  function renderSections() {
    const sections = orderedSections();
    sectionEntries = sections.map(section => {
      const badge = h('span', { class: 'be-count' });
      const head = h('button', {
        type: 'button', class: 'be-section-head', 'aria-expanded': 'false',
        onclick: () => setOpen(openId === section.id ? null : section.id),
      }, h('span', { class: 'be-section-title' }, section.title), badge,
      h('span', { class: 'f-chevron', 'aria-hidden': 'true' }, '▾'));
      const body = h('div', { class: 'be-section-body', hidden: true });
      const card = h('section', { class: 'card be-section', id: `be-sec-${section.id}`, dataset: { sectionId: section.id } }, head, body);
      const entry = { section, card, head, body, badge, rendered: false };
      refreshBadge(entry);
      return entry;
    });
    sectionsWrap.replaceChildren(...sectionEntries.map(e => e.card));
    if (openId && openId !== '__modules' && !sectionEntries.some(e => e.section.id === openId)) openId = null;
    applyOpen();
  }

  function applyOpen() {
    const isMod = openId === '__modules';
    modulesPanel.hidden = !isMod;
    modulesToggle.setAttribute('aria-expanded', String(isMod));
    modulesCard.classList.toggle('is-open', isMod);
    for (const e of sectionEntries) {
      const open = e.section.id === openId;
      if (open && !e.rendered) renderBody(e);
      e.body.hidden = !open;
      e.head.setAttribute('aria-expanded', String(open));
      e.card.classList.toggle('is-open', open);
    }
  }

  function setOpen(id, { scroll = true } = {}) {
    openId = id;
    applyOpen();
    if (id && scroll) {
      const card = id === '__modules' ? modulesCard : sectionEntries.find(e => e.section.id === id)?.card;
      if (card) requestAnimationFrame(() => card.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    }
  }

  // ---------- table of contents (bottom sheet) ----------
  let tocEl = null;
  function closeToc() { if (tocEl) { tocEl.remove(); tocEl = null; } }
  function openToc() {
    closeToc();
    const item = (id, title, count) => h('li', {},
      h('button', { type: 'button', class: `be-toc-item${id === openId ? ' is-current' : ''}`,
        onclick: () => { closeToc(); setOpen(id); } },
      h('span', {}, title), count ? h('span', { class: 'be-count' }, count) : null));
    tocEl = h('div', { class: 'be-sheet-backdrop', onclick: (e) => { if (e.target === tocEl) closeToc(); } },
      h('div', { class: 'be-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Sommaire du bilan' },
        h('div', { class: 'be-sheet-head' },
          h('strong', {}, 'Sommaire'),
          h('button', { type: 'button', class: 'btn btn-ghost', 'aria-label': 'Fermer', onclick: closeToc }, '✕')),
        h('ul', { class: 'be-toc' },
          item('__modules', 'Modules', modulesCount.textContent),
          sectionEntries.map(e => item(e.section.id, e.section.title, e.total ? `${e.filled}/${e.total}` : '')))));
    document.body.appendChild(tocEl);
    tocEl.querySelector('.be-toc-item')?.focus({ preventScroll: true });
  }

  // ---------- footer ----------
  const statusBtn = h('button', {
    type: 'button', class: 'btn be-status-btn', onclick: () => {
      update({ status: bilan.status === 'termine' ? 'brouillon' : 'termine' });
      refreshStatus();
    },
  });
  const nbExercises = bilan.programme?.items?.length || 0;
  const footer = h('footer', { class: 'be-footer' },
    statusBtn,
    h('button', { type: 'button', class: 'btn be-prog-btn', onclick: openProgramme,
      'aria-label': `Programme d'exercices (${nbExercises} exercice${nbExercises > 1 ? 's' : ''})` },
      h('span', { class: 'be-prog-label' }, 'Programme'),
      h('span', { class: `be-count${nbExercises ? ' is-some' : ''}` }, String(nbExercises))),
    h('button', { type: 'button', class: 'btn btn-primary be-footer-pdf', 'aria-label': 'Générer le PDF du bilan', onclick: pdf }, 'PDF'));

  const root = h('div', { class: 'be-root' }, header,
    h('main', { class: 'be-main' }, alertBanner, modulesCard, sectionsWrap), footer);

  refreshStatus();
  renderModules();
  renderSections();
  // Default: open the first section (or the modules picker if nothing else).
  setOpen(sectionEntries[0]?.section.id || '__modules', { scroll: false });
  container.replaceChildren(root);
  if (recovered) {
    dirty = true;
    persist();
    toast('Saisie non enregistrée récupérée.', 'info');
  }
  loadOptional('../automation/alerts.js').then(m => { alertsMod = m; if (alive) refreshAlerts(); });
}
