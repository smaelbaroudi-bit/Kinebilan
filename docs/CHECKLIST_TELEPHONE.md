# KinéBilan V1.0 — Check-list de recette sur téléphone

L'équipe a testé l'application sur ordinateur, en **émulation** de téléphone (Chromium).
Cette check-list sert à la vérifier sur un **vrai iPhone** et un **vrai Android**.
Les points marqués **(non testé par l'équipe)** n'ont pas pu être vérifiés du tout.

**Mode d'emploi** : faites chaque parcours dans l'ordre, sur chaque téléphone.
Cochez la colonne du téléphone si le résultat attendu est obtenu. Sinon, notez le n° du point
et remplissez une fiche « Signaler un problème » (en bas).

Utilisez uniquement des **patients fictifs** (ex. « TEST Alice »).

| Téléphone | Modèle | Version du système | Navigateur | Date du test |
|---|---|---|---|---|
| iPhone | | iOS | Safari | |
| Android | | Android | Chrome | |

---

## 1. Installation (non testé par l'équipe)

| N° | Action | Résultat attendu | iPhone | Android |
|---|---|---|---|---|
| 1.1 | Ouvrir l'adresse de l'application (Safari sur iPhone, Chrome sur Android) | La liste « Patients » s'affiche, avec « Aucun patient » | [ ] | [ ] |
| 1.2 | iPhone : Partager → « Sur l'écran d'accueil » → Ajouter. Android : menu ⋮ → « Installer l'application » (ou « Ajouter à l'écran d'accueil ») | Une icône KinéBilan (bleu-vert) apparaît sur l'écran d'accueil | [ ] | [ ] |
| 1.3 | Lancer depuis l'icône | L'application s'ouvre en plein écran, sans barre d'adresse ; le nom affiché est « KinéBilan » | [ ] | [ ] |
| 1.4 | Regarder le haut et le bas de l'écran (encoche, barre de navigation) | Aucun bouton n'est caché sous l'encoche ou la barre du bas | [ ] | [ ] |

## 2. Réglages du cabinet

| N° | Action | Résultat attendu | iPhone | Android |
|---|---|---|---|---|
| 2.1 | ⚙ → remplir tous les champs Cabinet | « Enregistré » s'affiche ; pas de zoom automatique en touchant un champ | [ ] | [ ] |
| 2.2 | Quitter puis revenir dans Réglages | Toutes les valeurs sont conservées | [ ] | [ ] |
| 2.3 | Logo → « Choisir une image » → photo de la galerie | Le logo s'affiche dans l'aperçu | [ ] | [ ] |
| 2.4 | Signer avec le doigt | Le tracé suit le doigt sans faire défiler la page ; il est conservé après retour dans Réglages | [ ] | [ ] |
| 2.5 | Champ code postal / RPPS / téléphone / e-mail | Le clavier adapté s'ouvre (chiffres, téléphone, @) | [ ] | [ ] |

## 3. Patients

| N° | Action | Résultat attendu | iPhone | Android |
|---|---|---|---|---|
| 3.1 | « + » → remplir Nom, Prénom, Date de naissance, Sexe, Téléphone… → Enregistrer | La fiche du patient s'ouvre, l'âge est correct | [ ] | [ ] |
| 3.2 | Date de naissance (non testé par l'équipe) | Le **sélecteur de date natif** du téléphone s'ouvre ; une date future est refusée | [ ] | [ ] |
| 3.3 | Enregistrer sans nom | Message « Le nom est obligatoire. » | [ ] | [ ] |
| 3.4 | Liste → rechercher une partie du nom, sans accent | Le patient est trouvé | [ ] | [ ] |
| 3.5 | Fiche → Modifier → changer le téléphone → Enregistrer | La fiche est mise à jour ; toucher le numéro propose l'appel | [ ] | [ ] |

## 4. Bilan initial

| N° | Action | Résultat attendu | iPhone | Android |
|---|---|---|---|---|
| 4.1 | « Commencer le bilan initial » → « Créer le bilan » | L'écran du bilan s'ouvre, état « Brouillon » | [ ] | [ ] |
| 4.2 | Carte Modules → activer Épaule et Rachis lombaire | Les sections des deux modules apparaissent | [ ] | [ ] |
| 4.3 | ☰ Sommaire → toucher une section | La section s'ouvre ; le sommaire se ferme | [ ] | [ ] |
| 4.4 | **Clavier** (non testé par l'équipe) : saisir dans un texte long et dans un champ numérique | Le champ reste visible au-dessus du clavier ; clavier numérique pour les nombres ; pas de zoom | [ ] | [ ] |
| 4.5 | **Dictée vocale** (non testé par l'équipe) : micro du clavier dans une zone de texte (anamnèse) | Le texte dicté s'inscrit et reste enregistré après avoir quitté le bilan | [ ] | [ ] |
| 4.6 | Douleur : EVA, puis schéma corporel : ajouter 3 marques face et dos, en supprimer une | Les marques apparaissent là où le doigt touche ; toucher une marque la supprime ; la page ne défile pas pendant le toucher | [ ] | [ ] |
| 4.7 | Remplir un questionnaire (ex. Oswestry) en entier, puis en partie | Le score s'affiche et se met à jour ; « Incomplet : x/y » si partiel | [ ] | [ ] |
| 4.8 | Cocher un drapeau rouge | Encadré d'alerte en haut + ⚠ dans l'en-tête ; toucher la ligne mène à la section | [ ] | [ ] |
| 4.9 | Diagnostic kiné → « ✎ Proposer un brouillon » | Les champs vides se remplissent, marqués « Brouillon auto — à relire » | [ ] | [ ] |
| 4.10 | Saisir puis fermer brutalement l'application (balayer) aussitôt ; rouvrir | La saisie est retrouvée (éventuellement « Saisie non enregistrée récupérée ») | [ ] | [ ] |
| 4.11 | Recevoir un appel ou passer à une autre app pendant la saisie, revenir | Rien n'est perdu | [ ] | [ ] |
| 4.12 | « ✓ Terminer » | L'état passe à « Terminé » | [ ] | [ ] |

## 5. Bilan de suivi

| N° | Action | Résultat attendu | iPhone | Android |
|---|---|---|---|---|
| 5.1 | Fiche patient → « + Nouveau bilan » → Bilan intermédiaire | Message « Les modules du bilan du … seront pré-cochés » ; modules pré-cochés | [ ] | [ ] |
| 5.2 | Dans une section : « ↺ Reprendre les valeurs du bilan précédent » | Les valeurs précédentes sont recopiées après confirmation | [ ] | [ ] |
| 5.3 | Vérifier la section « Traitement effectué » | Présente dans le bilan intermédiaire, absente du bilan initial | [ ] | [ ] |
| 5.4 | ⋯ → Dupliquer | Un nouveau bilan à la date du jour s'ouvre, en brouillon | [ ] | [ ] |

## 6. PDF du bilan

| N° | Action | Résultat attendu | iPhone | Android |
|---|---|---|---|---|
| 6.1 | PDF → « Bilan complet » | « Génération du PDF… » puis le menu de partage s'ouvre (délai acceptable : noter la durée) | [ ] | [ ] |
| 6.2 | PDF → « Synthèse seule (1 page) » | PDF d'une page, logo, signature, en-tête cabinet corrects | [ ] | [ ] |
| 6.3 | Ouvrir le PDF | Accents corrects ; champs vides absents ; tableau d'évolution dans le bilan de suivi | [ ] | [ ] |
| 6.4 | **Partage** (non testé par l'équipe) : envoyer par **Mail** | Pièce jointe PDF nommée `Bilan_initial_NOM_Prenom_date.pdf` | [ ] | [ ] |
| 6.5 | Partage : **AirDrop** (iPhone) / **Partage à proximité** (Android) | Le PDF arrive et s'ouvre sur l'autre appareil | [ ] | [ ] |
| 6.6 | Partage : **WhatsApp** (pour test seulement, avec un patient fictif) | Le PDF est envoyé comme document | [ ] | [ ] |
| 6.7 | Partage : **Enregistrer dans Fichiers** (iPhone) / **Drive ou Téléchargements** (Android) | Le fichier est enregistré et se rouvre | [ ] | [ ] |
| 6.8 | **Impression** (non testé par l'équipe) : AirPrint (iPhone) / Imprimer via le service d'impression Android | Impression A4 lisible en noir et blanc, marges correctes | [ ] | [ ] |
| 6.9 | Annuler le menu de partage | Aucun message d'erreur ; on peut relancer | [ ] | [ ] |
| 6.10 | Toucher deux fois très vite sur PDF | Un seul PDF est produit | [ ] | [ ] |

## 7. Programme d'exercices

| N° | Action | Résultat attendu | iPhone | Android |
|---|---|---|---|---|
| 7.1 | Bilan → Programme | Écran « Programme d'exercices » avec « Démarrer avec les N suggestions » | [ ] | [ ] |
| 7.2 | Démarrer avec les suggestions | Jusqu'à 6 exercices ajoutés | [ ] | [ ] |
| 7.3 | + Ajouter → bibliothèque : rechercher, filtrer par module et niveau, ajouter | L'exercice est ajouté (« … ajouté ») | [ ] | [ ] |
| 7.4 | « + Créer un exercice personnalisé » → Ajouter | L'exercice apparaît dans le programme | [ ] | [ ] |
| 7.5 | Modifier séries / répétitions, côté, consigne personnelle, monter / descendre, Retirer | Les changements sont conservés après être sorti et revenu | [ ] | [ ] |
| 7.6 | Consignes générales : fréquence, durée, conseils | Conservés | [ ] | [ ] |
| 7.7 | PDF patient → partager / imprimer | PDF en gros caractères, ordre des exercices respecté, contre-indications « praticien » absentes | [ ] | [ ] |

## 8. Sauvegarde et transfert (non testé par l'équipe sur vrais appareils)

| N° | Action | Résultat attendu | iPhone | Android |
|---|---|---|---|---|
| 8.1 | Réglages → Exporter une sauvegarde → mot de passe de 7 caractères | Refusé (« au moins 8 caractères ») | [ ] | [ ] |
| 8.2 | Mot de passe correct → « Chiffrer et exporter » → enregistrer dans **Fichiers** (iPhone) / **Drive** (Android) | Le fichier `.json` est enregistré ; message « Sauvegarde chiffrée exportée (n patients, n bilans) » | [ ] | [ ] |
| 8.3 | Restaurer un fichier → **choisir le .json dans Fichiers / Drive** | Le sélecteur de fichiers s'ouvre et le fichier peut être choisi (pas grisé) | [ ] | [ ] |
| 8.4 | Saisir un mauvais mot de passe | « Mot de passe incorrect… » ; on peut réessayer | [ ] | [ ] |
| 8.5 | Bon mot de passe → Déchiffrer → Restaurer | « Restauration terminée » ; les patients sont présents | [ ] | [ ] |
| 8.6 | **Transfert iPhone → Android** puis **Android → iPhone** | Patients, bilans, programmes, logo et signature identiques sur l'autre téléphone | [ ] | [ ] |
| 8.7 | Supprimer un patient, puis restaurer une sauvegarde qui le contenait | Le patient **réapparaît** (comportement connu de la V1, expliqué dans Réglages) | [ ] | [ ] |

## 9. Affichage

| N° | Action | Résultat attendu | iPhone | Android |
|---|---|---|---|---|
| 9.1 | **Mode sombre** du système activé (non testé par l'équipe) | L'application passe en sombre ; tous les textes, puces sélectionnées et boutons restent lisibles | [ ] | [ ] |
| 9.2 | **Rotation** en paysage dans le bilan, le schéma corporel et la signature (non testé par l'équipe) | Mise en page correcte ; marques et signature non déformées ; rien n'est perdu | [ ] | [ ] |
| 9.3 | Taille de texte du système agrandie | Textes lisibles, boutons utilisables | [ ] | [ ] |
| 9.4 | Toucher tous les boutons avec le pouce | Aucun bouton trop petit ou difficile à atteindre | [ ] | [ ] |

## 10. Hors connexion (non testé par l'équipe sur vrais appareils)

| N° | Action | Résultat attendu | iPhone | Android |
|---|---|---|---|---|
| 10.1 | Avoir ouvert l'application une fois en ligne, puis activer le **mode avion** | — | [ ] | [ ] |
| 10.2 | Fermer complètement puis relancer depuis l'icône | L'application s'ouvre normalement | [ ] | [ ] |
| 10.3 | Créer un patient, un bilan, un programme | Tout fonctionne | [ ] | [ ] |
| 10.4 | Générer PDF bilan, synthèse et PDF patient | Les PDF sont produits | [ ] | [ ] |
| 10.5 | Exporter une sauvegarde | Fonctionne | [ ] | [ ] |
| 10.6 | Laisser le téléphone plusieurs jours sans ouvrir l'application, puis rouvrir | Les données sont toujours là | [ ] | [ ] |

## 11. Mise à jour (non testé par l'équipe chez un utilisateur réel)

À faire après la publication d'une nouvelle version (voir `PUBLICATION.md`).

| N° | Action | Résultat attendu | iPhone | Android |
|---|---|---|---|---|
| 11.1 | Avec Internet, ouvrir l'application (ou la ramener au premier plan) | Bandeau « Nouvelle version disponible » + bouton « Recharger » (peut demander une 2e ouverture) | [ ] | [ ] |
| 11.2 | Pendant une saisie, toucher « Recharger » | L'application se recharge une seule fois ; la saisie en cours est conservée | [ ] | [ ] |
| 11.3 | Vérifier patients et bilans | Tout est présent | [ ] | [ ] |

## 12. Suppression

| N° | Action | Résultat attendu | iPhone | Android |
|---|---|---|---|---|
| 12.1 | ⋯ → Supprimer un bilan | Confirmation demandée, puis bilan supprimé | [ ] | [ ] |
| 12.2 | Supprimer le patient | Confirmation, patient et bilans supprimés | [ ] | [ ] |
| 12.3 | Réglages → Effacer toutes les données | Deux confirmations, puis liste vide | [ ] | [ ] |

---

## Signaler un problème

Copiez ce modèle (un par problème) et envoyez-le au chef de projet.
**N'envoyez jamais de données de vrais patients** : utilisez des patients fictifs, y compris sur les captures.

```
N° du point de la check-list :
Téléphone (marque et modèle) :
Version du système (iOS ou Android) :
Navigateur / application installée (icône) :
Connexion : Wi-Fi / 4G / mode avion
Étapes pour reproduire :
  1.
  2.
  3.
Résultat obtenu :
Résultat attendu :
Le problème se reproduit-il ? toujours / parfois / une seule fois
Capture d'écran ou vidéo : (jointe)
```

Pour faire une capture : iPhone — bouton latéral + volume haut ; Android — marche/arrêt + volume bas.
