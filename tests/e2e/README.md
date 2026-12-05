# Recette de bout en bout (Playwright)

Scripts de la recette QA V1 (`docs/rapports/recette-qa-finale.md`). Ils pilotent l'application dans Chromium
en émulation mobile.

**Lancer :** `bash tests/e2e/run-final.sh`. Le script attend deux instantanés de l'application, créés avec `git archive` :
`tests/e2e/snapshot-647e993` et, pour le test de mise à jour, `tests/e2e/snapshot-647e993-maj`. Adapter les chemins `S` et `M`
à la version à tester. Les résultats vont dans `tests/e2e/out/`.

**Prérequis :** Node et Playwright avec Chromium (`require('playwright')`).

**V1.1 (bilan adaptatif) :** `#/bilan/:id` ouvre l'éditeur guidé ; l'éditeur V1 (accordéon) est sur `#/bilan/:id/complet`.
Les scripts t1 à t8 testent l'éditeur V1 et passent donc par `/complet` (`L.toFullView(page)` après une création depuis
la fiche patient). `t10-adaptatif.js` teste l'éditeur guidé (orientation Épaule › tendinopathie › D, raccourcis,
réorientation vers le genou sans perte de données, vue complète, PDF), affiche le nombre de touchers / saisies d'un
bilan type (`out/t10-touchers.json`) et enregistre des captures 360×740 de chaque étape dans `captures-v1.1/`
(pages entières : `out/t10-*-page.png`). Lancer seul : servir le dépôt (`python3 -m http.server 8765`) puis `node t10-adaptatif.js`.

**Limites :** ces scripts ne remplacent pas la check-list sur vrais téléphones (`docs/CHECKLIST_TELEPHONE.md`).

**Fiche papier (V1.1) :** `t9-fiche-papier.js` (fiche vierge et pré-remplie, noms et réglages très longs, logo ;
vérifie le nom du fichier téléchargé et « 1 page »). À lancer sur la version courante, servie par exemple avec
`python3 -m http.server 8765 --bind 127.0.0.1` à la racine du dépôt, puis `node tests/e2e/t9-fiche-papier.js`.
Le nombre de pages est aussi vérifié sans navigateur par `node tests/run.mjs` (rendu pdfmake réel sous Node).
