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
