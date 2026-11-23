// Settings screen (#/reglages): cabinet, logo, signature, backup, privacy, wipe
import { h, debounce, formatDateFR } from '../../utils.js';
import { getSettings, saveSettings, clearAll, importAll } from '../../db.js';
import { exportBackup, pickBackupFile, openBackupFile, unlockBackup, backupStatus, MIN_PASSWORD_LENGTH } from '../../backup.js';
import { passwordStrength } from '../../crypto.js';
import { topbar, toast, confirmDialog, field, readFileAsDataURL, openSheet } from './common.js';
import { writeDraft, clearDraft, takeNewerDraft, addFlushHook } from './common.js';

const MAX_LOGO = 400;
const MAX_LOGO_FILE = 15 * 1024 * 1024;

async function resizeImage(file, max = MAX_LOGO) {
  // Raster images only (SVG excluded); the result is always re-encoded as a small PNG via a canvas.
  // (Some Android pickers give an empty type: decoding below decides.)
  if (file.type && (!file.type.startsWith('image/') || file.type.includes('svg'))) {
    throw new Error('Format non pris en charge : choisissez une image PNG, JPEG ou WebP.');
  }
  if (file.size > MAX_LOGO_FILE) throw new Error('Image trop volumineuse (15 Mo maximum).');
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

// ---------- encrypted backup: password sheets ----------

const pwInput = (attrs = {}) => h('input', { class: 'input', type: 'password', autocomplete: 'new-password',
  autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', ...attrs });

function showToggle(inputs) {
  const cb = h('input', { type: 'checkbox', onchange: e => inputs.forEach(i => { i.type = e.target.checked ? 'text' : 'password'; }) });
  return h('label', { class: 'choice' }, cb, h('span', {}, 'Afficher le mot de passe'));
}

function errorLine() {
  const el = h('p', { class: 'form-hint', role: 'alert' });
  el.style.color = 'var(--color-danger)';
  return el;
}

/**
 * Asks for a password (twice) then exports an encrypted backup.
 * -> Promise<{ method, count } | null>  (null if cancelled)
 */
export function openBackupExport() {
  return new Promise(resolve => {
    let result = null;
    const pw1 = pwInput({ name: 'backup-password' });
    const pw2 = pwInput({ name: 'backup-password-confirm' });
    const meter = h('meter', { min: 0, max: 4, low: 2, high: 3, optimum: 4, value: 0, 'aria-hidden': 'true' });
    meter.style.width = '100%';
    const strengthText = h('span', { 'aria-live': 'polite' });
    const error = errorLine();
    const submit = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Chiffrer et exporter');
    const refresh = () => {
      const { score, label } = passwordStrength(pw1.value);
      meter.value = score;
      strengthText.textContent = label
        ? `Robustesse : ${label}`
        : `${MIN_PASSWORD_LENGTH} caractères minimum. Une phrase de plusieurs mots est idéale.`;
      error.textContent = '';
    };
    pw1.addEventListener('input', refresh);
    pw2.addEventListener('input', () => { error.textContent = ''; });
    refresh();

    const form = h('form', { class: 'form', novalidate: true, onsubmit: async e => {
      e.preventDefault();
      if (pw1.value.length < MIN_PASSWORD_LENGTH) {
        error.textContent = `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`;
        pw1.focus();
        return;
      }
      if (pw1.value !== pw2.value) { error.textContent = 'Les deux mots de passe ne correspondent pas.'; pw2.focus(); return; }
      submit.disabled = true;
      submit.textContent = 'Chiffrement…';
      try {
        result = await exportBackup({ password: pw1.value });
        sheet.close();
      } catch (err) {
        submit.disabled = false;
        submit.textContent = 'Chiffrer et exporter';
        if (err?.name === 'AbortError') return; // share sheet dismissed: keep the form open
        console.error(err);
        error.textContent = err?.message ? `Échec de la sauvegarde : ${err.message}` : 'Échec de la sauvegarde.';
      }
    } },
      h('div', { class: 'banner banner-warning', role: 'note' },
        h('span', {}, h('strong', {}, 'Sans ce mot de passe, la sauvegarde est définitivement illisible ; conservez-le en lieu sûr.'),
          ' Il n’est enregistré nulle part et ne peut pas être récupéré.')),
      field('Mot de passe de la sauvegarde', pw1, h('span', {}, meter, h('br'), strengthText)),
      field('Confirmer le mot de passe', pw2),
      showToggle([pw1, pw2]),
      error,
      h('p', { class: 'form-hint' }, 'Le fichier contient toutes vos fiches patients, bilans et réglages, chiffrés (AES-256). ' +
        'Pour transférer vos données sur un autre téléphone, restaurez ce fichier sur celui-ci avec le même mot de passe.'),
      h('div', { class: 'form-actions' },
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => sheet.close() }, 'Annuler'),
        submit));
    const sheet = openSheet('Sauvegarde chiffrée', form, { onClose: () => { pw1.value = pw2.value = ''; resolve(result); } });
    setTimeout(() => pw1.focus(), 300);
  });
}

/** Asks the password of an encrypted backup (retry allowed) -> Promise<dump|null> */
function unlockBackupSheet(envelope) {
  return new Promise(resolve => {
    let dump = null;
    const pw = pwInput({ name: 'backup-unlock', autocomplete: 'current-password' });
    const error = errorLine();
    const submit = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Déchiffrer');
    pw.addEventListener('input', () => { error.textContent = ''; });
    const form = h('form', { class: 'form', novalidate: true, onsubmit: async e => {
      e.preventDefault();
      if (!pw.value) { pw.focus(); return; }
      submit.disabled = true;
      submit.textContent = 'Déchiffrement…';
      try {
        dump = await unlockBackup(envelope, pw.value);
        sheet.close();
      } catch (err) {
        submit.disabled = false;
        submit.textContent = 'Déchiffrer';
        if (err?.message === 'MOT_DE_PASSE') {
          error.textContent = 'Mot de passe incorrect. Vérifiez la saisie (majuscules, accents) et réessayez.';
          pw.select();
        } else {
          console.error(err);
          error.textContent = err?.message || 'Sauvegarde illisible.';
        }
      }
    } },
      h('p', {}, 'Cette sauvegarde est chiffrée. Saisissez le mot de passe choisi lors de son export.'),
      field('Mot de passe', pw),
      showToggle([pw]),
      error,
      h('div', { class: 'form-actions' },
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => sheet.close() }, 'Annuler'),
        submit));
    const sheet = openSheet('Restaurer une sauvegarde', form, { onClose: () => { pw.value = ''; resolve(dump); } });
    setTimeout(() => pw.focus(), 300);
  });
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
  const settings = await getSettings();
  const status = h('span', { class: 'save-status muted', 'aria-live': 'polite' });

  // QA-006: serialized saves of a copy of the single, always up-to-date `settings` object
  // (the object is never replaced by an older snapshot returned by a save).
  // QA-008: synchronous emergency copy on pagehide / background, re-applied on next load.
  const DRAFT = 'settings';
  // No timestamp in settings (backup format unchanged): a draft only exists while a save is pending.
  const recovered = takeNewerDraft(DRAFT, null);
  if (recovered) Object.assign(settings, recovered);
  let chain = Promise.resolve(), pending = 0, unsaved = !!recovered;
  const persist = () => {
    unsaved = false;
    pending++;
    const snapshot = { ...settings };
    chain = chain.then(() => saveSettings(snapshot)).then(() => {
      pending--;
      if (!pending && !unsaved) {
        clearDraft(DRAFT);
        status.textContent = 'Enregistré';
        setTimeout(() => { status.textContent = ''; }, 1500);
      }
    }).catch(err => {
      pending--;
      unsaved = true;
      console.error(err);
      toast("Erreur d'enregistrement des réglages", 'error');
    });
    return chain;
  };
  const persistDebounced = debounce(persist, 500);
  const persistLater = Object.assign(() => { unsaved = true; persistDebounced(); },
    { flush: () => { if (unsaved) persistDebounced.flush(); } });
  const onHide = () => {
    if (!document.body.contains(status)) { // screen left: stop listening
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
      return;
    }
    if (unsaved || pending) writeDraft(DRAFT, { ...settings });
    persistLater.flush();
  };
  const onVisibility = () => { if (document.visibilityState === 'hidden') onHide(); };
  const removeFlushHook = addFlushHook(() => {
    if (!document.body.contains(status)) return removeFlushHook();
    if (unsaved || pending) writeDraft(DRAFT, { ...settings });
    persistLater.flush();
    return chain;
  });
  const onRoute = () => { persistLater.flush(); removeFlushHook(); window.removeEventListener('hashchange', onRoute); };
  window.addEventListener('hashchange', onRoute);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onHide);
  if (recovered) persist();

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
      unsaved = true;
      persist(); // discrete event (end of stroke): saved at once (QA-007)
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
    const r = await openBackupExport();
    if (!r) return;
    toast(`Sauvegarde chiffrée exportée (${r.count.patients} patients, ${r.count.bilans} bilans)`, 'success');
    refreshBackupInfo();
  };

  const doImport = async () => {
    const file = await pickBackupFile();
    if (!file) return;
    try {
      const opened = await openBackupFile(file);
      const dump = opened.encrypted ? await unlockBackupSheet(opened.envelope) : opened.dump;
      if (!dump) return;
      const plainWarning = opened.encrypted ? '' :
        ' Attention : ce fichier est une ancienne sauvegarde NON chiffrée. Après la restauration, supprimez-le ' +
        '(et ses copies : e-mails, cloud, téléchargements) puis exportez une nouvelle sauvegarde chiffrée.';
      const rejected = dump.rejected ? ` ${dump.rejected} élément(s) invalide(s) seront ignorés.` : '';
      const ok = await confirmDialog(
        `Restaurer ${dump.patients.length} patient(s) et ${dump.bilans.length} bilan(s) du ${formatDateFR(dump.exportedAt) || '?'} ? ` +
        'Les données seront fusionnées avec celles de cet appareil (la version la plus récente de chaque fiche est conservée).' +
        rejected + plainWarning,
        { title: 'Restaurer une sauvegarde', okLabel: 'Restaurer' });
      if (!ok) return;
      const r = await importAll(dump, { merge: true });
      toast(`Restauration terminée : ${r.patients} patient(s), ${r.bilans} bilan(s) importés`, 'success');
      if (!opened.encrypted) {
        toast('Pensez à supprimer l’ancien fichier de sauvegarde non chiffré et à exporter une sauvegarde chiffrée.',
          'warning', { duration: 10000 });
      }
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
        h('p', { class: 'muted small' }, 'La sauvegarde est un fichier chiffré par un mot de passe que vous choisissez. ' +
          'Elle sert aussi à transférer vos données vers un autre téléphone : export ici, puis « Restaurer » sur l’autre appareil.'),
        h('div', { class: 'row-actions' },
          h('button', { type: 'button', class: 'btn btn-primary', onclick: doExport }, 'Exporter une sauvegarde'),
          h('button', { type: 'button', class: 'btn', onclick: doImport }, 'Restaurer un fichier')),
        h('p', { class: 'muted small' }, 'L’import ajoute les données du fichier à celles de l’appareil : ' +
          'un patient supprimé depuis cette sauvegarde réapparaîtra.')),

      h('section', { class: 'card card-note' },
        h('h2', { class: 'card-title' }, 'Confidentialité'),
        h('p', {}, 'Les données de vos patients sont stockées uniquement sur cet appareil, dans le navigateur. ' +
          'Aucune donnée n’est envoyée sur Internet : pas de serveur, pas de compte, pas de synchronisation.'),
        h('p', {}, 'Chaque téléphone (iPhone ou Android) possède ses propres données. Pour les transférer d’un appareil ' +
          'à l’autre : exportez une sauvegarde chiffrée sur le premier, puis restaurez-la sur le second avec le même mot de passe.'),
        h('p', {}, 'Protégez l’appareil par un code de verrouillage et sauvegardez régulièrement. La suppression de ' +
          'l’application ou des données du navigateur efface définitivement les bilans non sauvegardés.'),
        h('p', {}, 'En tant que responsable du traitement (RGPD), vous devez informer vos patients de l’enregistrement de ' +
          'leurs données, fixer et respecter une durée de conservation, et répondre aux demandes d’effacement ' +
          '(la suppression d’un patient efface aussi tous ses bilans).'),
        h('p', {}, 'Les PDF générés contiennent des données de santé : pour les transmettre, privilégiez une messagerie ' +
          'sécurisée de santé (MSSanté) plutôt qu’un e-mail classique ou une messagerie grand public.'),
        h('p', { class: 'muted small' }, 'Installation : sur iPhone, Safari → Partager → « Sur l’écran d’accueil » ; ' +
          'sur Android, Chrome → menu → « Installer l’application ».')),

      h('div', { class: 'danger-zone' },
        h('button', { type: 'button', class: 'btn btn-danger btn-block', onclick: doWipe }, 'Effacer toutes les données'))));
}
