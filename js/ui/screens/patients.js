// Patients list screen (#/)
import { h, ageFromBirthdate, formatDateFR } from '../../utils.js';
import { getPatients, getLastBilanDates } from '../../db.js';
import { backupStatus } from '../../backup.js';
import { topbar, toast } from './common.js';
import { openBackupExport } from './settings.js';
import { openPatientForm } from './patient-form.js';
import { openPaperSheet } from './fiche-papier-action.js';

const norm = s => (s || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export async function renderPatients(container) {
  // OPT-7: only the date of each patient's last bilan (summary record), not every full bilan.
  const [patients, lastBilanDate, backup] = await Promise.all([getPatients(), getLastBilanDates(), backupStatus()]);

  const listEl = h('ul', { class: 'list' });
  const countEl = h('div', { class: 'list-count muted' });
  const search = h('input', {
    class: 'input search-input', type: 'search', placeholder: 'Rechercher un patient…',
    'aria-label': 'Rechercher un patient', autocomplete: 'off', enterkeyhint: 'search',
    oninput: () => renderList(),
  });

  function renderList() {
    const q = norm(search.value.trim());
    const filtered = q
      ? patients.filter(p => norm(`${p.nom} ${p.prenom} ${p.prenom} ${p.nom} ${p.telephone}`).includes(q))
      : patients;
    countEl.textContent = q ? `${filtered.length} résultat${filtered.length > 1 ? 's' : ''}` : '';
    listEl.replaceChildren(...filtered.map(p => {
      const age = ageFromBirthdate(p.dateNaissance);
      const lb = lastBilanDate.has(p.id) ? { date: lastBilanDate.get(p.id) } : null;
      const initials = ((p.prenom || '')[0] || '') + ((p.nom || '')[0] || '');
      return h('li', {},
        h('a', { class: 'list-item', href: `#/patient/${encodeURIComponent(p.id)}` },
          h('span', { class: 'avatar', 'aria-hidden': 'true' }, initials.toUpperCase() || '?'),
          h('span', { class: 'list-item-main' },
            h('span', { class: 'list-item-title' }, h('strong', {}, (p.nom || '').toUpperCase()), ' ', p.prenom || ''),
            h('span', { class: 'list-item-sub' },
              [age !== null ? `${age} ans` : null, lb ? `Dernier bilan : ${formatDateFR(lb.date)}` : 'Aucun bilan']
                .filter(Boolean).join(' · '))),
          h('span', { class: 'chevron', 'aria-hidden': 'true' }, '›')));
    }));
    if (q && !filtered.length) listEl.append(h('li', { class: 'empty-inline muted' }, 'Aucun patient ne correspond.'));
  }

  const newPatient = async () => {
    const p = await openPatientForm();
    if (p) location.hash = `#/patient/${encodeURIComponent(p.id)}`;
  };

  let reminder = null;
  if (backup.due && patients.length) {
    reminder = h('div', { class: 'banner banner-warning', role: 'note' },
      h('span', {}, backup.lastBackupAt
        ? `Dernière sauvegarde il y a ${backup.days} jours.`
        : 'Aucune sauvegarde effectuée.',
        ' Vos données ne sont stockées que sur cet appareil : exportez régulièrement une sauvegarde chiffrée.'),
      h('button', { type: 'button', class: 'btn btn-sm', onclick: async () => {
        const r = await openBackupExport();
        if (r) { toast('Sauvegarde chiffrée exportée', 'success'); reminder.remove(); }
      } }, 'Sauvegarder'));
  }

  const body = patients.length
    ? [h('div', { class: 'search-bar' }, search), countEl, listEl]
    : [h('div', { class: 'empty-state' },
        h('div', { class: 'empty-state-icon', 'aria-hidden': 'true' }, '👤'),
        h('h2', {}, 'Aucun patient'),
        h('p', { class: 'muted' }, 'Créez votre premier patient pour commencer un bilan.'),
        h('button', { type: 'button', class: 'btn btn-primary', onclick: newPatient }, 'Nouveau patient'))];

  // Discret : fiche de bilan imprimable à remplir à la main (1 page A4), sans patient.
  const paperSheet = h('div', { class: 'paper-sheet-row' },
    h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => openPaperSheet(null),
      title: 'Bilan imprimable à remplir à la main (1 page A4)' }, 'Fiche papier vierge'));

  container.append(
    topbar({ title: 'Patients', subtitle: 'KinéBilan', actions: [
      h('a', { class: 'btn btn-ghost btn-icon', href: '#/reglages', 'aria-label': 'Réglages', title: 'Réglages' }, '⚙'),
    ] }),
    h('main', { class: 'screen' }, reminder, body, paperSheet),
    h('button', { type: 'button', class: 'fab', 'aria-label': 'Nouveau patient', onclick: newPatient }, '+'));
  if (patients.length) renderList();
}
