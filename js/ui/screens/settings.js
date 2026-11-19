// Settings screen (#/reglages): cabinet, logo, signature, backup, privacy, wipe
import { h, debounce, formatDateFR } from '../../utils.js';
import { getSettings, saveSettings, clearAll, importAll } from '../../db.js';
import { exportBackup, pickBackupFile, readBackupFile, backupStatus } from '../../backup.js';
import { topbar, toast, confirmDialog, field, readFileAsDataURL } from './common.js';

const MAX_LOGO = 400;

async function resizeImage(file, max = MAX_LOGO) {
  const src = await readFileAsDataURL(file);
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('Image illisible'));
    i.src = src;
  });
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const hgt = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = hgt;
  canvas.getContext('2d').drawImage(img, 0, 0, w, hgt);
  return canvas.toDataURL('image/png');
}

const FIELDS = [
  ['nomCabinet', 'Nom du cabinet', {}],
  ['praticien', 'Praticien (nom, prénom)', {}],
  ['titre', 'Titre', { placeholder: 'Masseur-kinésithérapeute D.E.' }],
  ['adresse', 'Adresse', { autocomplete: 'street-address' }],
  ['codePostal', 'Code postal', { inputmode: 'numeric', autocomplete: 'postal-code' }],
  ['ville', 'Ville', {}],
  ['telephone', 'Téléphone', { type: 'tel', inputmode: 'tel' }],
  ['email', 'E-mail', { type: 'email', inputmode: 'email', autocapitalize: 'off' }],
  ['rpps', 'N° RPPS', { inputmode: 'numeric' }],
  ['adeli', 'N° ADELI', { inputmode: 'numeric' }],
];

export async function renderSettings(container) {
  let settings = await getSettings();
  const status = h('span', { class: 'save-status muted', 'aria-live': 'polite' });

  const persist = async () => {
    try {
      settings = await saveSettings(settings);
      status.textContent = 'Enregistré';
      setTimeout(() => { status.textContent = ''; }, 1500);
    } catch (err) {
      console.error(err);
      toast("Erreur d'enregistrement des réglages", 'error');
    }
  };
  const persistLater = debounce(persist, 500);

  const inputs = FIELDS.map(([key, label, attrs]) => {
    const input = h('input', { class: 'input', name: key, value: settings[key] || '', autocomplete: 'off', ...attrs,
      oninput: e => { settings[key] = e.target.value; persistLater(); },
      onblur: () => persistLater.flush() });
    return [key, field(label, input)];
  });
  const byKey = Object.fromEntries(inputs);

  // Logo
  const logoPreview = h('div', { class: 'logo-preview' });
  const renderLogo = () => logoPreview.replaceChildren(settings.logo
    ? h('img', { src: settings.logo, alt: 'Logo du cabinet' })
    : h('span', { class: 'muted' }, 'Aucun logo'));
  renderLogo();
  const logoInput = h('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', id: 'logo-file',
    onchange: async e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        settings.logo = await resizeImage(file);
        await persist();
        renderLogo();
        logoRemove.hidden = false;
      } catch (err) { toast(err.message || 'Image illisible', 'error'); }
    } });
  const logoRemove = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', hidden: !settings.logo, onclick: async () => {
    settings.logo = ''; await persist(); renderLogo(); logoRemove.hidden = true;
  } }, 'Retirer');

  // Signature (Agent D widget)
  const sigHost = h('div', { class: 'signature-host' });
  import('../signature.js').then(({ createSignaturePad }) => {
    sigHost.replaceChildren(createSignaturePad(settings.signature || '', dataUrl => {
      settings.signature = dataUrl || '';
      persistLater();
    }));
  }).catch(err => {
    console.warn(err);
    sigHost.replaceChildren(h('p', { class: 'muted' }, 'Module de signature indisponible.'));
  });

  // Backup
  const backupInfo = h('p', { class: 'muted' });
  const refreshBackupInfo = async () => {
    const s = await backupStatus();
    backupInfo.textContent = s.lastBackupAt
      ? `Dernière sauvegarde : ${formatDateFR(s.lastBackupAt)}${s.due ? ' — pensez à sauvegarder.' : ''}`
      : 'Aucune sauvegarde effectuée pour le moment.';
  };
  refreshBackupInfo();

  const doExport = async () => {
    try {
      const r = await exportBackup();
      toast(`Sauvegarde exportée (${r.count.patients} patients, ${r.count.bilans} bilans)`, 'success');
      refreshBackupInfo();
    } catch (err) {
      if (err?.name === 'AbortError') return;
      console.error(err);
      toast('Échec de la sauvegarde', 'error');
    }
  };

  const doImport = async () => {
    const file = await pickBackupFile();
    if (!file) return;
    try {
      const dump = await readBackupFile(file);
      const ok = await confirmDialog(
        `Restaurer ${dump.patients.length} patient(s) et ${dump.bilans.length} bilan(s) du ${formatDateFR(dump.exportedAt) || '?'} ? ` +
        'Les données seront fusionnées avec celles de cet appareil (la version la plus récente de chaque fiche est conservée).',
        { title: 'Restaurer une sauvegarde', okLabel: 'Restaurer' });
      if (!ok) return;
      const r = await importAll(dump, { merge: true });
      toast(`Restauration terminée : ${r.patients} patient(s), ${r.bilans} bilan(s) importés`, 'success');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } catch (err) {
      console.error(err);
      toast(err.message || 'Échec de la restauration', 'error', { duration: 5000 });
    }
  };

  const doWipe = async () => {
    if (!await confirmDialog('Toutes les fiches patients, tous les bilans et les réglages du cabinet seront définitivement effacés de cet appareil.',
      { title: 'Effacer toutes les données ?', okLabel: 'Continuer', danger: true })) return;
    if (!await confirmDialog('Dernière confirmation : cette action est IRRÉVERSIBLE. Avez-vous exporté une sauvegarde ?',
      { title: 'Confirmer l’effacement', okLabel: 'Tout effacer', danger: true })) return;
    try {
      await clearAll();
      toast('Toutes les données ont été effacées', 'success');
      location.hash = '#/';
    } catch (err) {
      console.error(err);
      toast("Échec de l'effacement", 'error');
    }
  };

  container.append(
    topbar({ title: 'Réglages', back: '#/', actions: [status] }),
    h('main', { class: 'screen' },
      h('section', { class: 'card' },
        h('h2', { class: 'card-title' }, 'Cabinet'),
        h('p', { class: 'muted small' }, 'Ces informations apparaissent en en-tête des PDF.'),
        byKey.nomCabinet, byKey.praticien, byKey.titre, byKey.adresse,
        h('div', { class: 'form-grid' }, byKey.codePostal, byKey.ville),
        byKey.telephone, byKey.email,
        h('div', { class: 'form-grid' }, byKey.rpps, byKey.adeli)),

      h('section', { class: 'card' },
        h('h2', { class: 'card-title' }, 'Logo'),
        logoPreview,
        h('div', { class: 'row-actions' },
          h('label', { class: 'btn btn-sm', for: 'logo-file' }, 'Choisir une image'), logoInput, logoRemove)),

      h('section', { class: 'card' },
        h('h2', { class: 'card-title' }, 'Signature'),
        h('p', { class: 'muted small' }, 'Signez avec le doigt ; elle sera apposée en bas des PDF.'),
        sigHost),

      h('section', { class: 'card' },
        h('h2', { class: 'card-title' }, 'Sauvegarde et restauration'),
        backupInfo,
        h('div', { class: 'row-actions' },
          h('button', { type: 'button', class: 'btn btn-primary', onclick: doExport }, 'Exporter une sauvegarde'),
          h('button', { type: 'button', class: 'btn', onclick: doImport }, 'Restaurer un fichier'))),

      h('section', { class: 'card card-note' },
        h('h2', { class: 'card-title' }, 'Confidentialité'),
        h('p', {}, 'Les données de vos patients sont stockées uniquement sur cet appareil, dans le navigateur. ' +
          'Aucune donnée n’est envoyée sur Internet.'),
        h('p', {}, 'Vous êtes responsable de leur sauvegarde régulière (export du fichier vers un support sécurisé) ' +
          'et de la protection de l’appareil (code de verrouillage). La suppression de l’application ou des ' +
          'données du navigateur efface définitivement les bilans non sauvegardés.'),
        h('p', { class: 'muted small' }, 'Installation : sur iPhone, Safari → Partager → « Sur l’écran d’accueil » ; ' +
          'sur Android, Chrome → menu → « Installer l’application ».')),

      h('div', { class: 'danger-zone' },
        h('button', { type: 'button', class: 'btn btn-danger btn-block', onclick: doWipe }, 'Effacer toutes les données'))));
}
