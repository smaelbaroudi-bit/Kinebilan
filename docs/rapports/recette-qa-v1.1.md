# Recette QA V1.1 — bilan adaptatif, gain de temps, fiche papier

Version testée : branche `v1.1-bilan-adaptatif` intégrée, commit **0062f76** (branche de recette `qa-v1.1`).
Référence : V1.0 publiée, commit **b93521f**. Environnement : Chromium (Playwright) en émulation mobile, servi en local.
Données fictives uniquement.

## VERDICT : Validée avec réserves

Les trois demandes de l'utilisateur sont satisfaites dans le navigateur de test ; aucune fonctionnalité V1 n'a disparu
et aucune régression n'a été trouvée par rapport à la V1.0 (mêmes échecs de scripts sur les deux versions, tous dus
aux scripts). Une anomalie majeure a été trouvée et corrigée pendant la recette (QA-102). Réserves :

- **QA-101 (mineure)** : le brouillon automatique du diagnostic est enregistré dès l'ouverture de l'étape 4, même sur un
  ancien bilan simplement consulté, et la mention « à relire » disparaît au rechargement.
- **QA-103 (mineure)** : après une réorientation, l'étape 3 garde les sections vides des modules précédents (page longue).
- Rien n'a été vérifié sur de **vrais téléphones** ni sur une **impression papier réelle** (voir « Non testé ») ;
  la durée de bilan est une **estimation**, pas une mesure chronométrée.

## Exigences → résultat → preuve

| # | Exigence | Résultat | Preuve |
|---|---|---|---|
| 1 | Fiche papier : 1 page A4, généraliste, simple, aérée | OK | t9 F3/F6/F7 (noms et réglages très longs + logo : 1 page) ; t11 L.1/L.2 ; `node tests/run.mjs` (rendu pdfmake réel) ; relecture des rendus 60, 110 et 300 dpi |
| 1 | Cases à cocher, échelles à entourer (EVA 0–10, force 0–5), lignes d'écriture | OK | Rendus `pdftoppm` relus |
| 1 | Rubriques identité, motif, antécédents, douleur, drapeaux rouges, examen clinique, limitations, objectifs, plan | OK (toutes présentes, + diagnostic kiné, schéma corporel face/dos, signature) | Rendus relus |
| 1 | Lisible en noir et blanc | OK (noir et gris uniquement, cases nettes à 300 dpi) | Rendu 300 dpi |
| 1 | Vierge + pré-remplie | OK (vierge depuis la liste, pré-remplie depuis la fiche patient, aussi hors ligne) | t9 F1–F7 ; t11 L.1/L.2 |
| 2 | Tronc commun court (motif, zone, contexte) | OK : étape 1 = 7 éléments essentiels (motifs en puces, accès direct, séances, diagnostic médical, mode de début, ancienneté) | run.mjs « étapes, redondances » ; t10 G1.* |
| 2 | Questions / tests adaptés à la zone puis au profil | OK pour les 10 profils parcourus (épaule-capsulite, genou-LCA, lombaire-radiculalgie, canal carpien, gériatrie-chuteur, neuro-AVC, respiratoire-BPCO, pelvi-périnéal-IUE, ATM myogène, dorsalgie) : module seul activé, éléments clés du profil affichés, aucune section d'un autre module, PDF avec ligne « Orientation » | t11 A.*.1–6 |
| 2 | Seulement les éléments pertinents | OK : 34 à 45 champs affichés par défaut selon le profil ; aucune section étrangère ; options filtrées par zone | t11 A.*.4 ; run.mjs « options filtrées » |
| 2 | Couverture MS / MI / rachis + gériatrie, neuro, respiratoire, pelvi-périnéal, ATM | OK : 56 profils (14 MS, 15 MI, 10 rachis, 17 autres) ; 10 parcourus de bout en bout dans le navigateur | `docs/rapports/profils-cliniques-v1.1.md` ; t11 A |
| 2 | « Je ne sais pas encore » | OK : examen de dépistage de l'articulation ; profil précisé ensuite sans perte, valeurs de dépistage toujours visibles | t11 B.1–B.4 |
| 2 | Revenir en arrière / corriger l'orientation sans perdre de données | OK : épaule → genou → lombaire → épaule : aucune valeur perdue (comparaison de toutes les valeurs), modules conservés, bloc « Éléments déjà saisis » avec les valeurs visibles (150°, Lachman +), PDF avec les valeurs des 3 orientations ; « ‹ Niveau précédent » | t11 C.1–C.10 ; t10 G7.* |
| 3 | Redondances retirées de l'essentiel | OK (profession, prescripteur, aides techniques de l'anamnèse, limitations / restrictions du diagnostic, séances du plan, motif en texte libre) | run.mjs règle 7 |
| 3 | Boutons / puces plutôt que texte | OK : 5 à 7 saisies clavier par bilan courant (contre 7 à 11 en vue complète) | t11 N |
| 3 | Essentiel par défaut, complémentaire à la demande | OK (« + Plus d'éléments (n) », jamais de champ en double) | t10 G3.6/G3.7 |
| 3 | Moins de touchers | OK : −33 % à −37 % de touchers pour le même contenu | t11 N (tableau ci-dessous) |
| 3 | Bilan courant < 5 min | **Estimé** à 2 à 2 min 30 de saisie (hypothèses ci-dessous) ; **non chronométré** sur téléphone | t11 N |
| C | Aucune fonctionnalité V1 supprimée | OK : vue complète (V1), PDF complet / synthèse, programme + PDF patient, sauvegarde chiffrée, évolution, alertes, hors-ligne, mise à jour SW | t1–t8 (mêmes résultats que la V1.0) ; t11 E, H, J, K, L |
| C | Anciens bilans V1 ouverts sans perte dans la vue guidée | OK : bilan créé par la vue complète **et** bilan créé par la vraie V1.0 (b93521f) puis application mise à jour sur la même origine : toutes les valeurs visibles sans rien ouvrir, aucune perte (ajouts : pré-remplissages et brouillon du diagnostic, cf. QA-101) | t11 D.0–D.6, D2.0–D2.3 |
| — | Bilan intermédiaire et final | OK après correction QA-102 : orientation reprise, section suivi à l'étape 1, « ↺ Reprendre (date) » par bloc depuis le bilan le plus récent, tableau d'évolution 150° → 170° → 175° dans le PDF | t11 E.1–E.9 |
| — | Côté unique / « Comparer au côté sain » | OK : colonne D seule (amplitudes, force, tests) ; G + D en comparaison ; une valeur saisie du côté sain reste affichée après désactivation | t11 F.1–F.3 ; t10 G3.1/G3.8 |
| — | Raccourcis ne remplissant que les cases vides | OK : 150° et Supra 3/5 conservés, côté sain non rempli ; relancé : « Aucune case vide à remplir » | t11 G.1–G.3 |
| — | Drapeau rouge → bannière | OK (bannière + pastille ⚠ dans l'en-tête, lien vers le bloc) ; « Aucun drapeau rouge » : pas d'alerte | t11 H.0–H.2 ; t10 G9.7 |
| — | Pré-remplissages | OK : profession, prescripteur, séances du plan = séances prescrites | t11 I.1–I.2 ; t10 G1.7/G4.3 |
| — | Programme depuis la vue guidée | OK : suggestions, PDF patient, retour à la vue guidée, compteur | t11 J.1–J.4 |
| — | Sauvegarde chiffrée export → effacement → import | OK : orientation, modules et données identiques ; rien de lisible en clair ; bilan rouvert en vue guidée | t11 K.1–K.5 ; t2 29/29 |
| — | Hors ligne (service worker) | OK : fiche papier vierge et pré-remplie, vue guidée, orientation, PDF du bilan, après une seule visite | t11 L.1–L.4 ; t8 F5.* |
| — | Aucune erreur console | OK (hors avertissements propres à Playwright) | t11 Z.1 ; t10 G10.1 |
| — | Pas de débordement horizontal à 320 et 360 px | OK (toutes les étapes, « Plus » ouverts, nom de patient très long, profil au libellé long) | t11 M.320.1, M.360.1 |
| — | Accessibilité de base | OK : tous les boutons et liens visibles ont un nom ; étapes et fil d'Ariane nommés (« Étape 3 : Examen », « Modifier : Genou ») ; puces principales ≥ 44 px, **sauf** puces des tests à 360 px quand les deux côtés sont affichés (40 px, préexistant V1.0, QA-104) | t11 M.*.2–4 |

## Tests exécutés

| Suite | V1.1 (0062f76) | V1.0 (b93521f) | Analyse |
|---|---|---|---|
| `node tests/run.mjs` | 44/44 | 27/27 | — |
| t1-parcours | 60/61 | 60/61 | S9.1 : avertissements Playwright (« Service Worker registration blocked », Canvas2D) comptés comme erreurs — script |
| t2-sauvegarde | 29/29 | 29/29 | — |
| t3-horsligne | 10/11 | 10/11 | FATAL-B : le script cherche « Générer le PDF » dans la feuille d'actions, renommé « PDF bilan complet » avant la V1.0 — script |
| t4-cas-limites | 34/36 | 34/36 | E2.2 : PDF « Douleur actuelle 0/10 » (format condensé) ; E10.4 : double clic souris synthétique — script |
| t4b | 3/3 | 3/3 | — |
| t4c-double-pdf | 1/3 | 1/3 | Clics synthétiques ; la recette V1.0 avait vérifié un seul PDF avec de vrais appuis tactiles — script |
| t4d-double-choix | 3/4 | 3/4 | Idem (E10.4f) |
| t5-ergonomie | 51/51 | 51/51 | — |
| t6-securite | 6/8 | 6/8 | X2.4/X2.5 : la CSP bloque `javascript:` (comportement attendu, compté comme violation) — script |
| t7-v1 | 48/51 | 48/51 | V4.5 : titre imprimé en capitales ; V4.6 : libellé abrégé « Aucun signe » ; V7.4 : bilan sans données donc sans suggestion — script |
| t8-final | 22/22 | 22/22 | Bandeau de mise à jour du SW, hors-ligne après 1 visite : OK |
| t9-fiche-papier | 8/8 | — (nouveau) | — |
| t10-adaptatif | 67/67 | — (nouveau) | — |
| **t11-recette-v1.1** (nouveau) | 130/131 | — | M.360.2 : QA-104 (préexistant) |

Les échecs sont **strictement identiques** (mêmes identifiants, mêmes messages) sur la V1.0 et la V1.1, exécutés
indépendamment sur deux instantanés `git archive`. La recette finale V1.0 (647e993) donnait déjà t1 60/61, t4 34/36,
t7 48/51, t4d 3/4 : ce sont les mêmes échecs, attribués alors aux scripts. Ils ne sont **pas** des régressions V1.1.
Mise à jour des scripts consignée (QA-105).

Après la correction QA-102 (commit 971bc1b, servi directement depuis le dépôt) : `node tests/run.mjs` 44/44,
t1 60/61 (même S9.1), t10 67/67, **t11 130/131** — seul échec : M.360.2, puces des tests à 40 px de large à 360 px
quand les deux côtés sont affichés (QA-104, préexistant V1.0, `css/form.css` inchangé). Partie D2 exécutée avec
l'instantané de b93521f.

**t11-recette-v1.1.js** (`tests/e2e/`) : parties A (10 profils) ; B (« Je ne sais pas encore ») ; C (réorientations
multiples + PDF) ; D (bilan V1 par la vue complète) et D2 (bilan créé par la vraie V1.0, `KB_ROOT_V10=<instantané b93521f>`,
même origine) ; E (intermédiaire / final), F (côté), G (raccourcis), H (alerte), I (pré-remplissages), J (programme) ;
K (sauvegarde chiffrée) ; L (hors ligne, SW actif) ; M (320 / 360 px, accessibilité) ; N (mesure des touchers).
`SECTIONS=A,C` limite les parties. Résultats : `tests/e2e/out/t11-*.json`, PDF et captures `out/t11-*`.

## Mesure des touchers et estimation de la durée

**Mesuré** (t11 N, automate, 360×740) : même contenu clinique saisi dans la vue guidée et dans la vue complète V1
(création du bilan, orientation, motif, interrogatoire, examen, objectifs, techniques, fréquence, PDF ; questionnaire
non rempli). Un toucher = un appui (y compris l'appui qui donne le focus à un champ, l'ouverture d'une section ou d'un
« Plus », « Suivant ») ; une sélection dans une liste = 2 touchers ; une saisie = un texte ou un nombre tapé au clavier.
Côté vue complète, les éléments pré-remplis par la vue guidée (prescripteur, profession) sont saisis, les techniques
suggérées cochées une à une, les objectifs tapés, le brouillon du diagnostic demandé par son bouton.
Les données obtenues sont identiques à une valeur près (séances du plan, pré-remplies en vue guidée seulement).

| Bilan | Vue guidée : touchers / saisies | Vue complète V1 : touchers / saisies | Écart touchers | Défilement (hauteurs d'écran) guidée / complète |
|---|---|---|---|---|
| Épaule — tendinopathie (D) | **48 / 5** | 73 / 11 | −34 % | 13 / 63 |
| Lombalgie aiguë | **37 / 4** | 54 / 7 | −31 % | 12 / 61 |
| Gonarthrose (G) | **45 / 7** | 68 / 10 | −34 % | 15 / 64 |

Aucun « Plus d'éléments » n'a été nécessaire pour ces trois bilans (tout l'utile est dans l'essentiel).
Le défilement de la vue complète est surestimé par l'ordre de saisie (celui de la vue guidée, qui oblige à remonter
dans l'accordéon) : à lire comme un ordre de grandeur.

**Estimé** (hypothèses explicites, non chronométrées) : 1,5 s par toucher (repérage compris), 4 s par saisie courte
(en plus du toucher), 10 s de lecture par étape (4 étapes) en vue guidée et 5 s par section ouverte (≈ 12) en vue
complète ; défilement non compté. Le temps d'examen du patient (mesurer, tester, écouter) n'est **pas** inclus.

| Bilan | Vue guidée | Vue complète V1 |
|---|---|---|
| Épaule — tendinopathie | 72 + 20 + 40 = **≈ 2 min 10** (+ ≈ 20 s avec le QuickDASH, 12 touchers mesurés par t10) | 110 + 44 + 60 = ≈ 3 min 35 |
| Lombalgie aiguë | 56 + 16 + 40 = **≈ 1 min 50** | 81 + 28 + 60 = ≈ 2 min 50 |
| Gonarthrose | 68 + 28 + 40 = **≈ 2 min 15** | 102 + 40 + 60 = ≈ 3 min 25 |

Objectif « bilan courant < 5 minutes » : **atteint selon l'estimation** pour la saisie (marge ≈ 2 min 30, même en
doublant le temps de repérage). À confirmer au chronomètre sur un vrai téléphone (check-list).

## Relecture des captures (360×740) et de la fiche papier

- Étapes claires : barre ①②③④, fil d'Ariane cliquable, « Aucun drapeau rouge » en gros bouton, « Amplitudes normales »
  et « 5/5 partout » bien visibles, objectifs en puces. Thème sombre lisible (captures t10 13–14).
- QA-103 : après épaule → genou → lombaire, l'examen fait ≈ 6,8 écrans, dont des cartes vides « Module ajouté au bilan ».
- QA-107 : carte « Observation et palpation — Rien d'essentiel ici » en tête de l'examen (place perdue).
- Bilan intermédiaire : étape 1 longue (≈ 4,6 écrans : liste complète des signes d'évolution inattendue et des
  14 motifs) — acceptable, à surveiller.
- En-tête : nom tronqué (« BERNARD Hé… ») par le bouton « Vue complète » à 360 px ; âge visible.
- Fiche papier : propre, aérée, nette à 300 dpi, noir et blanc ; QA-106 (rien pour neuro / respi / périnée / gériatrie /
  ATM sur la ligne « Zone », bas de page vide).

## Revue de code (adaptive.js, profiles/*, bilan-adaptive.js, bilan-session.js, fiche-papier*.js)

- Aucune donnée effacée par le moteur : il ne fait que choisir des champs ; `applyOrientation` ne retire que les
  modules vides apportés par l'orientation précédente ; options cochées et côtés déjà saisis toujours affichés.
- XSS : aucun `innerHTML` (tout passe par `h()` / `textContent`) ; la fiche papier n'emploie que des chaînes pdfmake.
- Écouteurs : `visibilitychange` / `pagehide` / crochet de mise à jour libérés par `cleanup()` ; même schéma que
  l'éditeur V1 (nettoyage différé si l'on quitte par le bouton retour du navigateur) — sans conséquence.
- Contrat respecté (`Plan.modules` enregistré, `onlySides`, `kind`, `hasMore`, règles 1–7 testées en node).
- QA-101 (brouillon du diagnostic persistant) et QA-102 (orientation non reprise, corrigée) relevés à la lecture puis
  confirmés par test.

## Anomalies (détail : `docs/ANOMALIES.md`)

| ID | Prio | État |
|---|---|---|
| QA-102 | M | Corrigé (971bc1b) — orientation reprise dans les bilans de suivi |
| QA-101 | m | Ouvert — brouillon du diagnostic écrit à l'ouverture de l'étape 4, marque « à relire » non conservée |
| QA-103 | m | Ouvert — sections vides des modules précédents affichées après réorientation |
| QA-105 | m | Ouvert — scripts de recette V1 obsolètes (échecs identiques V1.0 / V1.1) |
| QA-104 | C | Ouvert — puces des tests 40 px à 360 px (deux côtés), préexistant |
| QA-106 | C | Ouvert — fiche papier : zones non musculo-squelettiques, bas de page vide |
| QA-107 | C | Ouvert — carte « Observation » vide en tête de l'examen |

## Non testé

- **Vrais téléphones** (iPhone / Android, Safari / Chrome, clavier virtuel, installation PWA) : check-list
  `docs/CHECKLIST_TELEPHONE.md` à faire par l'utilisateur.
- **Impression papier réelle** de la fiche (seulement des rendus PDF relus à l'écran).
- **Chronométrage réel** d'un bilan : seule une estimation à partir des touchers mesurés est fournie.
- Lecteur d'écran (VoiceOver / TalkBack) : seuls les noms accessibles ont été vérifiés automatiquement.
- Les 46 profils non parcourus de bout en bout dans le navigateur (couverts par les tests node du résolveur).


## Phase 6 — corrections après recette (05/12/2026, Chef de projet)

| Anomalie | Correction | Vérification |
|---|---|---|
| QA-101 | Marque « Brouillon auto — à relire » enregistrée dans le bilan (`bilan.autoDraft`), retirée dès que le texte est modifié ; pas de brouillon automatique sur un bilan sans orientation (ancien bilan V1) — bouton « Proposer un brouillon » conservé | t10 67/67, t11 127/127 |
| QA-103, QA-107 | Blocs sans élément essentiel regroupés en fin d'étape (« Compléments facultatifs »), compacts | t11 127/127, capture 320 px relue |
| QA-104 | Puces des tests ≥ 44 px | t11 M.360.2 OK (seul échec de la recette) |
| QA-106 | Fiche papier : ligne « Autre » (neuro, respiratoire, pelvi-périnéal, gériatrie, ATM) | 1 page (tests node + pdfinfo), rendu relu |

Résultats après corrections : `node tests/run.mjs` 44/44 ; t9 8/8 ; t10 67/67 ; t11 **127/127** (même liste de vérifications que sur 53658f6, l'échec M.360.2 en moins).
Restent ouverts : QA-105 (scripts de recette V1 à mettre à jour — échecs identiques sur V1.0). Non testé : vrais téléphones, impression réelle, chronométrage réel.
