# Recette finale V1 — commit 647e993

Testé sur un instantané figé (`git archive`), avec Chromium en émulation mobile. Aucun fichier du dépôt n'a été modifié.
Scripts : `qa/run-final.sh` (t1 à t8, t4d) ; résultats, PDF et captures dans `qa/out/`.

## VERDICT : Validée pour livraison

Aucune anomalie bloquante ou majeure. Aucune anomalie nouvelle.

## Résultats

- `node tests/run.mjs` : 27 tests sur 27 réussis.
- t1 60/61, t2 29/29, t4 34/36, t4b 3/3, t5 51/51, t7 48/51, t8 22/22, t4d 3/4.
- Les échecs restants viennent tous des scripts : le blocage du service worker par Playwright, la CSP qui bloque `javascript:` comme attendu, des formats de PDF ou des libellés qui ont changé volontairement, et des clics automatisés irréalistes.
- Double appui réel sur « Bilan complet » (tap tactile à 60, 150 et 300 ms) : un seul PDF.

## Corrections vérifiées

Confirmées par un test :
- QA-001 à QA-015, QA-018 et QA-019 ;
- A-002, A-003 (synthèse seule sur 1 page, relue pour un bilan initial et un bilan final : contenu cohérent), A-007, A-008, A-009 ;
- OPT-1 (pdfmake absent au démarrage), OPT-2, OPT-3, OPT-6, OPT-7 (201 patients en 325 ms).

Vérifiées seulement par lecture du code : QA-016, QA-017.

Non vérifiées : A-001, A-004, A-005, A-006, OPT-4, OPT-5. OPT-8 est encore « À arbitrer ».

## Nouveautés

- **Choix du PDF** : la feuille « Bilan complet / Synthèse seule » s'affiche avant chaque PDF.
- **Mise à jour** : quand une nouvelle version est publiée, le bandeau apparaît ; « Recharger » active le nouveau cache, conserve la saisie en cours et fait disparaître le bandeau.
- **Hors ligne après une seule visite** : l'éditeur, le PDF bilan (pdfmake chargé à la demande), le programme et le PDF programme fonctionnent.
- **PDF programme** : relu, rien à signaler.

## Non testé

Vrais iPhone et Android, impression papier.
