// Fiche papier (V1.1) : « Fiche papier vierge » (liste des patients) et « Fiche papier pré-remplie »
// (fiche patient), dans Chromium (émulation mobile), via le vrai mécanisme de téléchargement (sharePdf).
// Usage : node t9-fiche-papier.js   (serveur statique de l'application sur KB_URL, défaut http://127.0.0.1:8765/)
const L = require('./lib');
const { check, shot, goto, waitView, capturePdf } = L;
const fs = require('fs');

const pagesOf = file => (fs.readFileSync(file).toString('latin1').match(/\/Type \/Page\b/g) || []).length;
const LONG = 'Anticonstitutionnellementextraordinairement-Delaroche-Saint-Martin de la Grande Vallée';

(async () => {
  const { browser, page, errors } = await L.launch();
  try {
    // 1. Liste vide : fiche vierge sans réglages
    await goto(page, '#/');
    await waitView(page, 'patients');
    const btn = page.locator('button', { hasText: 'Fiche papier vierge' });
    check('F1', 'Bouton « Fiche papier vierge » sur la liste des patients', await btn.count() === 1);
    await shot(page, 't9-liste-vide');
    let pdf = await capturePdf(page, () => btn.click(), 't9-fiche-vierge');
    check('F2', 'Nom de fichier fiche vierge', pdf.suggested === 'fiche-bilan-vierge.pdf', pdf.suggested);
    check('F3', 'Fiche vierge : 1 page', pagesOf(pdf.path) === 1, `${pagesOf(pdf.path)} page(s)`);

    // 2. Réglages du cabinet (très longs) + logo
    await page.click('a[href="#/reglages"]');
    await waitView(page, 'settings');
    const cab = { nomCabinet: `Cabinet fictif ${LONG}`, praticien: 'Camille Martin', titre: 'Masseur-kinésithérapeute D.E.',
      adresse: `1 rue ${LONG}`, codePostal: '00000', ville: 'Exempleville', telephone: '00 00 00 00 00', email: 'contact@exemple.invalid' };
    for (const [k, v] of Object.entries(cab)) await page.fill(`input[name="${k}"]`, v);
    await page.locator('input[name="email"]').blur();
    const png = L.makePng(240, 120, (x, y) => [15 + (x % 60), 118, 110 + (y % 40), 255]);
    await page.setInputFiles('#logo-file', { name: 'logo.png', mimeType: 'image/png', buffer: png });
    await page.waitForSelector('.logo-preview img', { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(1200);

    // 3. Patient au nom très long
    await page.goto(L.BASE + '#/');
    await waitView(page, 'patients');
    await page.locator('button', { hasText: 'Nouveau patient' }).first().click();
    await page.waitForSelector('.sheet input[name="nom"]');
    await page.waitForTimeout(350);
    await page.fill('.sheet input[name="nom"]', `Exemple-${LONG}`);
    await page.fill('.sheet input[name="prenom"]', `Jeanne ${LONG}`);
    await page.fill('.sheet input[name="dateNaissance"]', '1958-04-12');
    await page.selectOption('.sheet select[name="sexe"]', 'F');
    await page.fill('.sheet input[name="profession"]', `Profession ${LONG}`);
    await page.fill('.sheet input[name="medecinPrescripteur"]', `Dr Fictif ${LONG}`);
    await page.click('.sheet button[type="submit"]');
    await waitView(page, 'patient');
    await page.waitForTimeout(300);
    const pre = page.locator('button', { hasText: 'Fiche papier pré-remplie' });
    check('F4', 'Bouton « Fiche papier pré-remplie » sur la fiche patient', await pre.count() === 1);
    await shot(page, 't9-fiche-patient', { full: true });
    pdf = await capturePdf(page, () => pre.click(), 't9-fiche-preremplie');
    check('F5', 'Nom de fichier fiche pré-remplie', /^fiche-bilan-EXEMPLE-ANTICON[A-Z-]*-Jeanne-[A-Za-z-]+\.pdf$/.test(pdf.suggested) && pdf.suggested.length < 100, pdf.suggested);
    check('F6', 'Fiche pré-remplie (nom, réglages très longs, logo) : 1 page', pagesOf(pdf.path) === 1, `${pagesOf(pdf.path)} page(s)`);

    // 4. Liste non vide : le bouton vierge reste disponible (réglages renseignés -> en-tête du cabinet)
    await page.goto(L.BASE + '#/');
    await waitView(page, 'patients');
    await page.waitForTimeout(1700); // verrou anti double appui
    pdf = await capturePdf(page, () => page.locator('button', { hasText: 'Fiche papier vierge' }).click(), 't9-fiche-vierge-cabinet');
    check('F7', 'Fiche vierge avec réglages : 1 page', pagesOf(pdf.path) === 1, `${pagesOf(pdf.path)} page(s)`);
    await shot(page, 't9-liste');
    check('F8', 'Aucune erreur console', errors.filter(e => !/Service Worker|Service worker/.test(e)).length === 0, errors.join(' | '));
  } catch (e) {
    check('F0', 'Exécution sans exception', false, e.stack);
  } finally {
    L.saveResults('t9-fiche-papier');
    await browser.close();
  }
})();
