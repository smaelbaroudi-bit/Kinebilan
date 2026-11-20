# Suivi des anomalies et améliorations

Priorités : **B** bloquante · **M** majeure · **m** mineure · **C** cosmétique

| ID | Prio | Écran / composant | Description | Source | État |
|---|---|---|---|---|---|
| A-001 | m | Programme — suggestions | Contre-indications affichées deux fois (liste `warnings` + « CI : … ») | Test d'intégration du chef de projet | Ouvert |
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
| QA-006 | m | Perte aléatoire d'un champ des réglages en saisie rapide | Frontend | Ouvert |
| QA-007 | m | Signature non validée perdue sans avertissement | Frontend | Ouvert |
| QA-008 | m | Saisie perdue si fermeture < 600 ms | Frontend | Ouvert |
| QA-009 | m | Section « Traitement effectué » visible dans un bilan initial | Chef de projet | **Corrigé** (`bilanTypes`) |
| QA-010 | m | Date du bilan effaçable | Frontend | Ouvert |
| QA-011 | m | Sommaire resté ouvert après retour arrière | Frontend | Ouvert |
| QA-012 | m | Date de naissance future acceptée (« -4 ans ») | Frontend | Ouvert |
| QA-013 | m | Contraste des puces sélectionnées en mode sombre (1,86:1) | Frontend | Ouvert |
| QA-014 | m | Zones tactiles < 44 px (EVA, en-tête, liens) | Frontend | Ouvert |
| QA-015 | m | Recherche « oedipe » ne trouve pas « Œdipe » | Frontend | Ouvert |
| QA-016 | C | Numérotation en double dans les questionnaires | Frontend | Ouvert |
| QA-017 | C | Âge masqué si nom de patient long | Frontend | Ouvert |
