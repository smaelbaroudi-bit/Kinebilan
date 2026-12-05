# KinéBilan — Notes de version

## V1.1 — décembre 2026

**Bilan adaptatif (vue guidée)**
- 4 étapes : motif et orientation → interrogatoire → examen → synthèse et plan.
- Orientation zone › articulation › profil clinique › côté : 56 profils (membre supérieur, membre inférieur,
  rachis cervical / dorsal / lombaire, gériatrie, neurologique, respiratoire, pelvi-périnéal, ATM), avec
  « Je ne sais pas encore » (examen de dépistage).
- Fil d'Ariane modifiable ; réorientation sans perte de données.
- Nouveau module « Rachis dorsal ».

**Gain de temps**
- Essentiel affiché par défaut, complémentaire sur « + Plus d'éléments ».
- Côté atteint demandé une fois ; raccourcis *Aucun drapeau rouge*, *Amplitudes normales*, *5/5 partout* ;
  puces (motifs, antécédents, activités limitées, objectifs suggérés, techniques suggérées) ; un questionnaire
  recommandé par profil ; pré-remplissage depuis la fiche patient ; doublons retirés de l'essentiel.
- Mesuré par test automatique (même contenu, sans questionnaire) : épaule 48 touchers / 5 saisies (vue complète :
  73 / 11) ; lombalgie aiguë 37 / 4 (54 / 7) ; gonarthrose 45 / 7 (68 / 10). Durée de saisie estimée ≈ 2 min
  (non chronométrée sur téléphone).

**Fiche papier**
- Bilan généraliste à remplir à la main, 1 page A4 noir et blanc, vierge (liste des patients) ou pré-remplie
  (fiche patient).

**PDF** : ligne « Orientation » et motifs en puces dans la fiche de synthèse et le bilan complet ; le reste est inchangé.

**Conservé** : vue complète V1, PDF complet / synthèse, programme d'exercices, sauvegarde chiffrée, évolution,
alertes, hors-ligne.

## V1.0 — novembre 2026

Première version livrée. Application web installable (PWA) pour iPhone et Android, en français,
100 % locale et hors connexion.

### Fonctionnalités

**Cabinet et patients**
- Réglages du cabinet (nom, praticien, titre, adresse, téléphone, e-mail, RPPS, ADELI), logo, signature au doigt.
- Patients : création, recherche (accents ignorés), fiche, modification, suppression avec tous les bilans.

**Bilans**
- Bilans initial, intermédiaire et final ; un bilan de suivi pré-coche les modules du précédent ;
  « Reprendre les valeurs du bilan précédent » section par section ; duplication.
- Tronc commun BDK et 12 modules activables (rachis cervical, rachis lombaire, épaule, coude-poignet-main,
  hanche, genou, cheville-pied, ATM, gériatrie, neurologique, respiratoire, périnéologie).
- 12 échelles calculées automatiquement : Oswestry, NDI, QuickDASH, Constant-Murley, Lequesne (hanche, genou),
  Lysholm, CAIT, Tinetti, Berg, FES-I court, ICIQ-UI SF ; tests chronométrés interprétés (TUG, 6MWT…).
- Schéma corporel face / dos (douleur, irradiation, paresthésie, raideur, intensité).
- Tous les champs facultatifs ; les champs vides n'apparaissent pas dans le PDF.
- Enregistrement automatique continu, récupération de la saisie après une fermeture brutale.
- Section « Traitement effectué et évolution » réservée aux bilans de suivi.

**Automatisations locales (sans IA en ligne)**
- Alerte visible en cas de drapeau rouge, avec lien vers la section.
- Brouillon de diagnostic kiné et de conclusion rédigé à partir des données, à relire.
- Rappel « Prochain BDK attendu : séance n » sur la fiche de synthèse (règles NGAP, cas neurologique compris).

**PDF**
- « Bilan complet » : fiche de synthèse autonome en page 1 (contenu HAS / NGAP) + bilan détaillé,
  tableau d'évolution entre bilans, signature.
- « Synthèse seule (1 page) » pour le prescripteur ou le médecin traitant.
- Partage par le menu natif du téléphone (ou téléchargement).

**Programme d'exercices**
- Bibliothèque intégrée, texte seul (objectif, position, consignes, dosage, précautions, niveau, variantes).
- Jusqu'à 6 suggestions d'après les modules, l'âge et les déficits relevés, à valider par le praticien.
- Exercices personnalisés, dosage réglable, côté, consigne personnelle, ordre, reprise du programme précédent.
- PDF patient séparé en gros caractères, avec encadré de sécurité (règle de douleur).

**Sauvegarde**
- Sauvegarde chiffrée par mot de passe (AES-GCM 256, PBKDF2 600 000 itérations), rappel après 14 jours.
- Restauration et transfert entre téléphones (iPhone ↔ Android) ; import des anciennes sauvegardes non chiffrées.

**Technique**
- Hors connexion complet après la première ouverture ; pdfmake chargé à la demande
  (premier affichage en 3G lente : 25,7 s → 8,9 s).
- Mise à jour sur confirmation : bandeau « Nouvelle version disponible — Recharger ».
- Mode sombre automatique, zones tactiles ≥ 44 px.
- Aucun script ni service externe (politique de sécurité CSP stricte).
- 27 tests automatiques (`node tests/run.mjs`).

### Limites connues

- **Non testé sur de vrais téléphones par l'équipe** : uniquement sur Chromium en émulation mobile.
  La recette sur vrai iPhone et vrai Android est à faire avec `CHECKLIST_TELEPHONE.md`
  (installation, clavier, dictée, sélecteur de date, partage, impression, fichiers, hors connexion, mise à jour).
- **Pas de synchronisation** entre appareils : chaque téléphone a ses données ; transfert par sauvegarde uniquement.
- **Pas de chiffrement au repos** : les données de l'application ne sont protégées que par le verrouillage
  et le chiffrement natif du téléphone. Pas de code PIN dans l'application.
- **Réimport d'un patient supprimé** : l'import fusionne ; un patient supprimé depuis une sauvegarde réapparaît
  si on la réimporte (comportement expliqué dans Réglages).
- **Mot de passe de sauvegarde oublié** : la sauvegarde est irrécupérable (par conception).
- **PDF non chiffrés** : à transmettre de préférence par MSSanté. Pas d'export DMP / MSSanté intégré, pas de PDF/A.
- **Cotation et rythme des BDK** : fondés sur la NGAP (version 2019) ; à revérifier auprès de la CPAM
  et des textes en vigueur.
- **Questionnaires** : rédigés à partir des versions publiées ; les textes officiels (traductions françaises
  validées) sont à vérifier. Certains questionnaires peuvent être soumis à licence ou à autorisation de leurs
  auteurs (par exemple ICIQ-UI SF, et éventuellement QuickDASH, Oswestry, NDI) : vérifier les conditions
  avant un usage au-delà du cabinet.
- **Génération du PDF d'un très gros bilan** (12 modules remplis) : jusqu'à une dizaine de secondes sur un téléphone lent.
- Une seule fiche cabinet par appareil (pas de multi-praticiens) ; pas d'illustrations d'exercices.

## Pistes pour la V2

Issues des rapports d'optimisation et de sécurité (`docs/rapports/`) :

1. **Suppressions mémorisées** (« tombstones ») : un patient supprimé ne réapparaît plus à l'import
   (RGPD) ; préalable à toute synchronisation.
2. **Verrouillage de l'application et chiffrement au repos** : phrase de passe ou biométrie (WebAuthn),
   verrouillage après inactivité.
3. **Synchronisation chiffrée entre appareils** par un fichier échangé via iCloud / Drive (export incrémental,
   gestion des conflits) ; un vrai service de synchronisation nécessiterait un hébergement HDS.
4. **Illustrations d'exercices** (dessins légers chargés à la demande), éventuellement QR code vers une vidéo du cabinet.
5. **Multi-praticiens** : un profil et une signature par praticien.
6. **Export vers MSSanté / DMP** : à court terme PDF/A ou CDA à déposer avec son propre client MSSanté.
7. **PDF plus rapides** : recherche du niveau de synthèse par dichotomie (gain estimé 1 à 2 s), génération dans
   un Web Worker si le blocage est gênant sur de vrais téléphones.
8. **Option « vérifier une sauvegarde »** (déchiffrement test sans import) et rappel de sauvegarde selon le
   volume de données modifiées.
9. **Durée de conservation paramétrable** avec purge proposée (RGPD) et journal local des suppressions.
10. Sécurité : retirer `'unsafe-inline'` des styles (CSP).
11. Trame : lecture de l'inclinaison majeur-sol pour les suggestions lombaires (A-005).
