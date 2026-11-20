// Patient create/edit form (in a bottom sheet)
import { h } from '../../utils.js';
import { savePatient } from '../../db.js';
import { openSheet, field, toast } from './common.js';

/** openPatientForm(patient|null) -> Promise<Patient|null> */
export function openPatientForm(patient = null) {
  return new Promise(resolve => {
    const p = patient || {};
    let saved = null;
    const inp = (name, attrs = {}) => h('input', { class: 'input', name, value: p[name] || '', ...attrs });
    const nom = inp('nom', { autocomplete: 'off', autocapitalize: 'characters', required: true });
    const prenom = inp('prenom', { autocomplete: 'off', autocapitalize: 'words' });
    const dateNaissance = inp('dateNaissance', { type: 'date', max: new Date().toISOString().slice(0, 10) });
    const sexe = h('select', { class: 'input', name: 'sexe' },
      [['', '—'], ['F', 'Femme'], ['M', 'Homme'], ['autre', 'Autre']].map(([v, l]) =>
        h('option', { value: v, selected: (p.sexe || '') === v }, l)));
    const telephone = inp('telephone', { type: 'tel', inputmode: 'tel', autocomplete: 'off' });
    const profession = inp('profession', { autocomplete: 'off' });
    const medecin = inp('medecinPrescripteur', { autocomplete: 'off' });
    const notes = h('textarea', { class: 'input', name: 'notes', rows: 3 }, p.notes || '');

    const form = h('form', { class: 'form', novalidate: true, onsubmit: async e => {
      e.preventDefault();
      if (!nom.value.trim()) { nom.focus(); toast('Le nom est obligatoire.', 'warning'); return; }
      const today = new Date();
      const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      if (dateNaissance.value && (dateNaissance.value > todayIso || dateNaissance.value < '1900-01-01')) {
        dateNaissance.focus();
        toast('Date de naissance invalide (dans le futur ou avant 1900).', 'warning');
        return;
      }
      try {
        saved = await savePatient({
          ...p,
          nom: nom.value.trim(), prenom: prenom.value.trim(), dateNaissance: dateNaissance.value,
          sexe: sexe.value, telephone: telephone.value.trim(), profession: profession.value.trim(),
          medecinPrescripteur: medecin.value.trim(), notes: notes.value.trim(),
        });
        toast(patient ? 'Patient mis à jour' : 'Patient créé', 'success');
        sheet.close();
      } catch (err) {
        console.error(err);
        toast("Erreur lors de l'enregistrement", 'error');
      }
    } },
      h('div', { class: 'form-grid' },
        field('Nom *', nom), field('Prénom', prenom)),
      h('div', { class: 'form-grid' },
        field('Date de naissance', dateNaissance), field('Sexe', sexe)),
      field('Téléphone', telephone),
      field('Profession', profession),
      field('Médecin prescripteur', medecin),
      field('Notes', notes),
      h('div', { class: 'form-actions' },
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => sheet.close() }, 'Annuler'),
        h('button', { type: 'submit', class: 'btn btn-primary' }, 'Enregistrer')));

    const sheet = openSheet(patient ? 'Modifier le patient' : 'Nouveau patient', form, { onClose: () => resolve(saved) });
    if (!patient) setTimeout(() => nom.focus(), 300);
  });
}
