# KinéBilan — Rapport de recette QA (Agent 7)

- **Version recettée : commit `5c52053`** (branche `ccr-0a60d935-x0rqsl`), servie depuis un instantané figé
  (`git archive`, aucun fichier du dépôt modifié). Le dépôt a avancé à `9b52a98` après la campagne : non recetté.
- Environnement : Chromium (Playwright) en émulation mobile, `isMobile`/`hasTouch`, deviceScaleFactor 1 ;
  390×844 (principal), 360×740, 320×640, 768×1024 ; clair et sombre. Pas de vrai iPhone/Android.
- Scripts rejouables : `qa/run-all.sh` (instantané + serveur + t1…t7), résultats `qa/out/*-results.json`, logs `qa/out/*.log`,
  PDF et captures dans `qa/out/`. Campagnes antérieures archivées : `qa/out-106fe28-partiel/`, `qa/out-00ad25a/`.
- Bilan 5c52053 : **t1** 56/61 · **t2** 29/29 · **t3** 11/11 · **t4** 28/36 · **t4b** 1/3 · **t5** 50/51 · **t6** 6/8 · **t7 (V1)** 48/51.
  Les échecs ne sont pas tous des anomalies : voir « Faux positifs » plus bas.
- Anomalies déjà connues (`docs/ANOMALIES.md` A-001…A-009) non re-signalées. Esthétique du PDF bilan exclue (refonte en cours) :
  seules les erreurs de **contenu** du PDF bilan sont signalées.

## Anomalies

| ID | Prio | Écran | Étapes de reproduction | Attendu | Observé | Fichier suspecté |
|---|---|---|---|---|---|---|
| QA-001 | **M** | Génération PDF (bilan) | Réglages avec un logo ou une signature `data:image/png;base64,AAAAAAAA` (PNG corrompu : passe la validation `isSafeImageDataURL` de l'import) → « Générer le PDF » (t4 E5) | PDF sans image (repli `stripGraphics`) ou message d'erreur | Toast « Génération du PDF… » infini, `pageerror: Unknown image format` ; **plus aucun PDF possible** jusqu'au rechargement (`busy` reste à true) | `js/pdf/generate.js:17` (erreur asynchrone de `getBlob` jamais rejetée, repli inopérant) ; `js/ui/screens/pdf.js` (`busy`) ; `js/backup.js` (regex trop permissive) |
| QA-002 | **M** | PDF bilan — contenu | Motif de prise en charge très long (≈ 8 000 car., t4b) ou 7 000 car. + autre champ prescription (t4 E3) → PDF | Tout le texte imprimé, sur plusieurs pages | 8 190 car. : **motif ET diagnostic médical absents** du PDF ; 7 000 car. : motif tronqué (17 phrases sur 45). Perte silencieuse | `js/pdf/build.js:524` (`_len: 0` ⇒ `dontBreakRows: true`) + encadré patient (tableau à une ligne) |
| QA-003 | m | PDF bilan — contenu | Patient/prescripteur avec une chaîne sans espace de ≥ 70 car. (URL, e-mail) → PDF (t4b « mot-long ») | Retour à la ligne forcé | L'encadré patient déborde à droite de la page ; texte du motif et du médecin coupé (1 phrase sur 2 visible) | `js/pdf/build.js` (patientBox / grid) |
| QA-004 | m | PDF bilan — synthèse | 12 modules remplis, dont Neurologie « Pathologie neurologique… » (t4 E4, `out/E4-12-modules.txt` l.34) | « Diagnostic médical » = diagnostic de la prescription | La ligne « Diagnostic médical » de la synthèse affiche le champ neuro `contexte` (« Valeur test contexte ») | `js/pdf/build.js:412-417` (regex `pathologie`, section prescription exclue) |
| QA-005 | m | PDF bilan — évolution | Bilan 1 : œdème Oui, périmètre G 40 ; bilan 2 : œdème **Non**, périmètre G 38 conservé → PDF bilan 2 (t4 E6) | Champs masqués (`showIf`) exclus partout | Absents des sections, mais présents dans le tableau d'évolution (« Genou G 40 → 38 cm, −2 cm mieux ») | `js/schema/indicators.js:47-57` (pas de test `showIf`) |
| QA-006 | m | Réglages | Saisir un champ, passer au suivant et taper immédiatement (fill automatisé, t1 S1.7) ; ou taper puis recharger < 500 ms | Toutes les valeurs enregistrées | Une valeur perdue en base au hasard (ADELI, praticien…) alors qu'elle reste affichée ; absente du PDF. Cause : `settings = await saveSettings(settings)` remplace l'objet par l'instantané antérieur à la frappe en cours. Pas de sauvegarde sur `pagehide` | `js/ui/screens/settings.js:173,181-186` |
| QA-007 | m | Réglages — signature | Tracer une signature puis quitter l'écran sans appuyer sur « Valider » (t1 S1.10) | Enregistrement automatique (comme le reste) ou avertissement | Tracé perdu silencieusement ; le PDF garde l'ancienne signature ou n'en a pas | `js/ui/signature.js:110` (`validate` seul déclencheur) |
| QA-008 | m | Éditeur de bilan | Saisir un texte puis recharger / fermer l'onglet en moins de 600 ms (t1 S3.15) | Valeur conservée | Valeur perdue (la sauvegarde sur `pagehide` est asynchrone et n'aboutit pas). OK : retour arrière dans l'app (E9.1) et passage en arrière-plan `visibilitychange` (E9.2) | `js/ui/bilan-editor.js:84` |
| QA-009 | m | Éditeur — sections | Créer un bilan **initial** (t7 V1.1) | « Traitement effectué et évolution » réservée aux bilans intermédiaire/final (description de la section) | Section affichée en 2e position dans le bilan initial | `js/schema/common.js:32` (`suivi`, sans filtre de type) / `js/schema/index.js` `getSectionsForBilan` |
| QA-010 | m | Éditeur — date | Effacer la date du bilan dans l'en-tête (t4 E7) | Date obligatoire ou valeur par défaut | Bilan sans date : liste « · Brouillon » sans date, nom de PDF sans date, bilan exclu des comparaisons | `js/ui/bilan-editor.js` (`dateInput.onchange`) |
| QA-011 | m | Éditeur — sommaire | Ouvrir le sommaire (☰) puis bouton retour du navigateur / geste retour Android (t4 E8, capture `45-…`) | Sommaire fermé | Le sommaire reste affiché par-dessus la fiche patient | `js/app.js:50` (ne retire que `.backdrop`) ; `js/ui/bilan-editor.js:299` (`.be-sheet-backdrop`) |
| QA-012 | m | Fiche patient | Date de naissance 01/01/2030 (t4 E10.3) | Refus | Acceptée, affichage « -4 ans » (`max` ignoré car `novalidate`) | `js/ui/screens/patient-form.js:14,25` |
| QA-013 | m | Mode sombre | Puces sélectionnées (tests +/−/NT, modules, Oui/Non, côté) en sombre (captures `5x-390-sombre-*`) | Contraste ≥ 4,5:1 | Texte blanc sur `#2dd4bf` : **1,86:1**, peu lisible | `css/form.css:62` (`color:#fff`) + `css/app.css:75` |
| QA-014 | m | Ergonomie tactile | Audit des cibles à 390/360/320 px (`out/cibles-petites-390.txt`) | Zones ≥ 44 px (CDC §4) | Boutons EVA 27×44 px (23 px à 320) ; type/date de l'en-tête 40 px de haut ; « Effacer » EVA 36 px ; lien téléphone 19 px ; marques du schéma 23–30 px ; puces des tests 40 px à 360 | `css/form.css` (`.f-eva-btn`, `.be-header-fields .f-input`), `css/widgets.css` |
| QA-015 | m | Liste patients | Rechercher « oedipe » pour « Œdipe » (t1 S2.9) | 1 résultat | 0 (ligature œ/æ non normalisée) | `js/ui/screens/patients.js:9` |
| QA-016 | C | Questionnaires | Ouvrir QuickDASH | « 1. Ouvrir un pot… » | « 1. 1. Ouvrir un pot… » (numéro en double) | `js/ui/form-renderer.js:415` + libellés de `js/schema/scales.js` |
| QA-017 | C | Éditeur — en-tête | Patient au nom long | Âge visible | Nom tronqué par ellipse, l'âge est masqué avec lui | `.be-name` / `.be-age` (`css/form.css`) |

## Scénarios réussis (exécutés sur 5c52053)

- **Réglages** : premier lancement, 10 champs + logo PNG (input file) + signature tracée, persistance après rechargement (hors QA-006/007).
- **Patients** : création avec accents, apostrophes, guillemets, `<b>`, `<script>`, emoji (affichés tels quels, rien d'exécuté) ;
  tri FR ; recherche sans accents / casse / téléphone ; nom obligatoire ; patient sans date de naissance ; âge au 29/02.
- **Bilan initial** : 3 modules (épaule, cervical, gériatrie), texte, nombres avec virgule (« 120,5 », « 1 500 »), EVA, Oui/Non,
  puces, `showIf`, amplitudes (signalement < 75 %), testing (4-, 4+), tests spécifiques, QuickDASH complet = 50 %, Constant = 44/100,
  re-toucher une réponse l'efface, TUG / vitesse de marche interprétés, saisie invalide signalée, schéma corporel (tap tactile + clics,
  face/dos), ordre des sections, autosave et 14 valeurs typées relues après rechargement.
- **PDF bilan** (intercepté, converti en PNG, relu) : en-tête cabinet + logo, patient, prescription, synthèse, schéma corporel,
  tableaux, scores, signature, nom de fichier ; « Document provisoire » ; statut terminé/brouillon ; partage `navigator.share`
  (fichier PDF transmis) et annulation sans erreur ; bilan vide (1 page, ni « undefined » ni « NaN ») ; 12 modules entièrement
  remplis (23 pages, 12 échelles calculées, aucun type inconnu) ; textes longs réalistes (2 700 car.).
- **Bilan intermédiaire** : type proposé, modules pré-cochés, « Reprendre les valeurs du bilan précédent », tableau d'évolution
  (EVA, amplitudes, testing, QuickDASH, TUG) cohérent ; désactivation de module avec confirmation (données conservées, exclues du PDF),
  réactivation ; dupliquer ; supprimer un bilan ; supprimer un patient et ses bilans.
- **V1 — alertes** : bannière et pastille ⚠ avec 2 drapeaux rouges ; « Aucun drapeau rouge retrouvé » exclusif (décoche les autres,
  masque bannière et « Conduite tenue ») ; cocher un drapeau retire « Aucun » ; persistance ; évolution inattendue → alerte,
  « Aucun signe… » exclusif.
- **V1 — brouillons** : diagnostic kiné et conclusion générés à partir des données (amplitudes/normes, testing, EVA, TUG, drapeau,
  sans « undefined ») ; champ modifié conservé avec « Garder les miens » ; bilan vide → « Pas assez de données ».
- **V1 — section « Traitement effectué et évolution »** (bilan intermédiaire) : saisie, `showIf` des précisions, impression PDF.
- **V1 — programme d'exercices** : 6 suggestions justifiées (raisons) ; ajout ; bibliothèque (recherche, filtre module, niveau) ;
  ajout depuis la bibliothèque ; exercice personnalisé (caractères spéciaux) ; dosage, côté, consigne personnelle ; ↑↓ ; retirer ;
  fréquence, durée, conseils ; persistance après rechargement ; actions « Programme » et « PDF programme » sur la fiche patient ;
  reprise du programme au bilan suivant. **PDF patient** intercepté et relu : cabinet, patient, consignes de sécurité, 3 exercices
  dans l'ordre, dosage, note, exercice personnalisé, 6 semaines, conseils.
- **Sauvegarde chiffrée** : mot de passe < 8 car. et non concordant refusés ; fichier `format: encrypted`, PBKDF2-SHA256
  600 000 itérations, aucune donnée lisible ; mauvais mot de passe → message, nouvel essai ; bon mot de passe → données restaurées
  à l'identique ; effacer tout (double confirmation) ; import de l'ancien JSON en clair accepté sans doublon ; 8 fichiers invalides
  (non-JSON, vide, `null`, `[]`, autre application, incomplet, enveloppe chiffrée tronquée, éléments corrompus) : message clair,
  données intactes.
- **Hors ligne (SW v2)** : PRECACHE couvre 100 % des fichiers chargés (A-007 vérifiée) ; après **une seule visite** de l'accueil puis
  `setOffline` : liste, fiche, éditeur, PDF bilan, écran programme, PDF programme, réglages et signature, création de patient.
- **Sécurité** : aucun `innerHTML`/`insertAdjacentHTML`/`eval`/`new Function` dans `js/` ; aucune requête hors origine ; CSP présente ;
  charges XSS (ids, modules, valeurs, logo `javascript:`, signature `data:text/html`) jamais exécutées (CSP bloque l'image `javascript:`).
- **Ergonomie** : aucun défilement horizontal sur 10 écrans × 5 configurations (390 clair/sombre, 360, 320, 768) ; aucune erreur
  console applicative.

## Faux positifs et résultats non concluants (pas des anomalies)

- t1 S9.1 : avertissements « Service Worker registration blocked » (Playwright bloque le SW dans ces scripts).
- t6 X2.4/X2.5 : requête `javascript:` bloquée par la CSP : c'est la protection attendue (logo injecté directement en base).
- t4 E10.4 / t4c : 2 PDF pour deux appuis espacés de 80 ms. Le PDF de test se génère en moins de 80 ms ; deux appuis dans la même tâche
  donnent bien 1 PDF. Non concluant.
- t7 V6.8 : programme vide → aucun PDF produit (comportement attendu) ; le toast d'avertissement n'a pas été capturé (expiré).
- t7 V7.4 : écran programme chargé hors ligne, mais la liste des suggestions n'a pas été vérifiée (section repliée quand le programme
  contient déjà des exercices).

## Non testé (et pourquoi)

- Vrais iPhone/Android (Safari iOS, installation PWA, clavier, partage natif, sélecteur de fichiers, `color-mix()` / `:has()` sur iOS 16.0–16.1) :
  impossible ici (CDC §4).
- Impression papier noir et blanc : seul le rendu PNG du PDF a été relu.
- Mise à jour du service worker (v1 → v2) chez un utilisateur existant, éviction du stockage, très gros volume (> 100 patients).
- Esthétique du PDF bilan (refonte en cours, hors périmètre) ; A-002 (PDF programme) déjà connue, non re-signalée.
- Commit `9b52a98` et suivants : postérieurs à la campagne.
