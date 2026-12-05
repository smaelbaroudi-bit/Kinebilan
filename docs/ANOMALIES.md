# Suivi des anomalies et améliorations

Priorités : **B** bloquante · **M** majeure · **m** mineure · **C** cosmétique

| ID | Prio | Écran / composant | Description | Source | État |
|---|---|---|---|---|---|
| A-001 | m | Programme — suggestions | Contre-indications affichées deux fois (liste `warnings` + « CI : … ») | Test d'intégration du chef de projet | **Corrigé** |
| A-002 | M | PDF programme patient | Trop de blancs : 7 exercices = 6 pages, une page à moitié vide ; viser 2 exercices par page | Revue visuelle | **Corrigé** (4 pages) |
| A-003 | M | PDF bilan | Refonte page 1 en fiche de synthèse autonome (contenu HAS/NGAP), export « synthèse seule » | Utilisateur | **Corrigé** (intégration UI de l'export « synthèse seule » à faire) |
| A-004 | m | PDF bilan | Libellés trop longs, tableau d'évolution à condenser (côté atteint, lignes stables masquées) | Expert métier | **Corrigé** |
| A-005 | m | Bilan / suggestion | Raideur lombaire (DDS, Schober) sans exercice correspondant | Agent IA | **Corrigé** (inclinaison majeur-sol non lue : à faire) |
| A-006 | m | Bibliothèque | `cpm_etirement_extenseurs` jamais suggéré (cible ambiguë coude/poignet) | Agent IA | **Corrigé** |
| A-007 | M | Hors ligne | Précache incomplet (schéma, PDF, bibliothèque…) | Sécurité, Frontend | **Corrigé** (précache généré, v2) |

## Tests d'intégration réalisés par le chef de projet (20/11/2026)

Chromium, 390×844, tactile : bilan avec drapeau rouge → bannière d'alerte affichée ; écran programme → 6 suggestions ;
génération PDF bilan (27 ko) et PDF programme (61 ko) sans erreur console. Recette complète QA : à faire sur la version intégrée.
| A-008 | M | Alertes | « Aucun drapeau rouge retrouvé » déclenchait une alerte ; évolution inattendue non alertée | Expert métier | **Corrigé** (chef de projet) |
| A-009 | m | Formulaire | Option exclusive « Aucun » non gérée ; champs « précisions » visibles avec « Aucun » seul | Expert métier | **Corrigé** (chef de projet) |

## Recette QA v1 (commit 5c52053) — rapport complet : `docs/rapports/recette-qa-v1.md`

| ID | Prio | Résumé | Assigné à | État |
|---|---|---|---|---|
| QA-001 | M | PNG corrompu (logo/signature) → génération PDF bilan bloquée ; passe la validation d'import | PDF bilan + Frontend (validation import) | **Corrigé** |
| QA-002 | M | Motif très long tronqué / motif et diagnostic absents du PDF | PDF bilan | **Corrigé** |
| QA-003 | m | Mot sans espace très long déborde de l'encadré patient | PDF bilan | **Corrigé** |
| QA-004 | m | « Diagnostic médical » de la synthèse pris dans un autre module | PDF bilan | **Corrigé** |
| QA-005 | m | Champs masqués (showIf) repris dans le tableau d'évolution | PDF bilan / indicateurs | **Corrigé** |
| QA-006 | m | Perte aléatoire d'un champ des réglages en saisie rapide | Frontend | **Corrigé** |
| QA-007 | m | Signature non validée perdue sans avertissement | Frontend | **Corrigé** |
| QA-008 | m | Saisie perdue si fermeture < 600 ms | Frontend | **Corrigé** |
| QA-009 | m | Section « Traitement effectué » visible dans un bilan initial | Chef de projet | **Corrigé** (`bilanTypes`) |
| QA-010 | m | Date du bilan effaçable | Frontend | **Corrigé** |
| QA-011 | m | Sommaire resté ouvert après retour arrière | Frontend | **Corrigé** |
| QA-012 | m | Date de naissance future acceptée (« -4 ans ») | Frontend | **Corrigé** |
| QA-013 | m | Contraste des puces sélectionnées en mode sombre (1,86:1) | Frontend | **Corrigé** |
| QA-014 | m | Zones tactiles < 44 px (EVA, en-tête, liens) | Frontend | **Corrigé** |
| QA-015 | m | Recherche « oedipe » ne trouve pas « Œdipe » | Frontend | **Corrigé** |
| QA-016 | C | Numérotation en double dans les questionnaires | Frontend | **Corrigé** |
| QA-017 | C | Âge masqué si nom de patient long | Frontend | **Corrigé** |

## Revue optimisation (rapport : `docs/rapports/optimisation-v1.md`)

| ID | Prio | Résumé | État |
|---|---|---|---|
| OPT-1 | M | pdfmake (1 Mo) chargé au démarrage : liste à 25,7 s en 3G lente au lieu de 8,8 s → chargement à la demande | **Corrigé** : `loadPdfMake()` ; liste 25,7 → 8,9 s (Slow 3G, CPU ×4) |
| OPT-2 | M | Mise à jour du service worker : versions mélangées pendant la transition → bandeau « Nouvelle version — Recharger » | **Corrigé** : SW en attente + bandeau « Recharger », sauvegardes vidées, un seul rechargement |
| OPT-3 | m | CACHE_VERSION calculée automatiquement (hash du contenu) | **Corrigé** : hash SHA-256 (8 car.) par `tools/gen-precache.mjs`, contrôlé par les tests |
| OPT-4 | m | 19 fichiers téléchargés deux fois au premier chargement ; icônes PNG lourdes (25 % du poids) | **Corrigé** : précache conditionnel (19 → 1 fichier en double : index.html, 1 ko) ; icônes 421 → 54 ko (sans perte) |
| OPT-5 | m | `formatDosage` en double (l'éditeur ignore le repos) ; logique showIf dupliquée dans le formulaire | **Corrigé** : `js/exercises/format.js` unique (repos affiché partout) ; formulaire sur `isFieldVisible` |
| OPT-6 | m | Aucun test automatisé versionné → petits tests node (scores, indicateurs, nextBdkDue, chiffrement) | **Corrigé** : `node tests/run.mjs` (27 tests) |
| OPT-7 | m | Liste patients charge tous les bilans complets (1 s pour 600 bilans) | **Corrigé** : résumé des dates (sans changement de version IndexedDB) ; `renderPatients` 830 → 80 ms |
| OPT-8 | m | Import en fusion : un patient supprimé réapparaît si on réimporte une ancienne sauvegarde | À arbitrer |
| OPT-9 | C | PDF complet 12 modules : 9 s (6 rendus pour ajuster la synthèse) — acceptable en V1 | Accepté |
| QA-018 | m | Double appui sur « PDF » → 2 PDF | **Corrigé** (Frontend) |
| QA-019 | C | Marques du schéma corporel : zone tactile 30 px (< 44 px) | **Corrigé** : zone de toucher invisible de 46 px à l'écran, rendu inchangé |

## Recette QA V1.1 — bilan adaptatif (commit 0062f76) — rapport complet : `docs/rapports/recette-qa-v1.1.md`

| ID | Prio | Résumé | Assigné à | État |
|---|---|---|---|---|
| QA-101 | m | Brouillon automatique du diagnostic écrit dès l'ouverture de l'étape 4, y compris sur un ancien bilan V1 en brouillon simplement consulté ; la mention « Brouillon auto — à relire » n'existe que pendant la session (perdue au rechargement) : le texte généré devient indiscernable d'une saisie et part dans le PDF | Frontend | **Corrigé** (9ef6d07 : marque « à relire » enregistrée dans le bilan et retirée dès que le texte change ; pas de brouillon automatique sur un bilan sans orientation) |
| QA-102 | M | Bilan intermédiaire / final créé depuis la fiche patient : orientation du bilan précédent non reprise (modules seuls) → « Orientation à préciser », côté et profil à ressaisir, examen caché derrière « Plus » | QA | **Corrigé** (971bc1b, test t11 E.1) |
| QA-103 | m | Après réorientation, les sections VIDES des modules précédents restent affichées à l'étape 3 (cartes « Module ajouté au bilan — Rien d'essentiel ici ») : examen lombaire après épaule → genou ≈ 6,8 écrans ; ne garder que les sections contenant des données (le reste via « Vue complète ») | Frontend | **Corrigé** (9ef6d07 : blocs sans élément essentiel regroupés en fin d'étape sous « Compléments facultatifs », en format compact ; données toujours visibles) |
| QA-104 | C | Puces des tests (+ / − / NT) larges de 40 px (< 44 px) à 360 px quand les deux côtés sont affichés (bilatéral, « Comparer au côté sain », rachis) ; préexistant en V1.0 (`css/form.css` inchangé) ; conforme à 320 px (côtés empilés) | Frontend | **Corrigé** (50cf81f : puces ≥ 44 px ; t11 M.360.2 OK) |
| QA-105 | m | Scripts de recette V1 obsolètes (échecs identiques sur V1.0 b93521f et V1.1) : t1 S9.1 (avertissements Playwright comptés comme erreurs), t3 FATAL-B (libellé « Générer le PDF » devenu « PDF bilan complet »), t4 E2.2 (format « Douleur actuelle 0/10 »), t4 / t4c / t4d E10.4* (clics souris synthétiques, pas des appuis tactiles), t6 X2.4 / X2.5 (la CSP bloque `javascript:` : comportement attendu), t7 V4.5 / V4.6 (titre en capitales, libellé abrégé « Aucun signe »), t7 V7.4 (bilan sans données : aucune suggestion, pas de `.pe-unavailable`) | QA | Ouvert (scripts à mettre à jour) |
| QA-106 | C | Fiche papier : la ligne « Zone » ne liste que des articulations, et « autre : … » est rangé sur la ligne Rachis — rien pour neuro / respiratoire / pelvi-périnéal / gériatrie / ATM ; bas de page (~8 %) vide alors que le tableau d'examen n'a que 4 lignes | Backend / PDF | **Corrigé** (9ef6d07 : ligne « Autre : neuro, respiratoire, pelvi-périnéal, gériatrie, ATM » ; toujours 1 page) |
| QA-107 | C | Vue guidée : carte « Observation et palpation — Rien d'essentiel ici » en tête de l'étape 3 pour la plupart des profils (place perdue sur le premier écran de l'examen) | Frontend | **Corrigé** (9ef6d07, même mécanisme que QA-103) |
