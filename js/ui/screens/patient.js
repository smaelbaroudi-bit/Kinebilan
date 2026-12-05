// Patient record screen (#/patient/:id)
import { h, ageFromBirthdate, formatDateFR, todayISO, BILAN_TYPES } from '../../utils.js';
import { getPatient, getBilans, saveBilan, deleteBilan, deletePatient } from '../../db.js';
import { topbar, toast, confirmDialog, openSheet, field } from './common.js';
import { openPatientForm } from './patient-form.js';
import { openBilanPdf } from './pdf.js';
import { openProgrammePdf } from './programme-pdf-action.js';
import { openPaperSheet } from './fiche-papier-action.js';

const SEXE = { F: 'Femme', M: 'Homme', autre: 'Autre' };
const STATUS = { brouillon: 'Brouillon', termine: 'Terminé' };

export async function renderPatient(container, patientId) {
  const patient = await getPatient(patientId);
  if (!patient) {
    container.append(topbar({ title: 'Patient', back: '#/' }),
      h('main', { class: 'screen' }, h('div', { class: 'empty-state' },
        h('p', {}, 'Ce patient est introuvable.'), h('a', { class: 'btn btn-primary', href: '#/' }, 'Retour à la liste'))));
    return;
  }
  const bilans = await getBilans(patientId);
  const rerender = () => window.dispatchEvent(new HashChangeEvent('hashchange'));

  const age = ageFromBirthdate(patient.dateNaissance);
  const info = (label, value) => value ? h('div', { class: 'info-row' },
    h('dt', {}, label), h('dd', {}, value)) : null;

  const card = h('section', { class: 'card' },
    h('div', { class: 'patient-head' },
      h('div', {},
        h('h2', { class: 'card-title' }, (patient.nom || '').toUpperCase(), ' ', patient.prenom || ''),
        h('div', { class: 'muted' }, [
          age !== null ? `${age} ans` : null,
          patient.dateNaissance ? `né(e) le ${formatDateFR(patient.dateNaissance)}` : null,
          SEXE[patient.sexe] || null,
        ].filter(Boolean).join(' · '))),
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: async () => {
        if (await openPatientForm(patient)) rerender();
      } }, 'Modifier')),
    h('dl', { class: 'info-list' },
      info('Téléphone', patient.telephone ? h('a', { class: 'tel-link', href: `tel:${patient.telephone.replace(/\s/g, '')}` }, patient.telephone) : ''),
      info('Profession', patient.profession),
      info('Médecin prescripteur', patient.medecinPrescripteur),
      info('Notes', patient.notes)),
    h('div', { class: 'row-actions patient-card-actions' },
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => openPaperSheet(patient),
        title: 'Bilan imprimable à remplir à la main (1 page A4), identité déjà remplie' }, 'Fiche papier pré-remplie')));

  const nbEx = b => b.programme?.items?.length || 0;
  const bilanItem = b => h('li', { class: 'list-item bilan-item' },
    h('a', { class: 'list-item-main', href: `#/bilan/${encodeURIComponent(b.id)}` },
      h('span', { class: 'list-item-title' }, BILAN_TYPES[b.type] || b.type),
      h('span', { class: 'list-item-sub' }, formatDateFR(b.date),
        ' ', h('span', { class: `chip chip-sm ${b.status === 'termine' ? 'chip-success' : ''}` }, STATUS[b.status] || b.status),
        b.modules?.length ? ` · ${b.modules.length} module${b.modules.length > 1 ? 's' : ''}` : '',
        nbEx(b) ? ` · ${nbEx(b)} exercice${nbEx(b) > 1 ? 's' : ''}` : '')),
    h('button', { type: 'button', class: 'btn btn-ghost btn-icon', 'aria-label': 'Actions du bilan',
      onclick: () => bilanActions(b) }, '⋯'));

  function bilanActions(b) {
    const act = (label, fn, cls = '') => h('button', { type: 'button', class: `btn btn-block ${cls}`, onclick: async () => {
      sheet.close(); await fn();
    } }, label);
    const content = h('div', { class: 'action-list' },
      act('Ouvrir', () => { location.hash = `#/bilan/${encodeURIComponent(b.id)}`; }, 'btn-primary'),
      act('Ouvrir en vue complète', () => { location.hash = `#/bilan/${encodeURIComponent(b.id)}/complet`; }),
      act('PDF bilan complet', () => openBilanPdf(b.id, 'complet')),
      act('PDF synthèse seule (1 page)', () => openBilanPdf(b.id, 'synthese')),
      nbEx(b) ? act(`Programme d'exercices (${nbEx(b)})`, () => { location.hash = `#/programme/${encodeURIComponent(b.id)}`; }) : null,
      nbEx(b) ? act('PDF programme patient', () => openProgrammePdf(b.id)) : null,
      act('Dupliquer', async () => {
        const copy = await saveBilan({
          ...structuredClone(b), id: undefined, createdAt: undefined, date: todayISO(), status: 'brouillon',
        });
        toast('Bilan dupliqué', 'success');
        location.hash = `#/bilan/${encodeURIComponent(copy.id)}`;
      }),
      act('Supprimer', async () => {
        if (!await confirmDialog(`Supprimer le ${(BILAN_TYPES[b.type] || 'bilan').toLowerCase()} du ${formatDateFR(b.date)} ? Cette action est irréversible.`,
          { title: 'Supprimer le bilan', okLabel: 'Supprimer', danger: true })) return;
        await deleteBilan(b.id);
        toast('Bilan supprimé', 'success');
        rerender();
      }, 'btn-danger-ghost'));
    const sheet = openSheet(`${BILAN_TYPES[b.type] || 'Bilan'} — ${formatDateFR(b.date)}`, content);
  }

  function newBilan() {
    const last = bilans[bilans.length - 1];
    let type = bilans.length ? 'intermediaire' : 'initial';
    const dateInput = h('input', { class: 'input', type: 'date', value: todayISO() });
    const options = Object.entries(BILAN_TYPES).map(([value, label]) =>
      h('label', { class: 'choice' },
        h('input', { type: 'radio', name: 'bilan-type', value, checked: value === type, onchange: () => { type = value; updateHint(); } }),
        h('span', {}, label)));
    const hint = h('p', { class: 'form-hint' });
    const updateHint = () => {
      hint.textContent = type !== 'initial' && last?.modules?.length
        ? `Les modules du bilan du ${formatDateFR(last.date)} seront pré-cochés (${last.modules.length})${last.orientation ? ', son orientation reprise' : ''}.`
        : '';
    };
    updateHint();
    const form = h('form', { class: 'form', onsubmit: async e => {
      e.preventDefault();
      try {
        const bilan = await saveBilan({
          patientId, type, date: dateInput.value || todayISO(),
          modules: type !== 'initial' && last?.modules ? [...last.modules] : [],
          // V1.1 : un bilan de suivi reprend aussi l'orientation (zone › articulation › profil › côté) du précédent.
          ...(type !== 'initial' && last?.orientation && typeof last.orientation === 'object'
            ? { orientation: structuredClone(last.orientation) } : {}),
          data: {}, status: 'brouillon',
        });
        sheet.close();
        location.hash = `#/bilan/${encodeURIComponent(bilan.id)}`;
      } catch (err) {
        console.error(err);
        toast('Erreur lors de la création du bilan', 'error');
      }
    } },
      h('fieldset', { class: 'choice-group' }, h('legend', { class: 'form-label' }, 'Type de bilan'), options),
      field('Date du bilan', dateInput),
      hint,
      h('div', { class: 'form-actions' },
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => sheet.close() }, 'Annuler'),
        h('button', { type: 'submit', class: 'btn btn-primary' }, 'Créer le bilan')));
    const sheet = openSheet('Nouveau bilan', form);
  }

  const delPatient = async () => {
    const name = `${(patient.nom || '').toUpperCase()} ${patient.prenom || ''}`.trim();
    if (!await confirmDialog(`Supprimer ${name} et ses ${bilans.length} bilan(s) ? Cette action est irréversible.`,
      { title: 'Supprimer le patient', okLabel: 'Supprimer', danger: true })) return;
    await deletePatient(patientId);
    toast('Patient supprimé', 'success');
    location.hash = '#/';
  };

  const sorted = [...bilans].reverse(); // most recent first
  container.append(
    topbar({ title: `${(patient.nom || '').toUpperCase()} ${patient.prenom || ''}`.trim(), back: '#/' }),
    h('main', { class: 'screen' },
      card,
      h('div', { class: 'section-head' },
        h('h2', { class: 'section-title' }, 'Bilans'),
        h('button', { type: 'button', class: 'btn btn-primary btn-sm', onclick: newBilan }, '+ Nouveau bilan')),
      sorted.length
        ? h('ul', { class: 'list' }, sorted.map(bilanItem))
        : h('div', { class: 'empty-state empty-state-sm' },
            h('p', { class: 'muted' }, 'Aucun bilan pour ce patient.'),
            h('button', { type: 'button', class: 'btn btn-primary', onclick: newBilan }, 'Commencer le bilan initial')),
      h('div', { class: 'danger-zone' },
        h('button', { type: 'button', class: 'btn btn-danger-ghost btn-block', onclick: delPatient }, 'Supprimer le patient'))));
}
