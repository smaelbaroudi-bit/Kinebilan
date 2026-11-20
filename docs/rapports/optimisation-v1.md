# KinéBilan — Rapport « Optimisation et évolutivité » (Agent 8)

_20/11/2026. Analyse seule : aucun fichier du dépôt n'a été modifié. Branche `ccr-0a60d935-x0rqsl`. La série principale de mesures a été faite sur `eb3377d`. Les commits QA-001 à QA-005 (`843c57a` → `5ca068f`, 11:00 UTC) sont arrivés pendant le passage, donc toutes les mesures PDF ont été **refaites sur `5ca068f`**._

## 0. Méthode

- **Navigateur** : Chromium headless (Playwright). Contexte mobile 390×844, DPR 3, `isMobile`, `hasTouch`.
- **Ralentissements par CDP** : CPU ×4 avec `Emulation.setCPUThrottlingRate` sur toutes les mesures, sauf indication « ×1 ». Réseau avec `Network.emulateNetworkConditions`, deux profils :
  - **Slow 3G** (profil DevTools) : 2 000 ms de latence, 50 ko/s.
  - **Fast 3G** : 562 ms de latence, 180 ko/s.
- **Serveur** : un petit serveur statique Node remplace `python3 -m http.server`. Il imite GitHub Pages (gzip, `Cache-Control: max-age=600`) et compte les octets envoyés côté serveur. C'est le seul moyen de voir aussi les requêtes du service worker. Le serveur sait aussi produire en mémoire une « v2 » pour le test de mise à jour (le disque n'est pas modifié). Il a été arrêté à la fin.
- **Jeu de données** : généré par script dans la page avec l'API `db.js` réelle.
  - 200 patients × 3 bilans (initial, intermédiaire, final), soit 600 bilans.
  - Dans chaque bilan, **les 12 modules sont actifs et tous les champs remplis** : 58 sections et 376 champs, tous les questionnaires complets, 8 marques sur le schéma corporel, des textes longs et un programme de 6 exercices proposé par `suggestExercises`.
  - Réglages avec un logo et une signature PNG de 600×200.
  - C'est une **borne haute volontaire** : un bilan réel compte 1 à 3 modules et beaucoup de champs vides.
- **Chronométrage** :
  - Temps d'affichage : `performance.now()` à l'insertion de `#app > .view[data-route=…]`, détectée par un MutationObserver.
  - Interactions : `click()` ou évènement `input`, puis attente de la frame suivante (`requestAnimationFrame` + `setTimeout 0`). On mesure donc le gestionnaire, le rendu et la frame.
- Scripts et résultats bruts dans `scratchpad/optim/` : `measure.js`, `extra.js`, `pdfonly.js`, `results.json`.

## 1. Performances mesurées

### 1.1 Poids de l'application (fichiers précachés, 66 entrées)

| Groupe | Fichiers | Brut | gzip (≈ transfert GitHub Pages) |
|---|---|---|---|
| pdfmake.min.js | 1 | 1 400 ko | **579 ko** |
| vfs_fonts.js (polices Roboto en base64) | 1 | 855 ko | **465 ko** |
| JS applicatif | 51 | 636 ko | 196 ko |
| CSS | 4 | 54 ko | 13 ko |
| Icônes PNG (pas de gzip) | 4 | 421 ko | **421 ko** (dont 367 ko pour les deux PNG 512) |
| index + manifest | 2 | 3 ko | 1 ko |
| **Total** | | **3,37 Mo** | **≈ 1,68 Mo** |

pdfmake et ses polices pèsent **62 %** du poids compressé, les icônes 25 %.

**Premier chargement réel, tout compris : 2,76 Mo transférés en 83 à 84 requêtes.** 19 fichiers sont téléchargés **deux fois** : une fois par la page, puis une fois par le précache du SW (`cache: 'reload'`), pdfmake compris (+1 Mo).

### 1.2 Temps jusqu'à l'affichage de la liste (premier chargement, base vide, CPU ×4)

| Réseau | Actuel (pdfmake chargé dans `index.html`) | pdfmake retiré d'`index.html` (simulation du chargement paresseux) | Gain |
|---|---|---|---|
| Slow 3G | **25,7 s** (premier affichage « Chargement… » à 4,5 s) | **8,8 s** | −66 % |
| Fast 3G | **7,1 s** | **2,6 s** | −64 % |
| Sans limitation | 0,31 s | — | — |
| **2e chargement (SW, Slow 3G)** | **0,23 s**, 1 requête de 0,9 ko | — | — |

**Cause.** Les `<script defer>` de pdfmake et le `<script type="module">` d'`app.js` partagent la même file d'exécution différée, dans l'ordre du document. **`app.js` ne démarre qu'une fois les 1,04 Mo gzip de pdfmake téléchargés et exécutés** (fin de téléchargement de pdfmake à 25,5 s, liste à 25,7 s).

Deux effets en découlent :
- l'évènement `load` arrive aussi en retard ;
- or c'est lui qui enregistre le SW. Un utilisateur qui ferme l'application avant ce moment n'a **pas de hors-ligne**.

**pdfmake n'est donc pas chargé « au moment voulu »**, il est chargé au démarrage.

Le chargement paresseux mesuré coûte peu : injection dynamique de `pdfmake.min.js` puis `vfs_fonts.js` depuis le cache du SW en **62 ms** (CPU ×4). Cela s'ajoute une seule fois à la première génération de PDF.

### 1.3 Éditeur de bilan (bilan à 12 modules, 58 sections, 376 champs remplis, CPU ×4)

| Mesure | Résultat |
|---|---|
| Ouverture à froid (premier `import()` de l'éditeur) | **251 ms** |
| Ouverture à chaud | **137 ms** (545 nœuds DOM : les corps de section sont rendus à la demande) |
| Ouverture d'une section (58 mesures) | médiane 32 ms, p90 46 ms, max 70 ms (Douleur + schéma corporel) |
| Tap sur une puce radio ou case | médiane 13 ms, max 21 ms |
| Saisie d'un nombre / frappe dans un texte long / réponse à un questionnaire | 16 à 17 ms (max 18 ms) |
| Activer ou désactiver un module (reconstruit la liste des sections) | médiane 15 ms, max 18 ms |
| DOM après ouverture des 58 sections | 9 463 nœuds |

**Réactivité excellente** : tout reste sous 1 à 2 frames, sans optimisation nécessaire.

### 1.4 Génération des PDF (sur `5ca068f`)

| Document | CPU ×4 | CPU ×1 | Taille | Pages | Rendus pdfmake |
|---|---|---|---|---|---|
| Bilan complet, 12 modules (borne haute) | **8,7 à 9,8 s** | 1,5 s | 320 ko | 31 | 6 |
| Bilan complet, 2 modules (rachis lombaire + épaule) | **4,8 s** | 1,0 s | 193 ko | 12 | 6 |
| Synthèse seule (1 page) | 3,0 à 3,3 s | 1,0 s | 111 ko | 1 | 6 |
| Programme patient (6 exercices) | **0,65 s** | 0,15 s | 136 ko | 4 | 1 |

Aucune erreur ni alerte console.

**Constat.** `fitSynthesisLevel` essaie les niveaux de troncature **dans l'ordre**. Avec des textes longs, cela fait 5 rendus « sonde » de la page de synthèse plus le rendu final, soit environ 0,5 s par sonde à CPU ×4. Cela représente **près de 2,5 s** du PDF complet, et en mode « synthèse seule » la dernière sonde est rendue deux fois.

Pendant toute la génération, le fil principal est bloqué : l'interface reste figée sous le toast « Génération du PDF… ». C'est acceptable en V1.

### 1.5 Base de 200 patients × 3 bilans

| Mesure | Résultat |
|---|---|
| Espace IndexedDB (Chromium, `navigator.storage.estimate`) | **6,6 Mo**, plus 6,8 Mo de cache SW (deux versions de cache transitoires incluses) |
| JSON de l'export en clair | **30,1 Mo** (50 ko par bilan « tout rempli », 237 ko de réglages avec logo et signature) |
| Fichier de sauvegarde chiffré (base64) | **41,8 Mo**, sous la limite d'import de 200 Mo |
| Affichage de la liste depuis la navigation (CPU ×4) | **1,0 s** |
| `renderPatients()` seul | 830 à 930 ms |
| `getAllBilans()` (sur une base déjà ouverte) | ≈ 750 ms |
| Recherche, frappe → frame (« m » 90 résultats / « mar » 30 / tout effacer, 200 lignes) | 73 / 38 / 177 ms |

**Constat.** La liste charge **les 600 bilans complets** (30 Mo désérialisés) uniquement pour afficher la date du dernier bilan. Le coût croît linéairement avec l'historique. Ce n'est pas bloquant pour des volumes réalistes, mais il faudra corriger avant le chiffrement au repos (voir §3).

La recherche est confirmée défaillante : « oedipe » donne **0** résultat, « Œdipe » en donne 10 (QA-015, `normalize('NFD')` ne décompose pas Œ/Æ).

### 1.6 Sauvegarde chiffrée sur le jeu complet de 30 Mo

| Étape | CPU ×4 | CPU ×1 |
|---|---|---|
| PBKDF2-SHA256, 600 000 itérations, seul | 102 ms | 94 ms |
| `exportAll` | 0,71 s | 0,35 s |
| Chiffrement AES-GCM + sérialisation | **3,4 s** | 0,76 s |
| Lecture du fichier + `JSON.parse` | 0,47 s | 0,13 s |
| Déchiffrement + `validateDump` | **3,5 s** | 0,83 s |
| `importAll` en fusion (200 patients, 600 bilans) | **2,7 s** | 0,91 s |

**Limite de la mesure PBKDF2.** WebCrypto s'exécute hors du fil principal, donc le throttling CPU de CDP ne s'applique pas. Le chiffre de 100 ms correspond au processeur du serveur de test, **pas à un smartphone**, et n'a pas été mesuré sur téléphone. Le reste (sérialisation, base64, validation) est bien ralenti.

Bilan : environ 4 s pour exporter et environ 7 s pour importer **dans le cas extrême**. La mémoire de pointe n'a pas été mesurée ; plusieurs copies de 30 à 42 Mo coexistent, ce qui est un risque sur un vieil iPhone, mais seulement à très gros volume.

### 1.7 Mise à jour du service worker (test réel v3 → « v4-test »)

Le test : version v3 installée et contrôlée, puis le serveur se met à servir une v2 (`CACHE_VERSION` modifiée, marqueurs dans `index.html`, `app.js` et `bilan-editor.js`).

| Étape | Observé |
|---|---|
| 1er rechargement après publication | **ancienne version affichée** : `index.html` est servi depuis le cache en premier, `app.js` est v1. Le toast « Mise à jour disponible : relancez l'application » **apparaît** (6 s, sans bouton). |
| Pendant ce même chargement | le nouveau SW s'installe, puis `skipWaiting` et `clients.claim`, et l'ancien cache est supprimé |
| Ouverture de l'éditeur dans cette même session | **versions mélangées** : `app.js` v1 et `bilan-editor.js` **v2** (import paresseux servi par le nouveau SW) |
| 2e rechargement | nouvelle version complète (`index.html` et `app.js` v2) |

**Conclusions.**
- L'utilisateur obtient la nouvelle version **au 2e chargement** : le SW ne bloque pas les mises à jour.
- En revanche, `skipWaiting()` lancé d'office dans `install` permet, pendant la session de transition, de **mélanger des modules ES de deux versions**. Cela casse dès qu'un contrat entre modules change.
- Sur iPhone en mode installé, l'application est souvent reprise et non relancée, donc il n'y a ni navigation ni vérification de mise à jour, et « relancez » n'est pas actionnable.
- Le gestionnaire `message: 'skipWaiting'` existe déjà dans `sw.js`, mais rien ne l'utilise.
- Autre fragilité : `CACHE_VERSION` n'a pas été incrémenté par `63f8d68` / `5ca068f`, qui modifient pourtant les fichiers PDF. Ici la mise à jour arrive quand même, parce que la liste PRECACHE de `sw.js` a changé, donc ses octets aussi. Mais **un correctif qui ne touche que du JS, sans régénérer `sw.js`, ne déclenche aucune mise à jour du SW**. Chaque fichier n'est alors rafraîchi qu'en arrière-plan, au deuxième usage (stale-while-revalidate), ce qui garantit des versions mélangées.

**Mécanisme proposé (taille S, environ 25 lignes) :**

```js
// sw.js : dans install, supprimer `await self.skipWaiting();` (le handler 'message' existant suffit)

// app.js : remplace le toast actuel
navigator.serviceWorker.register('./sw.js').then(reg => {
  const offer = w => showUpdateBanner(() => w.postMessage('skipWaiting')); // bandeau persistant « Nouvelle version disponible — Recharger »
  if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);   // couvre l'updatefound manqué avant l'abonnement
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); }); // iOS installé
});
let reloading = false;
navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloading) { reloading = true; location.reload(); } });
```

Avant `postMessage`, il faut vider la sauvegarde automatique en attente (lien avec QA-008, debounce de 600 ms).

Il faut aussi faire calculer `CACHE_VERSION` par `tools/gen-precache.mjs` à partir d'un **hash du contenu** des fichiers précachés, et l'exécuter à chaque publication (à ajouter à la check-list de livraison).

## 2. Maintenabilité

### 2.1 Taille

Le code versionné compte **≈ 16 700 lignes** (JS, CSS et docs, hors PDF d'exemple). Le JS applicatif fait **51 fichiers et 636 ko**.

| Fichier | Lignes | Remarque |
|---|---|---|
| `exercises/library/membre_inferieur.js` | 726 | du contenu (données), sans problème |
| `schema/scales.js` | 703 | 12 échelles avec leur `compute`, homogène |
| `exercises/library/specialites.js` | 665 | données |
| `ui/programme-editor.js` | 639 | le plus gros fichier d'interface, à surveiller |
| `pdf/synthese.js` | 638 | règles de mise en page et de troncature, complexe |
| `exercises/suggest.js` | 612 | moteur de règles, lisible |
| `automation/synthesis.js` | 552 | |
| `pdf/build.js`, `pdf/programme-build.js`, `ui/form-renderer.js`, `ui/bilan-editor.js` | 450 à 540 | |

Aucun fichier n'est hors norme. Le découpage suit le contrat (un module clinique par fichier, de 76 à 133 lignes).

### 2.2 Duplications notables

| Sujet | Où | Risque |
|---|---|---|
| **Visibilité `showIf`** | `schema/helpers.js:isFieldVisible` est désormais utilisé par le PDF et les indicateurs (commit `843c57a`, bien). `ui/form-renderer.js:isVisible` en reste **une copie** (mêmes règles aujourd'hui). | Divergence au prochain changement de règle (cas d'A-009 / QA-005). Faire importer `isFieldVisible` par `form-renderer` (S, 5 lignes). |
| **`formatDosage`** | `ui/programme-editor.js` et `pdf/programme-build.js` | **Déjà divergents** : l'éditeur ignore `restSec` et formule autrement (« 3 × 10 · 2×/jour » contre « … — 2 fois par jour »). Le praticien ne voit pas ce que lira le patient. Utiliser la version PDF partout (S). |
| `keepTogether` / `headingBreak` | `pdf/build.js` et `pdf/programme-build.js` | Même mécanisme pdfmake réécrit avec des préfixes d'id différents. À factoriser dans `pdf/layout.js` plus tard. |
| `isNum` (×5), `sides` (×2), `strip` (×3), `lines` (×2) | schema, suggest, synthesis, alerts, pdf | Mineur. `schema/helpers.js` exporte déjà `isNum`. |
| `isFilled` | `ui/form-renderer.js` et `pdf/format.js` | Sert le même but (champ rempli) ; à unifier avec `isFieldVisible`. |

### 2.3 Code mort et dette

- **Exports jamais importés** : `escapeHtml` (utils), `getModule`, `getSection`, `CATEGORIES` (schema), `getExercisesForModule`, `EXERCISE_FUNCTIONS`, `BODY_OUTLINE`, `HEAD`, `HEAD_PATH`, `clamp01`, `parseDecimal`, `formatDecimal`, `renderField`, `readable`, `breakLongWords`.
  - Certains relèvent du contrat ou servent aux tests (crypto, `validateDump`) : à garder.
  - Les autres sont à supprimer quand l'occasion se présente. Aucune urgence.
- **Aucun test automatisé n'est versionné** (`git ls-files | grep -i test` donne 0 ; `tools/` ne contient que `gen-precache.mjs`). Le cahier des charges exige des tests des calculs de scores. Le schéma et les règles étant des fonctions pures, un `tests/*.mjs` lancé par `node` suffit.
- **Points fragiles** :
  - ordre des `<script>` dans `index.html` (§1.2) ;
  - navigation servie depuis le cache en premier, donc toujours une version de retard ;
  - `CACHE_VERSION` incrémentée à la main ;
  - la liste charge tous les bilans ;
  - le PDF bloque le fil principal ;
  - fusion à l'import sans « tombstones » (constaté à la lecture de `db.js:importAll` : un patient supprimé ici **réapparaît** si l'on importe en fusion une ancienne sauvegarde ; cela touche le droit d'effacement RGPD, à signaler dans l'aide).
- **Cohérence avec le contrat** : elle est bonne. Toutes les données passent par `db.js`, le schéma est déclaratif et le PDF consomme le schéma. C'est un atout pour les évolutions.

### 2.4 Procédures d'ajout

**Un module clinique**
1. Créer `js/schema/modules/<id>.js` qui exporte `{ id, title, category, sections }`. Les ids de section doivent être uniques et préfixés `<id>_`. Réutiliser les helpers `opts` et `pairNumbers`.
2. L'importer et l'ajouter à `MODULES` dans `js/schema/index.js`.
3. (Facultatif) Ajouter des exercices avec `modules: ['<id>']` et des `targets` identiques aux ids rom/mmt du module, puis des règles dans `suggest.js` ou `automation/*.js` si une détection spécifique est utile.
4. Lancer `node tools/gen-precache.mjs --bump`.
5. Vérifier : activer le module dans un bilan, saisir des données, générer le PDF, contrôler le tableau d'évolution.

**Une échelle**
1. Ajouter l'entrée dans `SCALES` (`js/schema/scales.js`) : `items`, `options`, `compute()` qui renvoie `{ score, max, interpretation, complete }`.
2. La référencer par un champ `{ type: 'questionnaire', scale: '<id>' }` dans un module.
3. Vérifier dans `schema/indicators.js` le sens d'amélioration (`better`) du score.
4. Écrire un test de `compute` (réponses minimales, maximales, incomplètes).
5. Lancer `gen-precache --bump`.

**Un exercice**
1. Ajouter l'objet dans le fichier de région `js/exercises/library/<région>.js`, avec un id unique et stable.
2. Faire correspondre `modules` et `targets` aux ids du schéma.
3. Rédiger les textes patient au vouvoiement, sans seuil de douleur (règle de l'encadré de sécurité).
4. Lancer `gen-precache --bump`.

Il n'y a rien d'autre à enregistrer : `library.js` concatène les fichiers.

## 3. Évolutivité

| Évolution | Compatibilité de l'architecture | Ce qu'il faudrait | Coût |
|---|---|---|---|
| **Code PIN / chiffrement au repos** | Bonne : `db.js` est l'unique point d'accès et `crypto.js` (AES-GCM / PBKDF2) existe. | Chiffrer `patients`, `bilans` et `settings` à l'écriture et déchiffrer à la lecture avec une clé `CryptoKey` non extractible gardée en mémoire. Ajouter un verrouillage après inactivité et une migration v1 → v2. Un PIN à 4 chiffres est attaquable hors ligne : préférer une phrase de passe (ou WebAuthn PRF quand ce sera disponible). **Prérequis** : ne plus charger tous les bilans pour la liste (stocker `lastBilanDate` dans le patient ou dans `meta`), sinon 30 Mo à déchiffrer à chaque affichage. | **M** |
| **Synchronisation multi-appareils chiffrée** | Partielle : des ids uuid, un `updatedAt` et une fusion « le plus récent l'emporte » existent déjà. Mais il n'y a ni serveur (exclu par le cahier des charges) ni suppressions propagées. | Tombstones (`deletedAt`), export incrémental depuis la dernière synchronisation, gestion des conflits au niveau du bilan entier. Ensuite, soit un fichier chiffré échangé via un stockage choisi par l'utilisateur (iCloud ou Drive par le partage, **S à M**), soit un vrai service de synchronisation (changement de CSP `connect-src`, hébergement HDS, **L**). | **M** (fichier) / **L** (service) |
| **Illustrations d'exercices** | Bonne côté données (champ `image` par exercice). pdfmake accepte SVG et PNG. | Dessins SVG légers, à charger hors du précache initial (cache à la demande, sinon +3 à 7 Mo pour environ 150 images). Conversion en dataURL pour pdfmake. Revoir la pagination (2 exercices par page). La production des contenus est le poste principal. | **M** (code) + **L** (contenus) |
| **Multi-praticiens** | Moyenne : `settings` est un singleton `key: 'cabinet'`. | Store `praticiens` ; `praticienId` sur les bilans ; choix du profil au démarrage ; signature par praticien ; montée de version IndexedDB. À combiner avec le PIN (un code par praticien). | **M** |
| **Export DMP / MSSanté** | **Incompatible en client seul** : il faut une authentification CPS / e-CPS, l'INS qualifiée (téléservice INSi), un logiciel référencé par l'ANS ou le Ségur, et un opérateur MSSanté. | À court terme : PDF/A et éventuellement CDA R2 niveau 1 (PDF encapsulé) exporté en fichier, que le praticien dépose avec son propre client MSSanté. pdfmake 0.2 ne produit pas de PDF/A. L'intégration native suppose un serveur et une homologation. | **L** et réglementaire |

## 4. Recommandations priorisées

### À faire AVANT la livraison V1 (le strict nécessaire, toutes de taille S)

1. **Charger pdfmake au moment voulu.**
   - Retirer les deux `<script>` d'`index.html`.
   - Ajouter une fonction `loadPdfMake()` qui injecte séquentiellement `pdfmake.min.js` puis `vfs_fonts.js` (promesse mémorisée), appelée par `generateBilanPdf` et `generateProgrammePdf`.
   - Garder les deux fichiers dans le PRECACHE pour le hors-ligne.
   - Mesures : **liste affichée en 8,8 s au lieu de 25,7 s (Slow 3G) et en 2,6 s au lieu de 7,1 s (Fast 3G)**, SW enregistré plus tôt, surcoût de 62 ms à la première génération de PDF.
   - La CSP `script-src 'self'` le permet.
2. **Mise à jour contrôlée du SW** : bandeau « Nouvelle version disponible — Recharger », sans `skipWaiting` automatique, plus `controllerchange` et `reg.update()` au retour au premier plan (§1.7). Cela évite les versions mélangées, constatées en test.
3. **`CACHE_VERSION` calculée automatiquement** (hash du contenu dans `gen-precache.mjs`) et ajoutée à la check-list de publication.
4. **Compresser les icônes PNG 512** (367 ko, 22 % du poids compressé ; pngquant ou oxipng, gain à mesurer après coup).
5. **Supprimer les deux copies divergentes** : `form-renderer` importe `isFieldVisible`, et l'éditeur de programme utilise le `formatDosage` du PDF.
6. *(Fortement conseillé)* Versionner un petit `tests/` lancé par `node` sur `SCALES[*].compute`, `suggestExercises` et `isFieldVisible`, pour protéger les calculs cliniques lors des corrections à venir.

### Plus tard (V1.1 et suivantes)

- **Liste des patients** : stocker la date du dernier bilan (`lastBilanDate`) au lieu de lire tous les bilans. Indispensable avant le chiffrement au repos.
- **Recherche** : aligner la normalisation sur Œ/Æ (QA-015, déjà ouvert).
- **PDF** : chercher le niveau de synthèse par dichotomie (au plus 3 sondes au lieu de 5) et réutiliser la dernière sonde en mode synthèse. Gain estimé de 1 à 2 s à CPU ×4 sur les gros bilans.
- **Précache** : éviter le double téléchargement du premier chargement (précache sans `cache: 'reload'` pour les fichiers déjà en cache HTTP, ou SW enregistré plus tard).
- Factoriser les helpers de mise en page PDF (`keepTogether`, `headingBreak`) et nettoyer les exports morts.
- Tombstones et suppression propagée à l'import (RGPD, préalable à toute synchronisation).
- Export chiffré « en flux » ou par lots, si de très grosses bases apparaissent (chiffre actuel : 42 Mo pour la borne haute).
- Génération PDF dans un Web Worker, si la gêne du blocage de l'interface (jusqu'à 10 s à CPU ×4 sur un bilan extrême) est confirmée sur de vrais téléphones.

**À ne pas faire en V1 (sur-ingénierie)** : bundler ou minifier le JS applicatif (196 ko gzip, rendu rapide), virtualiser la liste (200 patients en 177 ms dans le pire cas), changer de librairie PDF.
