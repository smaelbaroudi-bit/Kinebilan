# Journal des décisions

| Date | Décision | Origine |
|---|---|---|
| 19/11/2026 | PWA mobile, sans framework ni build, données locales IndexedDB | Utilisateur + Architecte |
| 19/11/2026 | PDF via pdfmake 0.2 embarqué (hors ligne) | Architecte |
| 19/11/2026 | PDF au format BDK, destiné médecin + dossier + caisse, encadré Synthèse | Utilisateur |
| 19/11/2026 | 12 modules, tous champs facultatifs, champs vides absents du PDF | Utilisateur |
| 19/11/2026 | KOOS-PS/HOOS-PS non inclus (tables de conversion non vérifiables) → Lysholm, Lequesne | Expert métier |
| 19/11/2026 | Pas d'IA en ligne (données de santé) ; automatisations par règles locales | Utilisateur, sur avis Sécurité |
| 19/11/2026 | Sauvegarde chiffrée par mot de passe ; pas de PIN en V1 | Utilisateur |
| 19/11/2026 | Programme d'exercices en V1 : texte seul, suggestion + validation, PDF patient séparé | Utilisateur |
| 19/11/2026 | Programme stocké dans le bilan (pas de nouveau store IndexedDB) | Architecte |
| 19/11/2026 | Publication GitHub Pages ; même app iPhone/Android, pas de synchronisation | Utilisateur |

## Versions de référence

| Version | Commit | État |
|---|---|---|
| v0.1 (composants assemblés, avant V1) | 106fe28 | Développée, recette QA en cours |
| v0.9 (V1 complète avant recette finale) | voir git log (merge optim-v1) | Tests node 27/27 |

## Arbitrages phase 3

| Date | Sujet | Positions | Décision |
|---|---|---|---|
| 19/11/2026 | Règle de douleur sur la fiche d'exercices | Cahier initial : ≤ 3/10, disparue dans l'heure. Expert métier : modèle de surveillance de la douleur, ≤ 5/10, disparue le lendemain | Règle de l'expert métier, imprimée une seule fois dans l'encadré de sécurité |
| 19/11/2026 | Nombre d'exercices suggérés | IA : 8. Expert métier : 3 à 6 pour l'adhésion | 6 par défaut, le praticien peut en ajouter |
| 19/11/2026 | Recommandations de trame BDK (synthèse autonome p.1, bilan final structuré, n° sécu/médecin traitant, accès direct, STarT Back, Romberg…) | Expert métier | Planifiées en phase 6, après intégration |
| 19/11/2026 | Fiche de synthèse HAS 2013 (épaule) fournie par l'utilisateur, jugée peu claire | Utilisateur : « à améliorer +++ » | Reprendre son contenu (traitement effectué, évolution inattendue, douleur contrôlée, AVQ, projet thérapeutique) dans une présentation redessinée ; page 1 = fiche de synthèse autonome + export « synthèse seule » |
| 20/11/2026 | Import en fusion : un patient supprimé réapparaît si on réimporte une ancienne sauvegarde | Optimisation : signaler ; Sécurité : RGPD | V1 : comportement conservé et expliqué dans l'app ; suppressions mémorisées (tombstones) en V2 |
| 20/11/2026 | pdfmake chargé à la demande ; mise à jour SW sur confirmation (« Recharger ») ; CACHE_VERSION = hash | Optimisation | Adopté (1er chargement 3G lente : 25,7 s → 8,9 s) |
| **V1.0** (validée par la recette QA finale) | voir `git log` (« Version V1.0 ») | Tests node 27/27 ; recette QA : « Validée pour livraison » ; vrais téléphones : à faire par l'utilisateur |
