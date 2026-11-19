# KinéBilan — Audit de sécurité V1 (Agent 6 « Sécurité et données »)

Date : 19/11/2026. Branche : `worktree-agent-ab812e766f511b1e2`, basée sur `ccr-0a60d935-x0rqsl` (b5b2a21).
Périmètre : lecture de tous les `js/**/*.js`, `index.html`, `sw.js`, `vendor/pdfmake` (recherche ciblée).

Échelle de gravité : **Critique** / **Élevée** / **Moyenne** / **Faible** / **Info**.

## 1. Constats et corrections

| # | Risque | Gravité | État |
|---|---|---|---|
| 1 | **Sauvegarde exportée en JSON clair** : toutes les données de santé lisibles par toute personne ou tout service (e-mail, cloud, Téléchargements) qui voit passer le fichier. | Critique | **Corrigé** : chiffrement obligatoire (PBKDF2-SHA256 600 000 itérations, sel 16 o aléatoire → AES-GCM 256, IV 12 o aléatoire). Aucune option d'export en clair dans l'interface. |
| 2 | **Import non validé** : `importAll` acceptait n'importe quelle forme. Types inattendus (`nom` objet, `data` chaîne…) → plantage des écrans (déni de service local) ; clés `__proto__` / `constructor` copiées par affectation dans les réglages. | Élevée | **Corrigé** dans `backup.js` (`validateDump`) : copie profonde avec liste noire `__proto__`/`constructor`/`prototype`, profondeur max, nombres finis uniquement ; champs patient/bilan typés et normalisés (dates, énumérations, `modules` = chaînes, sections = objets) ; réglages en liste blanche ; éléments sans id rejetés et signalés. `db.js` non modifié. Testé avec un fichier hostile : aucune pollution de prototype. |
| 3 | **Logo / signature importés non contrôlés** : une URL distante (`https://…/beacon.png`) dans une sauvegarde piégée aurait été chargée à chaque ouverture des réglages (balise de suivi : IP, horaires) ; SVG possible. | Moyenne | **Corrigé** : seules les dataURL `image/png|jpeg|webp|gif` en base64 ≤ 3 Mo sont acceptées à l'import ; CSP `img-src 'self' data: blob:` bloque de toute façon les images distantes. |
| 4 | **Absence de Content-Security-Policy** : aucune défense en profondeur contre une injection future ou un script tiers. | Moyenne | **Corrigé** : CSP en `<meta>` (voir §2) + `referrer no-referrer`. |
| 5 | **Service worker** : toute navigation réussie dans la portée (ex. ouvrir `docs/exemple-bilan.pdf`) **remplaçait l'`index.html` en cache** → application cassée hors ligne ; ces navigations recevaient aussi le shell au lieu du fichier. | Moyenne (disponibilité) | **Corrigé** (`sw.js`, hors liste de fichiers autorisés mais nécessaire) : seules les navigations vers la racine / `index.html` sont servies et mises en cache. Le SW ne traite déjà que les GET same-origin et ne met en cache que les réponses `basic`. |
| 6 | **`js/crypto.js` hors du précache** : importé statiquement par `backup.js`, il aurait manqué hors ligne après une seule visite → toute l'application ne démarrait plus. | Élevée (disponibilité) | **Corrigé** : ajouté à `PRECACHE` dans `sw.js`. Testé : export chiffré hors ligne après une seule visite. |
| 7 | **Choix du logo** : aucun contrôle de type ni de taille (SVG, fichiers énormes). | Faible | **Corrigé** : type `image/*` hors SVG, ≤ 15 Mo ; l'image est toujours ré-encodée en PNG de 400 px via un canvas (supprime métadonnées EXIF/GPS). |
| 8 | `innerHTML` / `insertAdjacentHTML` / `outerHTML` / `document.write` | Info | **Aucun usage** dans le code applicatif. `h()` crée des nœuds texte ; `bodyChartToSVG` échappe les attributs et textes. |
| 9 | `eval` / `new Function` | Info | Aucun dans le code applicatif. pdfmake 0.2.23 contient `new Function("return this")` dans des `try/catch` (polyfill `globalThis`) : **testé sous CSP sans `'unsafe-eval'` → PDF généré, aucune violation**. |
| 10 | Liens `target=_blank` sans `rel` | Info | Aucun lien de ce type. `sharePdf` fait `window.open(blobURL, '_blank')` (blob même origine, sans risque d'opener tiers) ; les liens de téléchargement ont `rel=noopener`. |
| 11 | Requêtes vers d'autres origines | Info | Aucune (`fetch`/XHR absents du code applicatif ; seul le SW refait les requêtes same-origin). CSP `connect-src 'self'` bloque toute tentative future (testé). |
| 12 | Données sensibles dans `localStorage` / `console.log` | Faible | Aucun `localStorage`/`sessionStorage`. Les `console.error(err)` / `console.warn` n'affichent que des erreurs techniques, pas de fiches patients. Le mot de passe n'est jamais stocké ni journalisé ; les champs sont vidés à la fermeture de la feuille. |
| 13 | `KIND_BY_ID[m.kind]` (`js/ui/body-paths.js`) : une marque importée de type `"constructor"` passe le test (propriété héritée) → libellé « undefined ». | Faible | **Non corrigé** (fichier hors périmètre). Recommandation : `Object.hasOwn(KIND_BY_ID, m.kind)`. |
| 14 | Lien `tel:` construit avec le téléphone du patient | Info | Sans risque (préfixe `tel:` imposé, attribut posé par `setAttribute`). |

## 2. Content-Security-Policy retenue (index.html)

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:;
font-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; media-src 'none';
object-src 'none'; frame-src blob:; base-uri 'self'; form-action 'none'
```

Vérifications réelles dans Chromium (Playwright, `test-csp-variants.js`) :
- `eval` et `new Function` dans un script de la page → **bloqués** (EvalError) ; pdfmake fonctionne quand même → `'unsafe-eval'` **inutile**.
- Script inline injecté → bloqué ; `fetch('https://example.com')` → bloqué.
- Sans `'unsafe-inline'` en `style-src` : 37 violations `style-src-attr` (attributs `style` posés par `h()` dans `utils.js`, ex. couleur de l'EVA) et la couleur n'est plus appliquée → `'unsafe-inline'` conservé **pour les styles uniquement** (risque faible : pas d'injection HTML possible). Remplacer `style: '...'` par `el.style.setProperty()` permettrait de le retirer.
- `frame-src blob:` : réservé à un éventuel aperçu PDF en iframe (non utilisé aujourd'hui).
- `frame-ancestors` est ignoré en `<meta>` : non applicable sur GitHub Pages (pas d'en-têtes HTTP personnalisables).
- Parcours sans aucune violation : liste, fiche, éditeur de bilan (sections dépliées, EVA, schéma corporel), génération du PDF bilan (blob reçu, %PDF), réglages, export, import.

## 3. Sauvegarde chiffrée — choix

- Enveloppe conforme au contrat : `{ app:'kinebilan', format:'encrypted', v:1, kdf:'PBKDF2-SHA256', iter, salt, iv, data }` (base64).
  À la lecture, `iter` doit être un entier entre 100 000 et 10 000 000 (un fichier piégé ne peut ni affaiblir ni geler l'appareil).
- Mot de passe ≥ 8 caractères + confirmation, indicateur de robustesse (`<meter>` natif + libellé), avertissement
  « Sans ce mot de passe, la sauvegarde est définitivement illisible ; conservez-le en lieu sûr ».
- Échec d'authentification GCM (mauvais mot de passe **ou fichier altéré**) → `Error('MOT_DE_PASSE')` → « Mot de passe incorrect », réessai possible.
- **Extension `.json`** (`kinebilan-sauvegarde-AAAA-MM-JJ.json`, `application/json`) plutôt que `.kbk` : sur iOS, le
  sélecteur de fichiers grise les extensions sans type (UTI) connu, ce qui rendrait l'import impossible sur iPhone ;
  Chrome Android n'autorise le partage ni de `.json` ni de `.kbk` (repli identique sur téléchargement). Le contenu
  étant une enveloppe JSON, `.json` est exact et compatible avec le filtre d'import des anciens fichiers.
- Anciens fichiers en clair : toujours importables (après validation), avec avertissement dans la confirmation et
  un rappel de supprimer l'ancien fichier (et ses copies) puis d'exporter une sauvegarde chiffrée.

## 4. Risques résiduels (acceptés en V1)

| Risque | Gravité | Commentaire |
|---|---|---|
| Données **non chiffrées au repos** dans IndexedDB | Moyenne | Protection = verrouillage du téléphone (chiffrement natif iOS/Android). PIN applicatif hors V1. |
| Attaque hors ligne par force brute d'un fichier volé | Moyenne | Impossible de limiter les essais sur un fichier ; atténué par PBKDF2 600 000 itérations et l'incitation à une phrase de passe longue. |
| Mot de passe oublié = sauvegarde perdue | Moyenne | Par conception (pas de séquestre) ; avertissement explicite. |
| **PDF en clair** partagés (e-mail, messageries) | Moyenne | Texte de confidentialité : privilégier MSSanté. |
| Métadonnées du fichier chiffré (date dans le nom, taille) | Faible | Le nombre de patients n'est pas visible. |
| `style-src 'unsafe-inline'` | Faible | Voir §2. |
| Validation de l'import limitée à la structure (pas au schéma de chaque champ clinique) | Faible | Les valeurs restent des données JSON simples affichées en texte ; un champ de forme inattendue peut s'afficher vide. |
| Précache incomplet : `js/schema/*` (common, modules, scales, helpers), `js/pdf/build.js`, `js/pdf/format.js`, `js/ui/body-paths.js`… absents de `PRECACHE` | Moyenne (disponibilité) | Mis en cache seulement à la première utilisation en ligne : un éditeur de bilan ou un PDF jamais ouvert en ligne échouera hors ligne. **À compléter par le propriétaire de `sw.js`** (ainsi que les nouveaux fichiers V1 : exercices, programme, automatisations). |
| Clickjacking (pas de `frame-ancestors` possible) | Faible | Le stockage tiers partitionné des navigateurs récents empêche un site tiers d'afficher les données ; actions destructrices à double confirmation. |

## 5. Recommandations hors V1

1. Verrouillage applicatif (PIN / biométrie via WebAuthn) et chiffrement des données au repos (clé dérivée du PIN).
2. Rappel de sauvegarde lié au volume de données modifiées, et option « vérifier une sauvegarde » (déchiffrement test sans import).
3. Remplacer les attributs `style` posés par `h()` par `el.style.setProperty` puis retirer `'unsafe-inline'`.
4. Purge automatique proposée selon une durée de conservation paramétrable (RGPD), journal local des suppressions.
5. PDF protégé par mot de passe (pdfmake ne le permet pas nativement) ou envoi par MSSanté documenté.
6. Mettre à jour `docs/ARCHITECTURE.md` : nouvelle API `backup.js` (`exportBackup({ password })`, `openBackupFile`,
   `unlockBackup`, `validateDump`), `crypto.passwordStrength`, `settings.openBackupExport()`.

## 6. Tests réalisés (Chromium, émulation Pixel 5) — scripts dans ce dossier

- `test-backup-csp.js` : 34 vérifications OK — export chiffré (fichier intercepté, aucun nom / note / téléphone /
  cabinet en clair, iter 600 000, sel 16 o, IV 12 o), refus < 8 caractères et confirmation différente, effacement
  total, import mauvais puis bon mot de passe → données restaurées (patient, bilan, réglages, logo), ancien JSON clair
  hostile importé et assaini (prototype non pollué, types neutralisés, logo distant et SVG refusés), rappel de
  sauvegarde → feuille mot de passe, fichier chiffré altéré rejeté, **0 violation CSP**, 0 erreur console.
- `test-csp-variants.js` : justification de la CSP (eval bloqué + PDF OK ; nécessité de `'unsafe-inline'` en style).
- `test-offline.js` : export chiffré hors ligne après une seule visite (crypto.js précaché).
