# KinéBilan

Application de **bilan diagnostic kinésithérapique (BDK)** pour smartphone, en français.
Elle s'installe depuis le navigateur sur iPhone et Android (application web, « PWA »), fonctionne **hors connexion**
et garde toutes les données **uniquement sur le téléphone** : pas de serveur, pas de compte, pas d'IA en ligne.

## Fonctionnalités

- **Réglages du cabinet** : nom, praticien, adresse, RPPS / ADELI, logo, signature au doigt.
- **Patients** : liste, recherche, fiche, modification, suppression (avec tous ses bilans).
- **Bilans initial, intermédiaire et final** : un bilan de suivi reprend les modules du précédent ;
  reprise des valeurs section par section ; duplication.
- **Tronc commun BDK** (prescription, anamnèse, drapeaux rouges et jaunes, douleur avec EVA et schéma corporel
  face / dos, observation, fonctionnel, diagnostic kiné, objectifs, plan de traitement, conclusion)
  et **12 modules** activables (rachis cervical et lombaire, épaule, coude-poignet-main, hanche, genou,
  cheville-pied, ATM, gériatrie, neurologique, respiratoire, périnéologie).
- **12 questionnaires et échelles calculés automatiquement** (Oswestry, NDI, QuickDASH, Constant-Murley,
  Lequesne hanche et genou, Lysholm, CAIT, Tinetti, Berg, FES-I court, ICIQ-UI SF) et tests chronométrés
  interprétés (TUG, 6MWT…).
- **Tous les champs sont facultatifs** ; ce qui est laissé vide n'apparaît pas dans le PDF.
- **Automatisations locales** : alerte en cas de drapeau rouge ; brouillon de diagnostic kiné et de conclusion
  rédigé à partir des données saisies, à relire.
- **PDF A4** : « Bilan complet » (fiche de synthèse en page 1 + bilan détaillé, tableau d'évolution entre bilans)
  ou « Synthèse seule (1 page) » pour le prescripteur.
- **Programme d'exercices** : suggestions selon le bilan, bibliothèque intégrée (texte seul), exercices
  personnalisés, dosage réglable, **PDF patient** séparé en gros caractères.
- **Sauvegarde chiffrée** par mot de passe (AES-GCM, clé dérivée PBKDF2), qui sert aussi au transfert
  entre téléphones (iPhone ↔ Android).

## Documentation

| Document | Pour qui | Contenu |
|---|---|---|
| [Guide utilisateur](docs/GUIDE_UTILISATEUR.md) | Praticien | Installation, utilisation pas à pas, sauvegarde, RGPD, FAQ |
| [Check-list téléphone](docs/CHECKLIST_TELEPHONE.md) | Praticien | Recette sur vrai iPhone et vrai Android |
| [Publication](docs/PUBLICATION.md) | Praticien / chef de projet | Mettre l'application en ligne sur GitHub Pages |
| [Notes de version](docs/NOTES_DE_VERSION.md) | Tous | Contenu de la V1.0, limites connues, pistes V2 |
| [Cahier des charges](docs/CAHIER_DES_CHARGES.md) | Projet | Besoin validé |
| [Architecture](docs/ARCHITECTURE.md) | Développeurs | Modèle de données, interfaces des modules |
| [Décisions](docs/DECISIONS.md) · [Anomalies](docs/ANOMALIES.md) | Projet | Journal des choix et des corrections |
| [Rapports](docs/rapports/) | Projet | Sécurité, NGAP, trames de bilan, recette QA, optimisation |

Des PDF d'exemple (patients **fictifs**) sont dans `docs/` : `exemple-bilan.pdf`, `exemple-synthese-initial.pdf`,
`exemple-synthese-final.pdf`, `exemple-programme.pdf`, `exemple-fiche-papier-vierge.pdf`, `exemple-fiche-papier-preremplie.pdf`.

## Développement local

Aucune installation ni étape de compilation : ce sont des fichiers statiques (HTML, CSS, JavaScript en modules natifs).

```sh
python3 -m http.server 8000
```

Puis ouvrir <http://localhost:8000/>. Le service worker (hors connexion) exige `http://localhost` ou `https://` ;
il ne fonctionne pas en ouvrant `index.html` directement depuis le disque.

## Tests

Sans dépendance (Node ≥ 20) :

```sh
node tests/run.mjs
```

Couvre les fonctions pures : calcul des 12 échelles (vide, partiel, complet, valeurs de référence), indicateurs
d'évolution (champ masqué exclu), `nextBdkDue`, règle `showIf` unique, drapeaux rouges, suggestion d'exercices,
`formatDosage`, construction des PDF bilan et programme (bilan vide et bilan riche), cohérence du schéma et de la
bibliothèque d'exercices, chiffrement de la sauvegarde, et vérifie que `sw.js` est à jour.

Avant une publication : `node tools/gen-precache.mjs` (met à jour la liste de précache et `CACHE_VERSION`), puis
les tests. Le parcours complet dans le navigateur (saisie, PDF réel, hors-ligne, mise à jour) se vérifie avec
Playwright en émulation mobile, puis sur de vrais iPhone et Android (voir la check-list).

## Structure du dépôt

```
index.html              page unique de l'application
manifest.webmanifest    installation (nom, icônes, couleurs)
sw.js                   service worker : fonctionnement hors connexion, mises à jour
css/                    styles (app, formulaires, widgets, programme)
icons/                  icônes de l'application
js/app.js               démarrage, routeur, bandeau de mise à jour
js/db.js                stockage local (IndexedDB)
js/backup.js, crypto.js sauvegarde chiffrée
js/schema/              contenu clinique : tronc commun, 12 modules, échelles, indicateurs
js/ui/                  écrans, éditeur de bilan, éditeur de programme, schéma corporel, signature
js/automation/          alertes (drapeaux rouges) et brouillons de synthèse
js/exercises/           bibliothèque d'exercices et suggestions
js/pdf/                 construction des PDF (bilan, synthèse, programme)
vendor/pdfmake/         librairie PDF embarquée (fonctionne hors connexion)
tools/gen-precache.mjs  génère la liste des fichiers mis en cache et la version
tests/run.mjs           tests automatiques
docs/                   documentation, rapports, PDF d'exemple fictifs
```

## Licences

- **pdfmake** 0.2 (`vendor/pdfmake/`) : licence MIT, © bpampuch, liborm85 — texte complet dans
  `vendor/pdfmake/LICENSE`. Les polices Roboto incluses dans `vfs_fonts.js` sont sous licence Apache 2.0.
- Les questionnaires cliniques sont rédigés à partir des versions publiées ; certains peuvent être soumis à
  conditions d'utilisation par leurs auteurs (voir les [notes de version](docs/NOTES_DE_VERSION.md)).
