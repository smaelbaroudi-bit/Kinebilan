# Publier KinéBilan sur GitHub Pages

GitHub Pages est un service **gratuit** de GitHub qui met en ligne les fichiers du dépôt.
Une fois publié, KinéBilan a une adresse web que vous ouvrez sur vos téléphones pour l'installer.

Ce qui est publié : **le code de l'application uniquement**.
Les données de vos patients restent dans vos téléphones et ne passent **jamais** par GitHub.

Durée : environ 15 minutes la première fois. Tout se fait dans le navigateur, sur <https://github.com>.

---

## Étape 0 — Ce qu'il faut

- Un **compte GitHub** (gratuit) qui possède le dépôt de l'application.
- Le dépôt doit être **public** : avec un compte gratuit, GitHub Pages ne fonctionne que pour les dépôts publics.
  - Tout le monde pourra **voir le code** de l'application : ce n'est pas un problème, il ne contient aucune donnée.
  - Les **PDF d'exemple** du dossier `docs/` concernent des **patients fictifs**.
  - Ne déposez jamais dans le dépôt un PDF, une sauvegarde `.json` ou une capture contenant un vrai patient.
- Pour rendre le dépôt public : onglet **Settings** → en bas, **Danger Zone** → **Change visibility** → **Public**.

---

## Étape 1 — Fusionner le développement dans la branche principale

Le travail de l'équipe se trouve sur une **branche de développement**. Le site est publié depuis la branche
principale **`main`**. Il faut donc d'abord fusionner l'une dans l'autre, par une **pull request**
(« demande de fusion »). Le chef de projet peut la créer pour vous ; il vous reste alors à la valider.

1. Ouvrez le dépôt sur GitHub, onglet **Pull requests**.
2. Si une pull request existe déjà (créée par le chef de projet), ouvrez-la. Sinon :
   **New pull request** → **base : `main`** ← **compare : la branche de développement** → **Create pull request**.
3. Vérifiez que GitHub indique **« Able to merge »** (pas de conflit). En cas de conflit, demandez au chef de projet.
4. Touchez **Merge pull request** puis **Confirm merge**.

---

## Étape 2 — Activer GitHub Pages

1. Dans le dépôt, onglet **Settings** (Paramètres).
2. Dans le menu de gauche, **Pages**.
3. Rubrique **Build and deployment** → **Source** : choisissez **« Deploy from a branch »**.
4. **Branch** : choisissez **`main`**, et le dossier **`/ (root)`**.
5. Touchez **Save**.

GitHub prépare le site (1 à 5 minutes). Rechargez la page **Settings → Pages** : l'adresse s'affiche
en haut, avec le bouton **Visit site**. L'avancement est visible dans l'onglet **Actions**
(« pages build and deployment » : coche verte = terminé).

---

## Étape 3 — L'adresse obtenue

L'adresse a la forme :

```
https://<utilisateur>.github.io/<dépôt>/
```

- `<utilisateur>` : votre nom de compte GitHub (en minuscules) ;
- `<dépôt>` : le nom du dépôt, par exemple `Application-exercices-`.

Exemple : `https://jdupont.github.io/Application-exercices-/` — **n'oubliez pas le `/` final**.

Ouvrez cette adresse sur chaque téléphone et installez l'application (voir `GUIDE_UTILISATEUR.md`, § 1),
puis faites la recette avec `CHECKLIST_TELEPHONE.md`.

> Ne changez plus le nom du dépôt ni votre nom d'utilisateur ensuite : l'adresse changerait, et les téléphones
> considéreraient le nouveau site comme une autre application, **sans les données** (il faudrait les transférer
> par sauvegarde).

---

## Étape 4 — Publier une nouvelle version (à chaque mise à jour)

Avant chaque nouvelle publication, la personne qui prépare la version (chef de projet ou développeur) lance,
dans le dossier du dépôt, sur son ordinateur :

```sh
node tools/gen-precache.mjs
node tests/run.mjs
```

- La première commande met à jour la liste des fichiers gardés pour le hors connexion et le numéro de version
  (`sw.js`). **Sans elle, les téléphones ne verraient pas la mise à jour** ou fonctionneraient mal hors connexion.
- La seconde lance les tests automatiques : tous doivent être « ok » (« … tests réussis »).

Ensuite : commit, pull request vers `main`, fusion (étape 1). GitHub Pages republie tout seul en quelques minutes.
Sur les téléphones, le bandeau **« Nouvelle version disponible — Recharger »** apparaît à l'ouverture suivante
(avec Internet).

---

## Vérification technique (faite par l'équipe)

L'application est conçue pour fonctionner dans un **sous-dossier** comme `/<dépôt>/` :

- `index.html` : tous les chemins sont relatifs (`css/…`, `js/app.js`, `manifest.webmanifest`, `icons/…`) ;
- `manifest.webmanifest` : `start_url` = `./#/`, `scope` = `./`, `id` = `./` ;
- service worker enregistré par `./sw.js` (portée = le dossier de l'application), précache en chemins `./…` ;
- imports JavaScript et chargement de pdfmake en chemins relatifs ; aucun chemin commençant par `/`.

Test réalisé le 23/11/2026 : copie du dépôt servie sous `http://127.0.0.1:8765/Application-exercices-/`,
Chromium en émulation Pixel 5 (Playwright). Résultats :

| Vérification | Résultat |
|---|---|
| Chargement de la liste des patients | OK |
| Service worker enregistré, portée `/Application-exercices-/` | OK |
| Manifest : `start_url` et `scope` résolus dans le sous-dossier | OK |
| Navigation patient → bilan → programme (`#/bilan/…`, `#/programme/…`) | OK |
| PDF « Bilan complet » généré (fichier PDF valide) | OK |
| Mode hors ligne : rechargement, liste, PDF « Synthèse seule » | OK |
| Erreurs console / fichiers introuvables (404) | Aucun |

Ce test ne remplace pas la recette sur vrais téléphones.

---

## En cas de problème

| Symptôme | Que faire |
|---|---|
| Page « 404 — There isn't a GitHub Pages site here » | Attendre 5 minutes ; vérifier Settings → Pages (branche `main`, dossier `/ (root)`) ; vérifier que l'adresse se termine par `/` |
| Rubrique Pages indisponible ou demande de payer | Le dépôt est privé : le rendre public (étape 0) |
| Page blanche | Ouvrir l'adresse avec le `/` final ; vider le cache du navigateur ; signaler au chef de projet |
| La mise à jour n'apparaît pas sur le téléphone | Vérifier que `node tools/gen-precache.mjs` a été lancé avant la publication ; fermer et rouvrir l'application avec Internet |
