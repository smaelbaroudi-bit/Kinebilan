# Suivi des anomalies et améliorations

Priorités : **B** bloquante · **M** majeure · **m** mineure · **C** cosmétique

| ID | Prio | Écran / composant | Description | Source | État |
|---|---|---|---|---|---|
| A-001 | m | Programme — suggestions | Contre-indications affichées deux fois (liste `warnings` + « CI : … ») | Test d'intégration du chef de projet | Ouvert |
| A-002 | M | PDF programme patient | Trop de blancs : 7 exercices = 6 pages, une page à moitié vide ; viser 2 exercices par page | Revue visuelle | Ouvert |
| A-003 | M | PDF bilan | Refonte page 1 en fiche de synthèse autonome (contenu HAS/NGAP), export « synthèse seule » | Utilisateur | **Corrigé** (branche synthese-pdf ; intégration UI de l'export « synthèse seule » à faire) |
| A-004 | m | PDF bilan | Libellés trop longs, tableau d'évolution à condenser (côté atteint, lignes stables masquées) | Expert métier | **Corrigé** (branche synthese-pdf) |
| A-005 | m | Bilan / suggestion | Raideur lombaire (DDS, Schober) sans exercice correspondant | Agent IA | **Corrigé** (inclinaison majeur-sol non lue : à faire) |
| A-006 | m | Bibliothèque | `cpm_etirement_extenseurs` jamais suggéré (cible ambiguë coude/poignet) | Agent IA | **Corrigé** |
| A-007 | M | Hors ligne | Précache incomplet (schéma, PDF, bibliothèque…) | Sécurité, Frontend | **Corrigé** (précache généré, v2) |

## Tests d'intégration réalisés par le chef de projet (20/11/2026)

Chromium, 390×844, tactile : bilan avec drapeau rouge → bannière d'alerte affichée ; écran programme → 6 suggestions ;
génération PDF bilan (27 ko) et PDF programme (61 ko) sans erreur console. Recette complète QA : à faire sur la version intégrée.
| A-008 | M | Alertes | « Aucun drapeau rouge retrouvé » déclenchait une alerte ; évolution inattendue non alertée | Expert métier | **Corrigé** (chef de projet) |
| A-009 | m | Formulaire | Option exclusive « Aucun » non gérée ; champs « précisions » visibles avec « Aucun » seul | Expert métier | **Corrigé** (chef de projet) |
