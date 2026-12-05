// Sauvegarde : export -> effacer tout -> import -> données restaurées ; fichiers invalides ; suppression patient
// Pré-requis : out/state-after-parcours.json (produit par t1-parcours.js)
const L = require('./lib');
const { check, shot, goto, waitView, idb } = L;
const fs = require('fs');
const path = require('path');

const norm = d => JSON.stringify({
  patients: [...d.patients].sort((a, b) => a.id.localeCompare(b.id)),
  bilans: [...d.bilans].sort((a, b) => a.id.localeCompare(b.id)),
  settings: d.settings,
});

(async () => {
  const seed = JSON.parse(fs.readFileSync(path.join(L.OUT, 'state-after-parcours.json'), 'utf8'));
  const { browser, page, errors, dialogs } = await L.launch();
  try {
    await goto(page, '#/');
    await page.evaluate(async d => (await import('./js/db.js')).importAll(d, { merge: false }), seed);
    await goto(page, '#/');
    await page.reload(); await waitView(page, 'patients');
    const banner = await page.locator('.banner-warning').count();
    check('B0.1', 'Bandeau « Aucune sauvegarde effectuée » affiché sur la liste', banner === 1);
    await shot(page, '20-liste-bandeau-sauvegarde');

    // ---- export via réglages (sauvegarde chiffrée) ----
    const PW = 'Kiné-Bilan 2026 été';
    await page.click('a[href="#/reglages"]'); await waitView(page, 'settings');
    await page.locator('button', { hasText: 'Exporter une sauvegarde' }).click();
    await page.waitForSelector('.sheet input[name="backup-password"]'); await page.waitForTimeout(350);
    await shot(page, '20b-export-motdepasse');
    // mot de passe trop court / non concordant
    await page.fill('.sheet input[name="backup-password"]', 'court');
    await page.fill('.sheet input[name="backup-password-confirm"]', 'court');
    await page.locator('.sheet button[type="submit"]').click(); await page.waitForTimeout(200);
    check('B1.0a', 'Export : mot de passe < 8 caractères refusé', /au moins 8/.test(await page.locator('.sheet [role="alert"]').textContent()));
    await page.fill('.sheet input[name="backup-password"]', PW);
    await page.fill('.sheet input[name="backup-password-confirm"]', PW + 'x');
    await page.locator('.sheet button[type="submit"]').click(); await page.waitForTimeout(200);
    check('B1.0b', 'Export : mots de passe différents refusés', /ne correspondent pas/.test(await page.locator('.sheet [role="alert"]').textContent()));
    await page.fill('.sheet input[name="backup-password-confirm"]', PW);
    const t0 = Date.now();
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.locator('.sheet button[type="submit"]').click()]);
    const bk = path.join(L.OUT, 'sauvegarde.json');
    await dl.saveAs(bk);
    check('B1.1', 'Export : fichier téléchargé', fs.existsSync(bk), `${dl.suggestedFilename()} en ${Date.now() - t0} ms`);
    const raw = fs.readFileSync(bk, 'utf8');
    const env = JSON.parse(raw);
    check('B1.4', 'Sauvegarde chiffrée (AES-GCM / PBKDF2) : aucune donnée lisible en clair', env.format === 'encrypted' && /PBKDF2/.test(env.kdf) && !raw.includes('ARTAGNAN') && !raw.includes('Cabinet'), `format=${env.format} kdf=${env.kdf} iter=${env.iter}`);
    await page.waitForTimeout(500);
    const info = await page.locator('.card p.muted').filter({ hasText: 'sauvegarde' }).first().textContent();
    check('B1.5', 'Date de dernière sauvegarde mise à jour', /Dernière sauvegarde/.test(info), info);
    // export en clair (ancien format) pour test de compatibilité
    const plainDump = await page.evaluate(async () => (await import('./js/db.js')).exportAll());
    const bkPlain = path.join(L.OUT, 'sauvegarde-ancien-format.json');
    fs.writeFileSync(bkPlain, JSON.stringify(plainDump));
    check('B1.3', 'Données exportables identiques aux données de départ', norm(plainDump) === norm(seed));
    const dump = plainDump;
    check('B1.2', 'Contenu complet (patients, bilans, réglages avec logo+signature)',
      dump.patients.length === seed.patients.length && dump.bilans.length === seed.bilans.length && !!dump.settings.logo && !!dump.settings.signature,
      `${dump.patients.length} patients, ${dump.bilans.length} bilans`);

    // ---- effacer tout ----
    await page.locator('button', { hasText: 'Effacer toutes les données' }).click();
    await page.waitForSelector('.modal'); await page.waitForTimeout(250);
    await shot(page, '21-confirm-effacer');
    await page.locator('.modal button', { hasText: 'Continuer' }).click();
    await page.waitForTimeout(400);
    await page.locator('.modal button', { hasText: 'Tout effacer' }).click();
    await waitView(page, 'patients');
    const p0 = await idb(page, 'patients'), b0 = await idb(page, 'bilans'), s0 = await idb(page, 'settings');
    check('B2.1', 'Effacement : bases vides (patients, bilans, réglages)', p0.length === 0 && b0.length === 0 && s0.length === 0, `${p0.length}/${b0.length}/${s0.length}`);
    check('B2.2', 'Écran « Aucun patient » après effacement', await page.locator('text=Aucun patient').count() > 0);

    // ---- import ----
    await page.click('a[href="#/reglages"]'); await waitView(page, 'settings');
    const doImport = async (file, password) => {
      dialogs.length = 0;
      const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.locator('button', { hasText: 'Restaurer un fichier' }).click()]);
      await fc.setFiles(file);
      await page.waitForTimeout(500);
      if (password !== undefined && await page.locator('.sheet input[name="backup-unlock"]').count()) {
        await page.fill('.sheet input[name="backup-unlock"]', password);
        await page.locator('.sheet button[type="submit"]').click();
        await page.waitForTimeout(password === PW ? 3000 : 3000);
      }
    };
    // mauvais mot de passe
    await doImport(bk, 'mauvais mot de passe');
    const errPw = await page.locator('.sheet [role="alert"]').textContent().catch(() => '');
    check('B3.0', 'Import chiffré : mauvais mot de passe → message clair, nouvel essai possible', /Mot de passe incorrect/.test(errPw), errPw);
    await page.fill('.sheet input[name="backup-unlock"]', PW);
    await page.locator('.sheet button[type="submit"]').click();
    await page.waitForTimeout(3000);
    const modalTxt = await page.locator('.modal .modal-text').textContent().catch(() => '');
    check('B3.1', 'Import : confirmation avec résumé', /4 patient\(s\) et 2 bilan\(s\)/.test(modalTxt), modalTxt.slice(0, 120));
    await page.locator('.modal button', { hasText: 'Restaurer' }).click();
    await page.waitForTimeout(1000);
    const toastTxt = await page.locator('.toast').allTextContents();
    check('B3.2', 'Import : message de succès', toastTxt.some(t => /Restauration terminée/.test(t)), toastTxt.join(' | '));
    const after = await page.evaluate(async () => (await import('./js/db.js')).exportAll());
    check('B3.3', 'Données restaurées à l’identique (patients, bilans, réglages)', norm(after) === norm(seed),
      norm(after) === norm(seed) ? '' : JSON.stringify({ p: after.patients.length, b: after.bilans.length, s: Object.keys(after.settings).filter(k => after.settings[k] !== seed.settings[k]) }));
    const v = await page.inputValue('input[name="nomCabinet"]');
    check('B3.4', 'Écran réglages rafraîchi après import', v === seed.settings.nomCabinet, v);
    await page.goto(L.BASE + '#/'); await waitView(page, 'patients');
    await page.reload(); await waitView(page, 'patients');
    check('B3.5', 'Liste patients restaurée', await page.locator('.list .list-item').count() === 4);

    // ---- import idempotent (merge) ----
    await page.click('a[href="#/reglages"]'); await waitView(page, 'settings');
    await doImport(bkPlain);
    const mt = await page.locator('.modal .modal-text').textContent().catch(() => '');
    await page.locator('.modal button', { hasText: 'Restaurer' }).click();
    await page.waitForTimeout(800);
    const t2 = await page.locator('.toast').allTextContents();
    check('B3.6', 'Ré-import (ancien format JSON en clair, compatibilité) : accepté, aucun doublon', (await idb(page, 'patients')).length === 4, mt.slice(0, 150));

    // ---- invalid files ----
    const invalid = {
      'pas-json.json': 'ceci n\'est pas du JSON {',
      'autre-app.json': JSON.stringify({ app: 'autre', patients: [], bilans: [] }),
      'incomplet.json': JSON.stringify({ app: 'kinebilan', version: 1 }),
      'vide.json': '',
      'tableau.json': '[]',
      'null.json': 'null',
      'chiffre-tronque.json': JSON.stringify({ app: 'kinebilan', format: 'encrypted', v: 1, kdf: 'PBKDF2-SHA256', iter: 600000, salt: 'AAAA', iv: 'AAAA' }),
      'patients-corrompus.json': JSON.stringify({ app: 'kinebilan', version: 1, patients: [null, 42, 'x', { nom: 'SansId' }], bilans: [{ id: 'b-x', patientId: 'inconnu', data: 'pas un objet', modules: 'epaule' }] }),
    };
    for (const [name, content] of Object.entries(invalid)) {
      const p = path.join(L.OUT, name);
      fs.writeFileSync(p, content);
      await page.goto(L.BASE + '#/reglages'); await waitView(page, 'settings');
      const nErr = errors.filter(e => /pageerror/.test(e)).length;
      await doImport(p);
      const modal = await page.locator('.modal').count();
      if (modal) {
        const txt = await page.locator('.modal .modal-text').textContent();
        await page.locator('.modal button', { hasText: 'Restaurer' }).click();
        await page.waitForTimeout(800);
        const ts = await page.locator('.toast').allTextContents();
        const signaled = /invalide\(s\) seront ignorés/.test(txt);
        check(`B4.${name}`, `Import partiellement invalide « ${name} » : éléments invalides signalés et ignorés`, signaled, `confirmation : « ${txt.slice(0, 160)} » puis : ${ts.slice(-1).join(' | ')}`);
      } else {
        const ts = await page.locator('.toast').allTextContents();
        check(`B4.${name}`, `Import invalide « ${name} » : message d’erreur clair, pas de plantage`, ts.slice(-1).some(t => /JSON invalide|pas une sauvegarde|incomplète|corrompue|non reconnu|illisible|endommagée/i.test(t)) && errors.filter(e => /pageerror/.test(e)).length === nErr, ts.join(' | '));
      }
    }
    // data still intact
    const after2 = await page.evaluate(async () => (await import('./js/db.js')).exportAll());
    check('B4.9', 'Données intactes après imports invalides', after2.patients.length >= 4 && after2.bilans.length >= 2, `${after2.patients.length} patients, ${after2.bilans.length} bilans`);
    // Does the corrupted bilan break the list / patient screen ?
    const orphan = after2.bilans.find(b => b.id === 'b-x');
    if (orphan) {
      await page.goto(L.BASE + '#/'); await waitView(page, 'patients');
      await page.goto(L.BASE + '#/bilan/b-x/complet'); await page.waitForTimeout(1500);
      await shot(page, '22-bilan-corrompu');
      const content = await page.locator('#app').textContent();
      check('B4.10', 'Bilan importé corrompu (data non-objet, patient inconnu) : écran ne plante pas', !/Une erreur est survenue/.test(content) && await page.locator('.be-root, .be-error').count() > 0, content.slice(0, 120));
    }

    // ---- suppression patient ----
    const ids = JSON.parse(fs.readFileSync(path.join(L.OUT, 'ids.json'), 'utf8'));
    await page.goto(L.BASE + '#/patient/' + encodeURIComponent(ids.patientId)); await waitView(page, 'patient');
    await page.locator('button', { hasText: 'Supprimer le patient' }).click();
    await page.waitForSelector('.modal'); await page.waitForTimeout(250);
    const msg = await page.locator('.modal .modal-text').textContent();
    await page.locator('.modal button', { hasText: 'Supprimer' }).click();
    await waitView(page, 'patients');
    const ps = await idb(page, 'patients'), bs = await idb(page, 'bilans');
    check('B5.1', 'Suppression patient : patient et ses bilans supprimés (droit à l’effacement)', !ps.some(p => p.id === ids.patientId) && !bs.some(b => b.patientId === ids.patientId), msg);
  } catch (e) {
    check('FATAL', 'Exception', false, e.stack);
    await shot(page, 'zz-fatal-sauvegarde').catch(() => {});
  } finally {
    const errs = errors.filter(e => !/Service Worker registration blocked|Service worker non enregistré/.test(e));
    fs.writeFileSync(path.join(L.OUT, 'sauvegarde-console.txt'), errors.join('\n'));
    check('B9.1', 'Aucune pageerror', !errs.some(e => /pageerror/.test(e)), errs.filter(e => /pageerror/.test(e)).slice(0, 3).join(' || '));
    L.saveResults('t2-sauvegarde');
    await browser.close();
  }
})();
