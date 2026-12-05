# KinéBilan — Guide utilisateur (V1.0)

KinéBilan sert à faire vos bilans kiné (BDK) sur le téléphone, à produire le PDF pour le médecin
et à remettre au patient une fiche d'exercices.

À retenir avant tout :

- **Les données restent sur votre téléphone.** Rien n'est envoyé sur Internet.
- **Chaque téléphone a ses propres données.** Pas de synchronisation automatique.
- **Sauvegardez régulièrement** (fichier chiffré par mot de passe). Sans sauvegarde, un téléphone perdu = des bilans perdus.

---

## 1. Installer l'application

Ouvrez l'adresse de l'application (fournie après la publication, voir `PUBLICATION.md`) **une première fois avec Internet**.

### Sur iPhone

1. Ouvrez l'adresse dans **Safari** (pas dans Chrome ni dans une autre application).
2. Touchez le bouton **Partager** (carré avec une flèche vers le haut).
3. Choisissez **« Sur l'écran d'accueil »**, puis **Ajouter**.
4. Lancez KinéBilan depuis l'icône de l'écran d'accueil.

### Sur Android

1. Ouvrez l'adresse dans **Chrome**.
2. Touchez le **menu ⋮** (en haut à droite).
3. Choisissez **« Installer l'application »** (ou **« Ajouter à l'écran d'accueil »** selon la version).
4. Lancez KinéBilan depuis l'icône.

Après cette première ouverture, l'application fonctionne **sans connexion**.

> Important : sur iPhone, l'application installée et Safari n'ont pas les mêmes données.
> Utilisez toujours l'icône de l'écran d'accueil.

---

## 2. Premiers réglages du cabinet

Depuis la liste des patients, touchez **⚙** (en haut à droite) : écran **Réglages**.

1. **Cabinet** : nom du cabinet, praticien, titre, adresse, code postal, ville, téléphone, e-mail, N° RPPS, N° ADELI.
   Ces informations apparaissent en en-tête des PDF.
   L'enregistrement est automatique (« Enregistré » s'affiche en haut).
2. **Logo** : **Choisir une image** (PNG, JPEG ou WebP). **Retirer** pour l'enlever.
3. **Signature** : signez avec le doigt dans le cadre. **Effacer** pour recommencer.
   Elle est apposée en bas des PDF.

Pensez aussi à protéger votre téléphone par un **code de verrouillage**.

---

## 3. Créer un patient

1. Dans la liste **Patients**, touchez le bouton rond **+** (ou **Nouveau patient** si la liste est vide).
2. Remplissez : **Nom** (seul champ obligatoire), Prénom, Date de naissance, Sexe, Téléphone, Profession,
   Médecin prescripteur, Notes.
3. Touchez **Enregistrer**. La fiche du patient s'ouvre.

Sur la fiche : **Modifier** pour corriger les informations. La barre **Rechercher un patient…**
de la liste trouve un patient par nom, prénom ou téléphone (accents ignorés).

---

## 4. Faire un bilan initial

### Créer le bilan

1. Sur la fiche patient, touchez **Commencer le bilan initial** (ou **+ Nouveau bilan**).
2. Choisissez le **Type de bilan** et la **Date du bilan**.
3. Touchez **Créer le bilan**.

### Vue guidée (par défaut, depuis la V1.1)

Le bilan s'ouvre en **vue guidée**, en 4 étapes : **① Motif et orientation → ② Interrogatoire → ③ Examen →
④ Synthèse et plan**. Touchez un numéro en haut pour changer d'étape, ou **Suivant ›** en bas.

1. **Orientation** : touchez la **zone** (membre supérieur, membre inférieur, rachis, autres bilans), puis
   l'**articulation**, puis le **profil clinique** (ex. *Tendinopathie de la coiffe*), puis le **côté**.
   Pas encore d'idée ? **Je ne sais pas encore** propose un examen de dépistage de l'articulation.
2. Le bilan se **spécialise** : seuls les questions, mesures et tests utiles au profil s'affichent, du côté atteint.
3. **+ Plus d'éléments** sous un bloc affiche le reste de la section. Les blocs sans élément essentiel sont
   rangés en fin d'étape, sous **Compléments facultatifs**.
4. **Raccourcis** : *Aucun drapeau rouge*, *Amplitudes normales* et *5/5 partout* (ne remplissent que les
   cases vides : corrigez ensuite les valeurs anormales), objectifs suggérés en puces, *Cocher les techniques
   suggérées*. *Comparer au côté sain* ajoute l'autre côté.
5. **Changer d'orientation** : touchez le **fil d'Ariane** (ex. « Membre supérieur › Épaule › Tendinopathie (D) ✎ »).
   **Rien n'est effacé** : ce qui a été saisi pour l'ancienne orientation reste visible (« Hors de l'orientation
   actuelle — données conservées ») et imprimé.
6. À l'étape ④, un **brouillon du diagnostic** est proposé à partir de vos saisies, marqué **« à relire »**
   tant que vous ne l'avez pas modifié.

Profession et prescripteur sont repris de la fiche patient ; le nombre de séances du plan reprend celui de la
prescription. Les anciens bilans s'ouvrent aussi en vue guidée, sans perte.

**Vue complète** (bouton en haut) : l'écran de bilan de la V1, avec toutes les sections et les modules ;
**Vue guidée** pour revenir. Les deux vues travaillent sur les mêmes données.

### L'écran du bilan (vue complète)

- **En haut** : ‹ (retour), le nom du patient, l'état (**Brouillon** ou **Terminé**), **☰** (sommaire),
  **PDF**. Juste en dessous : type et date du bilan, modifiables.
- **Au milieu** : les sections, à ouvrir une par une en les touchant.
- **En bas** : **✓ Terminer** (ou **↺ Rouvrir**), **Programme** (avec le nombre d'exercices), **PDF**.

Le **☰ Sommaire** permet d'aller directement à une section.

### Choisir les modules

Ouvrez la carte **Modules** et activez ceux de la prise en charge (rachis cervical, rachis lombaire, épaule,
coude-poignet-main, hanche, genou, cheville-pied, ATM, gériatrie, neurologique, respiratoire, périnéologie).
Les sections du module s'ajoutent au bilan.

Désactiver un module : les données saisies sont **conservées**, mais ne sont plus affichées ni imprimées.

### Saisir

- **Tous les champs sont facultatifs.** Laissez vide ce qui n'est pas pertinent : cela n'apparaît pas dans le PDF.
- Le compteur à côté de chaque section indique ce qui est rempli.
- Vous pouvez utiliser la **dictée vocale** du clavier dans les zones de texte.

### Schéma corporel (section Douleur)

1. Choisissez le type de symptôme (douleur, irradiation, paresthésie, raideur) et, si besoin, l'**Intensité (0–10)**.
2. Touchez la silhouette (face ou dos) à l'endroit voulu : une marque apparaît.
3. Touchez une marque pour la supprimer. **Annuler la dernière** ou **Tout effacer** sont aussi disponibles.

### Questionnaires et échelles

Répondez aux items : le **score se calcule tout seul**, avec son interprétation.
Si des items manquent, « Incomplet : x/y items renseignés » s'affiche.

### Enregistrement automatique

Il n'y a **pas de bouton Enregistrer** : tout est sauvegardé au fil de la saisie
(« Enregistré ✓ » en haut). Si l'application a été fermée brutalement, la saisie est récupérée
à la réouverture (« Saisie non enregistrée récupérée »).

### Brouillon automatique

Dans **Diagnostic kiné** et **Conclusion**, le bouton **✎ Proposer un brouillon** rédige un texte à partir
des données saisies.

- Il ne remplit que les champs **vides**. Si des champs sont déjà remplis, il vous demande :
  **Remplacer** ou **Garder les miens**.
- Les champs proposés portent la mention **« Brouillon auto — à relire »**. Relisez et corrigez toujours.

### Alertes (drapeaux rouges)

Si un drapeau rouge est coché, un **encadré d'alerte** s'affiche en haut du bilan
(« Avis médical à envisager avant de poursuivre la prise en charge ») et un **⚠** apparaît dans l'en-tête.
Touchez une ligne de l'alerte pour aller à la section concernée.
L'alerte est une aide : la décision reste la vôtre.

### Terminer

Touchez **✓ Terminer** quand le bilan est fini. **↺ Rouvrir** le repasse en brouillon.

---

## 5. Bilans intermédiaire et final

1. Sur la fiche patient, touchez **+ Nouveau bilan**, choisissez **Bilan intermédiaire** ou **Bilan final**.
2. Les **modules du bilan précédent sont pré-cochés** et, en vue guidée, son **orientation** (zone › articulation › profil › côté) est reprise ; elle reste modifiable par le fil d’Ariane.
3. Dans chaque section, le bouton **↺ Reprendre les valeurs du bilan précédent (date)** recopie les valeurs
   de la dernière fois. Si la section contient déjà des valeurs, elles sont remplacées (confirmation demandée).
4. Une section **Traitement effectué et évolution** apparaît uniquement dans les bilans de suivi.
5. Le PDF contient un **tableau d'évolution** entre les bilans (les lignes stables sont masquées).

Autres actions sur un bilan : sur la fiche patient, touchez **⋯** à droite du bilan :
**Ouvrir**, **PDF bilan complet**, **PDF synthèse seule (1 page)**, **Programme d'exercices**,
**PDF programme patient**, **Dupliquer**, **Supprimer**.

**Rythme des BDK** : si vous renseignez le nombre de séances effectuées, la fiche de synthèse indique
« Prochain BDK attendu : séance n ».

---

## 6. Générer et partager le PDF

1. Touchez **PDF** dans le bilan. Choisissez :
   - **Bilan complet** : fiche de synthèse en page 1 + bilan détaillé (dossier, caisse) ;
   - **Synthèse seule (1 page)** : pour le prescripteur ou le médecin traitant.
2. Patientez quelques secondes (« Génération du PDF… »).
3. Le menu de **partage** du téléphone s'ouvre : Mail, Fichiers, impression, etc.
   Si le partage n'est pas disponible, le PDF est téléchargé ou ouvert.

> **Confidentialité** : le PDF contient des données de santé **non chiffrées**.
> Pour l'envoyer à un médecin, privilégiez une **messagerie sécurisée de santé (MSSanté)**
> plutôt qu'un e-mail classique, WhatsApp ou SMS.

### Fiche papier (bilan à remplir à la main)

Une fiche de bilan **généraliste d'une seule page A4**, à imprimer et remplir au stylo (cases à cocher,
échelles EVA à entourer, silhouettes face / dos à hachurer, lignes libres). Elle est lisible en noir et blanc.
Rubriques : identité, motif et zone, douleur, antécédents, drapeaux rouges, examen clinique (amplitudes,
force, tests D / G), limitations fonctionnelles, diagnostic et objectifs, plan de traitement, signature.

- **Fiche vierge** : sur la liste des patients, touchez **Fiche papier vierge** (en bas de la liste).
  L'en-tête du cabinet est imprimé si les réglages du cabinet sont renseignés.
- **Fiche pré-remplie** : sur la fiche d'un patient, touchez **Fiche papier pré-remplie** :
  nom, prénom, date de naissance (âge), sexe, téléphone, profession et prescripteur sont déjà imprimés.

Le PDF s'ouvre dans le menu de partage, comme les autres PDF (impression, Fichiers…). Les valeurs très
longues sont tronquées (« … ») pour que la fiche tienne toujours sur une page. Une fiche remplie contient des
données de santé : rangez-la comme le reste du dossier patient. Exemples (fictifs) :
`docs/exemple-fiche-papier-vierge.pdf`, `docs/exemple-fiche-papier-preremplie.pdf`.

---

## 7. Programme d'exercices

Ouvrez le programme avec le bouton **Programme** en bas du bilan.

### Composer le programme

- **Démarrer avec les N suggestions** : jusqu'à 6 exercices proposés d'après les modules, l'âge et les déficits
  relevés (amplitudes, force, équilibre, scores). **À valider par vos soins.**
- **Reprendre le programme précédent** : recopie le programme d'un bilan antérieur.
- **Parcourir la bibliothèque** : recherche par nom, filtre par module, catégorie et niveau (1 débutant,
  2 intermédiaire, 3 avancé). Touchez un exercice pour l'ajouter.
- **+ Créer un exercice personnalisé** (en bas de la bibliothèque) : nom, consignes (une par ligne),
  précautions. Puis **Ajouter**.

La carte **Suggestions** reste disponible pour ajouter d'autres exercices proposés
(**Ajouter toutes les suggestions**). Le bouton **+ Ajouter** en bas ouvre la bibliothèque.

### Ajuster chaque exercice

- **Dosage** : Séries, Répétitions, Maintien (s), Durée (min), Fois / jour, Côté.
- **Consigne personnelle** (facultatif).
- **Consignes et précautions** : afficher le détail de l'exercice.
- Les **contre-indications** marquées « praticien, non imprimé » sont pour vous seul : elles ne figurent pas sur le PDF.
- Flèches pour **monter / descendre** (ordre du PDF), **Retirer** pour enlever l'exercice.

### Consignes générales

**Fréquence** (choix rapides : Tous les jours, 5 jours sur 7…), **Durée du programme** (semaines),
**Conseils au patient**. Un encadré de sécurité (règle de douleur) est imprimé automatiquement.

### PDF patient

Touchez **PDF patient** : fiche lisible en gros caractères, avec en-tête du cabinet, à partager ou imprimer.

---

## 8. Sauvegarde chiffrée et transfert entre téléphones

### Sauvegarder

1. **Réglages** → **Sauvegarde et restauration** → **Exporter une sauvegarde**.
2. Choisissez un mot de passe (**8 caractères minimum** ; une phrase de plusieurs mots est idéale), confirmez-le.
3. Touchez **Chiffrer et exporter**, puis enregistrez le fichier `.json` (Fichiers, Drive, e-mail à vous-même…).

Un bandeau dans la liste des patients vous le rappelle si la dernière sauvegarde date de plus de 14 jours
(bouton **Sauvegarder**).

> **Mot de passe perdu = sauvegarde perdue.** Il n'est enregistré nulle part et personne ne peut le retrouver.
> Notez-le en lieu sûr.

### Restaurer / transférer vers un autre téléphone (iPhone ↔ Android)

1. Sur l'ancien téléphone : exportez une sauvegarde.
2. Faites parvenir le fichier `.json` au nouveau téléphone (Fichiers, Drive, AirDrop, e-mail…).
3. Sur le nouveau téléphone : **Réglages** → **Restaurer un fichier** → choisissez le fichier.
4. Saisissez le mot de passe → **Déchiffrer** → **Restaurer**.

Bon à savoir :

- L'import **ajoute** les données du fichier à celles de l'appareil ; pour une même fiche,
  la version la plus récente est conservée.
- **Un patient supprimé depuis cette sauvegarde réapparaîtra** si vous la réimportez. Supprimez-le à nouveau
  et refaites une sauvegarde.
- Un ancien fichier de sauvegarde **non chiffré** peut encore être importé : supprimez-le ensuite
  (et ses copies) puis exportez une sauvegarde chiffrée.

### Tout effacer

**Réglages** → **Effacer toutes les données** (double confirmation). Irréversible : sauvegardez avant.

---

## 9. Mises à jour

Quand une nouvelle version est publiée, un bandeau **« Nouvelle version disponible »** apparaît avec un bouton
**Recharger**. Touchez-le quand vous voulez : votre saisie est enregistrée avant le rechargement.
Il faut être connecté à Internet pour que la nouvelle version soit téléchargée.

---

## 10. Confidentialité et RGPD

KinéBilan ne collecte rien : pas de serveur, pas de compte, pas de statistiques.
**Vous êtes responsable du traitement** des données de vos patients. À ce titre :

- **Informez vos patients** que leurs données sont enregistrées (par exemple par une affiche ou un document remis).
- **Fixez une durée de conservation** et respectez-la (supprimez les patients concernés).
- **Répondez aux demandes d'effacement** : supprimer un patient efface aussi tous ses bilans.
  Pensez aux anciennes sauvegardes (voir § 8).
- **Protégez le téléphone** : code de verrouillage, mises à jour du système.
- Les données de l'application ne sont **pas chiffrées** sur le téléphone : elles sont protégées par le verrouillage
  et le chiffrement natif de l'iPhone ou d'Android.
- **Transmettez les PDF par MSSanté** de préférence.
- **Conservez les sauvegardes** dans un endroit sûr ; elles sont chiffrées, mais choisissez un mot de passe robuste.

---

## 11. Questions fréquentes

**L'application marche-t-elle sans Internet ?**
Oui, après la première ouverture en ligne : saisie, PDF, sauvegarde. Internet ne sert qu'aux mises à jour.

**J'ai perdu ou cassé mon téléphone.**
Les données étaient uniquement sur ce téléphone. Installez l'application sur le nouveau et restaurez
votre **dernière sauvegarde** (avec son mot de passe). Ce qui a été saisi après cette sauvegarde est perdu.

**Si je supprime l'application ou les données de Safari / Chrome ?**
Les bilans non sauvegardés sont **définitivement effacés**.

**Comment supprimer un patient ?**
Fiche du patient → **Supprimer le patient** (en bas) → confirmer. Ses bilans sont supprimés aussi.
Pour un seul bilan : **⋯** → **Supprimer**.

**Un patient supprimé est revenu.**
Vous avez restauré une sauvegarde plus ancienne que la suppression. Supprimez-le à nouveau, puis faites une nouvelle sauvegarde.

**À quel rythme faire les BDK ?**
Cas général : un BDK entre la 1re et la 10e séance, puis à la 30e, puis toutes les 20 séances.
Affections neurologiques et musculaires (hors atteintes périphériques radiculaires ou tronculaires) :
entre la 1re et la 10e séance, puis à la 60e, puis toutes les 50 séances.
Ces règles (NGAP) sont à vérifier auprès de votre CPAM : elles peuvent évoluer.

**Puis-je utiliser l'application sur deux téléphones ?**
Oui, mais chacun a ses propres données. Transférez-les par sauvegarde (§ 8) ; il n'y a pas de synchronisation.

**Le PDF ne s'ouvre pas / ne se partage pas.**
Réessayez ; vérifiez l'espace libre du téléphone. Signalez le problème avec la fiche de la check-list
(`CHECKLIST_TELEPHONE.md`, section « Signaler un problème »).
