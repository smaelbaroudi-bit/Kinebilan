# KinéBilan — Cahier des charges V1

_Statut : en attente de validation finale par l'utilisateur — version du 19/11/2026_

## 1. Objectif

Permettre à un masseur-kinésithérapeute de réaliser au smartphone un bilan diagnostic kinésithérapique (BDK)
complet et rapide, d'en produire un **PDF A4 imprimable** destiné au médecin prescripteur, au dossier patient et
à la caisse, de suivre l'évolution du patient sur plusieurs bilans, et de remettre au patient un **programme
d'exercices adaptés** sous forme de fiche PDF séparée.

## 2. Contraintes structurantes

| Thème | Décision |
|---|---|
| Support | Smartphone **iPhone et Android** (même application, installable depuis le navigateur — PWA), utilisable aussi sur tablette / ordinateur |
| Réseau | Fonctionnement **hors ligne** après la première ouverture |
| Données | **Uniquement sur l'appareil** (aucun serveur, aucun compte). Chaque téléphone a ses propres données |
| Transfert entre appareils | Par **fichier de sauvegarde chiffré** (mot de passe) : export sur un téléphone, import sur l'autre |
| IA | **Pas d'IA en ligne**. Automatisations par règles locales uniquement (aucune donnée envoyée) |
| Publication | GitHub Pages (gratuit) — seul le code est publié, jamais les données |
| Identité | Nom « KinéBilan », couleur bleu-vert sobre |
| Praticien | Un profil cabinet par appareil |
| Coût | Aucun service payant |

## 3. Fonctionnalités

### 3.1 Déjà développées (à recetter)
- Réglages cabinet : nom, praticien, adresse, RPPS/ADELI, logo, signature tactile.
- Patients : liste, recherche, fiche, modification, suppression.
- Bilans initial / intermédiaire / final ; un bilan de suivi reprend les modules du précédent ; duplication.
- Tronc commun BDK : prescription, anamnèse, drapeaux rouges/jaunes, douleur (EVA + schéma corporel face/dos),
  observation, fonctionnel, diagnostic kiné, objectifs, plan de traitement, conclusion.
- 12 modules activables : rachis cervical, rachis lombaire, épaule, coude-poignet-main, hanche, genou,
  cheville-pied, ATM, gériatrie, neurologique, respiratoire, périnéologie.
- 12 échelles calculées automatiquement : Oswestry, NDI, QuickDASH, Constant-Murley, Lequesne (hanche, genou),
  Lysholm, CAIT, Tinetti, Berg, FES-I court, ICIQ-UI SF ; tests chronométrés interprétés (TUG, 6MWT…).
- **Tous les champs sont facultatifs** ; les tests non pertinents sont simplement laissés vides et
  **n'apparaissent pas dans le PDF** (décision utilisateur).
- PDF bilan : ordre BDK, encadré « Synthèse » en page 1, tableau d'évolution entre bilans, signature.
- Sauvegarde / restauration (fichier JSON en clair — **à chiffrer**, voir 3.2).

### 3.2 À développer en V1
1. **Programme d'exercices** (nouveau)
   - Bibliothèque d'exercices intégrée, classée par région / module, **texte seul** : nom, objectif, position de
     départ, consignes, dosage (séries × répétitions ou durée), fréquence, précautions / contre-indications,
     niveau (débutant → avancé).
   - **Suggestion automatique** selon les modules du bilan, l'âge, et les déficits relevés
     (amplitudes déficitaires, force < 4, équilibre, scores), puis **validation par le praticien** :
     cocher / retirer / ajouter, ajuster le dosage, ajouter une consigne personnelle.
   - **PDF patient séparé** : en-tête cabinet, nom du patient, date, liste des exercices lisible
     (gros caractères), consignes générales de sécurité, signature.
   - Le programme est lié au bilan et réutilisable/modifiable au bilan suivant.
2. **Sauvegarde chiffrée** par mot de passe (AES-GCM, clé dérivée PBKDF2), import compatible ancien format.
3. **Automatisations locales** : alerte visible si drapeau rouge coché ; brouillon de synthèse /
   diagnostic kiné généré depuis les données, modifiable par le praticien.
4. **Trame de bilan** : relecture et amélioration de la présentation (clarté, logique, esthétique) à partir
   de l'étude de trames de référence publiques.
5. Corrections issues de la recette QA.

### 3.3 Hors périmètre V1
IA en ligne, synchronisation automatique entre appareils, multi-praticiens, illustrations d'exercices,
code PIN à l'ouverture, télétransmission.

## 4. Exigences qualité

- Saisie confortable au pouce (zones ≥ 44 px), lisible en mode sombre.
- Aucune perte de données : sauvegarde automatique continue.
- PDF lisible imprimé en noir et blanc.
- Tests : calculs des scores, parcours complet patient → bilan → PDF → exercices → PDF patient,
  cas limites, sauvegarde/restauration. Validation finale sur vrais iPhone et Android par l'utilisateur
  (check-list fournie) — **non réalisable par l'équipe**, qui teste sur Chromium en émulation mobile.

## 5. Sécurité et conformité

- Données de santé stockées localement, protégées par le verrouillage du téléphone.
- Fichier de sauvegarde chiffré ; avertissement : sans le mot de passe, la sauvegarde est irrécupérable.
- Aucun script ou service externe chargé par l'application.
- Le praticien reste responsable du traitement (RGPD) : information du patient, durée de conservation,
  droit d'effacement (suppression d'un patient et de ses bilans).
