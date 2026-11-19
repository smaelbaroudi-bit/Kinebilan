# KinéBilan — Étude des trames de bilan de référence et recommandations

_Agent 2 « Expert métier kinésithérapie » — 19/11/2026 — analyse seule, aucune modification de code._

Ce que j'ai lu : `docs/CAHIER_DES_CHARGES.md`, `docs/ARCHITECTURE.md`, `js/schema/common.js`, des extraits des modules
(épaule, genou, gériatrie, rachis lombaire), `js/pdf/build.js` (en-tête et ordre) et les 5 pages de
`docs/exemple-bilan.pdf`, converties en images et examinées une par une (bilan final d'une épaule droite, 3 bilans).

**Limite de la recherche :** l'outil de lecture de pages web n'avait pas accès aux domaines has-sante.fr, ordremk.fr,
legifrance, ameli.fr, etc. Je n'ai donc pas pu lire les PDF en entier. Les éléments ci-dessous viennent des extraits renvoyés par
la recherche web. Les points marqués « à vérifier » doivent être relus dans le texte officiel en vigueur, en
particulier la NGAP et l'avenant conventionnel actuels.

---

## 0. Sources consultées et ce qu'elles imposent

### 0.1 Obligatoire (réglementaire / conventionnel)

| Exigence | Source | Statut |
|---|---|---|
| Le MK établit un **bilan** comprenant le **diagnostic kinésithérapique**, les **objectifs de soins** et le **choix des actes et techniques**. Ce bilan est tenu à la disposition du prescripteur. Le **traitement mis en œuvre est retracé dans une fiche de synthèse** (CSP, art. R.4321-2). | [Légifrance – CSP, section actes MK](https://www.legifrance.gouv.fr/codes/id/LEGISCTA000006171311) ; [décret 2000-577](https://affairesjuridiques.aphp.fr/textes/decret-n-2000-577-du-27-juin-2000-modifiant-le-decret-n-96-879-du-8-octobre-1996-relatif-aux-actes-professionnels-et-a-lexercice-de-la-profession-de-masseur-kinesitherapeute/) ; [décret 2009-955](https://affairesjuridiques.aphp.fr/textes/decret-n-2009-955-du-29-juillet-2009-relatif-au-bilan-kinesitherapique/?pdf=608056) | **Obligatoire** |
| NGAP (titre XIV, dispositions générales du BDK) : une **fiche synthétique du bilan initial** (**évaluation, diagnostic kinésithérapique, protocole thérapeutique précisant le nombre de séances**) est adressée au prescripteur **dès le début du traitement**. Une **fiche synthétique finale** lui est adressée **au terme d'un traitement de 10 séances ou plus**. Le bilan s'enrichit au fil du traitement : protocole mis en œuvre, résultats, **conseils** et **propositions consécutives** (poursuite, entretien, prévention). La fiche est tenue à disposition du patient et du service médical. | [NGAP version du 1/09/2019 (CDOMK Sarthe)](https://sarthe.ordremk.fr/files/2019/10/NGAP-version-du-1er-septembre-2019.pdf) ; [CDN Ordre MK, 17/06/2021](https://jurisprudence.ordremk.fr/wp-content/uploads/2025/05/CDN-17-juin-2021-n°033-2019.pdf) ; [circulaire CNAMTS 2001](https://circulaires.ameli.fr/sites/default/files/directives/cir/2001/010302-A.PDF) | **Obligatoire** (version en vigueur à vérifier) |
| Le modèle de fiche de synthèse et son mode d'emploi viennent de la convention (FFMKR / AFREK / Assurance maladie). Il existe 3 fiches (initiale, intermédiaire, finale) et la finale vaut **compte rendu de fin de traitement**. L'identité du MK est engagée par la **date, le nom, le cachet et la signature**. | [Avis avenant convention, Légifrance](https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000000412296) ; [Mode d'emploi de la fiche de synthèse (DUMG Toulouse)](https://dumg-toulouse.fr/uploads/280a55ce865253f8bcd2ab1db207bb7359c1af77.pdf) | **Obligatoire** sur le fond. La forme est un modèle, **non imposée** |
| **Accès direct** (loi Rist, expérimentation CPTS depuis 2025) : le MK reporte un **bilan initial** et un **compte rendu des soins** dans le **DMP** et les adresse **au patient et au médecin traitant**. La prise en charge est limitée à 8 séances par épisode sans diagnostic médical, avec réorientation si aucune amélioration. | [sante.fr – accès direct](https://www.sante.fr/lacces-direct-aux-masseurs-kinesitherapeutes) ; [MACSF](https://www.macsf.fr/actualites/kinesitherapeutes-changement-pratique) ; [Vidal](https://www.vidal.fr/actualites/31512-acces-direct-aux-kinesitherapeutes-modalites-et-enjeux-de-l-experimentation-en-cours.html) | **Obligatoire** en accès direct |

### 0.2 Recommandé (HAS / ANAES)

- **ANAES 2000, « Le dossier du patient en masso-kinésithérapie »**. Les éléments y sont classés en *indispensables* et
  *préférables*. Indispensables : identité de l'assuré et **n° de Sécurité sociale**, **médecin prescripteur**, **prescription**,
  **histoire de la maladie**, **projet du patient**, **examen MK** (fiches de bilan **datées, identifiées, réactualisées**),
  **diagnostic kinésithérapique**, **objectifs avec priorités et délais**, traitement, **compte rendu de fin de traitement**.
  [HAS – fiche](https://www.has-sante.fr/jcms/c_272084/fr/le-dossier-du-patient-en-masso-kinesitherapie) ·
  [recommandations PDF](https://www.has-sante.fr/upload/docs/application/pdf/massokine_recos.pdf) ·
  [rapport](https://www.has-sante.fr/upload/docs/application/pdf/massokine.pdf)
- **HAS 2019, lombalgie commune** : rechercher tôt les **drapeaux jaunes**, avec un questionnaire composite (**STarT Back**,
  Örebro court) à l'appui. La HAS cite aussi les drapeaux bleus et noirs (travail, système de soins) et privilégie une rééducation **active** avec **exercices à domicile**.
  [Fiche mémo](https://has-sante.fr/upload/docs/application/pdf/2019-04/fm_lombalgie_v2_2.pdf) ·
  [arbre décisionnel](https://has-sante.fr/upload/docs/application/pdf/2019-04/reco315_arbre_decisionnel_cd_2019_03_28vd.pdf)
- **HAS, épaule** : douleur suivie par **EVA**, **tableau de synthèse de la mobilité**, distinction entre informations du bilan
  de début/fin et informations de séance. Les recommandations « rééducation de l'épaule » contiennent en annexe une
  **fiche de synthèse du BDK**.
  [Rééducation épaule](https://has-sante.fr/upload/docs/application/pdf/2011-03/reeducation_epaule_-_recommandations.pdf) ·
  [Coiffe des rotateurs](https://has-sante.fr/portail/upload/docs/application/pdf/coiffe_des_rotateurs_-_recommandations.pdf) ·
  [Arbre tendinopathie 2023](https://www.has-sante.fr/upload/docs/application/pdf/2023-08/arbre_decisionnel_fiche_pec_tendinopathie_v2-190723.pdf)
- **HAS, genou / LCA (2008)** : critères de suivi. Le rééducateur doit recevoir le type de chirurgie, la fixation,
  l'état méniscal et cartilagineux, et les consignes.
  [Critères de suivi LCA](https://has-sante.fr/jcms/c_639105/fr/criteres-de-suivi-en-reeducation-et-d-orientation-en-ambulatoire-ou-en-soins-de-suite-ou-de-readaptation-apres-ligamentoplastie-du-croise-anterieur-du-genou)
- **HAS, chutes répétées (2009) et synthèse 2024** : ≥ 2 chutes / 12 mois. Tests à réaliser : **Romberg, station unipodale
  (≤ 5 s anormal), TUG (≥ 20 s en 2009, > 15 s dans la synthèse 2024)**. Rechercher aussi la peur de tomber.
  [Chutes répétées](https://www.has-sante.fr/jcms/c_793371/fr/evaluation-et-prise-en-charge-des-personnes-agees-faisant-des-chutes-repetees) ·
  [Synthèse 2024](https://www.has-sante.fr/upload/docs/application/pdf/2024-04/synthese_aps_personnes_agees_a_risque_de_chute.pdf)
- **Modèle CIF (OMS 2001)** : référentiel du raisonnement diagnostic. Il distingue fonctions et structures (déficiences), activités (limitations),
  participation (restrictions) et facteurs contextuels (environnementaux, personnels).
  [EM-Consulte – CIF](https://www.em-consulte.com/article/651389/classification-cif-selon-loms) ·
  [EMC – diagnostic kinésithérapique](https://www.em-consulte.com/article/1216568/figures/diagnostic-kinesitherapique) ·
  [World Physiotherapy – description de la profession](https://world.physio/sites/default/files/2024-03/PS-2023-Description-French.pdf)

### 0.3 Usuel (trames professionnelles, IFMK, modèles)

- Modèles de fiche de synthèse : la plupart suivent la même structure. Renseignements socio-administratifs (patient : nom,
  commune, n° SS ; prescripteur), puis prescription et indication, **bilan des déficits structurels** (articulaires,
  musculaires, douleur), **déficits fonctionnels**, autres problèmes généraux, **diagnostic kinésithérapique**,
  **objectifs court / moyen / long terme**, **protocole** (nombre et rythme des séances, lieu, individuel ou groupe,
  techniques), **conseils**, **propositions consécutives**, commentaires, date, signature, cachet.
  On trouve souvent trois colonnes « initiale / intermédiaire / finale » sur la même fiche.
  [Fiche type (fiche-bilan-kine.fr)](https://fiche-bilan-kine.fr/wp-content/uploads/2021/01/fiche-de-synthese-du-bilan-diagnostic-kinesitherapique.pdf) ·
  [Fiche type (PSA Auvergne)](http://psa.auvergne.free.fr/newsl_3/telechargement/page_masseur_fichesynthese.pdf) ·
  [Exemple Ameli : BDK AVC](https://www.ameli.fr/sites/default/files/160106-fiche_bdk_bilan_avc.pdf) ·
  [Kinescribe, trame en 8 rubriques](https://www.kinescribe.fr/bilan-kine.html)
- [Livret URPS-MK Pays de la Loire 2020 « BDK et outils numériques »](https://www.urps-mk-paysdelaloire.fr/wp-content/uploads/2021/01/Livret-daide-Bilan-Diagnostic-Kinesitherapique-et-outils-numeriques-URPS-MK-PDL-2020.pdf).
  Il insiste sur la différence entre la *fiche de bilan*, qui reste au dossier, et la *fiche de synthèse*, adressée au médecin. On confond souvent les deux.
- Cours IFMK et ouvrages (Elsevier-Masson, *Bien rédiger le BDK*) : anamnèse, examen, bilans **chiffrés avec outils validés**,
  initial / intermédiaire / final, diagnostic CIF, objectifs du patient, conclusion.
  [Fiche métrologie (tutoweb)](https://www.tutoweb.net/UserFiles/File/pedago/24-25/fiches/reeduc/fiche-c4l1-evaluation-et-metrologie-en-kinesitherapie.pdf)
- Il n'existe **pas de modèle officiel imposé** pour le bilan complet. Seul le **contenu** de la fiche de synthèse est encadré.

---

## (a) Structure de référence recommandée (section par section)

Principe directeur : **deux niveaux de lecture**. Une **page 1 « Fiche de synthèse »**, autonome, couvre le contenu
réglementaire : un médecin ou un médecin-conseil qui ne lit qu'elle a tout l'essentiel. Le **bilan détaillé** suit, dans l'ordre du raisonnement clinique :
contexte, examen analytique, examen fonctionnel, diagnostic CIF, projet thérapeutique.

| # | Section | Contenu | Statut |
|---|---|---|---|
| 0 | **En-tête** | Cabinet, praticien, titre, adresse, RPPS (cachet). Titre « Bilan diagnostic kinésithérapique » + type (initial / intermédiaire / final) + date. Pour un **final** : sous-titre « Compte rendu de fin de traitement » | Obligatoire (identification MK) |
| 1 | **Patient** | Nom, prénom, date de naissance et âge, sexe, **n° de Sécurité sociale (facultatif à la saisie)**, commune, profession, **médecin traitant** (accès direct) | Indispensable HAS (n° SS) / usuel |
| 2 | **Prescription / indication** | Prescripteur, date, nombre de séances prescrites, diagnostic médical, mentions (domicile, ALD, AT/MP). Variante **« accès direct »** sans ordonnance | Obligatoire |
| 3 | **SYNTHÈSE** (encadré page 1) | a) **Évaluation** : 3 à 6 indicateurs clés (EVA, amplitude ou force principale déficitaire, score fonctionnel) avec, en bilan de suivi, **valeur initiale → actuelle**. b) **Diagnostic kiné** en 1 à 3 lignes au format CIF. c) **Objectifs prioritaires**. d) **Protocole** : nombre de séances, rythme, lieu, techniques principales. e) En intermédiaire / final : **séances réalisées**, **résultats**, **conseils / auto-rééducation remise**, **propositions consécutives**. f) Drapeaux rouges : « aucun » ou conduite tenue | **Obligatoire (contenu NGAP)** |
| 4 | **Anamnèse** | Histoire de la maladie, mode de début, date, intervention et consignes chirurgicales, traitements, examens, antécédents, rééducations antérieures | Indispensable HAS (histoire de la maladie) |
| 5 | **Contexte de vie / facteurs contextuels** | Profession, arrêt de travail, activités et sport, latéralité, logement, entourage, aides techniques | Usuel (CIF : facteurs environnementaux) |
| 6 | **Dépistage** | Drapeaux rouges, **y compris leur absence documentée**. Drapeaux jaunes avec questionnaire validé si lombalgie (STarT Back) | Recommandé HAS. La traçabilité de l'absence est une sécurité médico-légale |
| 7 | **Projet / attentes du patient** | Objectif du patient en ses propres mots | **Indispensable HAS** (« projet du patient ») |
| 8 | **Douleur** | EVA actuelle / min / max, schéma corporel, type, horaire, facteurs aggravants et soulageants | Usuel, recommandé HAS |
| 9 | **Examen clinique analytique** (*fonctions et structures*) | Observation, morphostatique, trophicité, cicatrice, œdème, périmètres. Puis, **par région**, sous un même titre : amplitudes, force, tests spécifiques, neuro | Indispensable HAS (examen MK) |
| 10 | **Examen fonctionnel** (*activités et participation*) | Limitations d'AVQ, marche, escaliers, transferts, autonomie, **scores fonctionnels validés** (QuickDASH, Constant, Oswestry, Lequesne…), tests de performance (TUG, 6MWT) | Recommandé (outils validés) |
| 11 | **Diagnostic kinésithérapique (CIF)** | Déficiences, limitations, restrictions, facteurs contextuels favorisants / limitants, hypothèse ou problème principal, pronostic | **Obligatoire** (R.4321-2) |
| 12 | **Objectifs** | Court terme et moyen / long terme, **avec priorité et échéance** (« dans 4 semaines »), mesurables | **Obligatoire** (objectifs de soins). Priorités et délais : HAS |
| 13 | **Plan de traitement / protocole** | Techniques, **auto-rééducation**, fréquence, nombre de séances, lieu, individuel ou collectif | **Obligatoire** (choix des actes, nombre de séances) |
| 14 | **Évolution** (bilans de suivi) | Tableau comparatif limité aux indicateurs pertinents | Usuel, très utile au médecin-conseil |
| 15 | **Conclusion / propositions consécutives** | Arrêt / poursuite (N séances, motif) / réorientation médicale / entretien autonome / prévention. **Conseils donnés** | **Obligatoire en fiche finale** (NGAP) |
| 16 | **Signature** | Lieu, date, nom, signature, cachet (RPPS) | Obligatoire |

---

## (b) Écarts constatés avec l'app (tronc commun et PDF d'exemple)

### b1. Éléments obligatoires ou indispensables absents ou insuffisants
1. **Fiche finale incomplète par rapport à la NGAP**. Il n'existe aucun champ « **séances réalisées** », « **date de début des soins** »,
   « **résultats obtenus** », « **conseils / auto-rééducation remis** » ni « **propositions consécutives** » structurées.
   Tout passe aujourd'hui par le texte libre de la conclusion. Pour un bilan final, la synthèse page 1 n'affiche **aucun résultat**
   (EVA 7 → 3, Constant 45 → 77, flexion D 95° → 145°), alors que c'est l'information principale du compte rendu de fin de traitement.
2. **Synthèse page 1 sans objectifs ni techniques**. Le contenu NGAP est évaluation + diagnostic + **protocole**. L'encadré
   montre la douleur, les scores, le diagnostic et les séances, mais **ni les objectifs ni les techniques**.
3. **Absence de drapeaux non traçable**. Comme les champs vides sont masqués, un bilan sans drapeau rouge n'en dit
   rien. Il manque une option explicite « Aucun drapeau rouge retrouvé » (et « aucun drapeau jaune »), affichée
   dans le PDF, ainsi qu'une **alerte** si des drapeaux sont cochés (cahier des charges 3.2-3).
4. **Identité** : pas de **n° de Sécurité sociale** (indispensable HAS au dossier), ni de **médecin traitant** (exigé en accès
   direct), ni de commune. Le modèle `Patient` ne prévoit pas ces champs.
5. **Accès direct non prévu**. La section Prescription suppose une ordonnance. Il manque un choix « Accès direct (sans
   prescription) » qui adapterait les intitulés et ajouterait le compteur ≤ 8 séances et l'envoi au médecin traitant.
6. **Objectifs sans priorité ni échéance** (HAS : « priorités et délais »). Les objectifs sont en texte libre, sans champ
   d'échéance ni consigne de formulation mesurable.
7. **Projet du patient** : présent (« Objectifs et attentes du patient ») mais placé tout à la fin. Il vaut mieux le
   recueillir à l'anamnèse, puisque c'est lui qui oriente le bilan.

### b2. Ordre et logique
- Le **bilan fonctionnel** du tronc commun (`position: 'start'`) passe **avant** l'examen analytique des modules, et les
  **scores fonctionnels** des modules (QuickDASH, Constant) se retrouvent **après** les tests. Sur le PDF, la page 2 enchaîne
  Bilan fonctionnel puis Épaule — Amplitudes, et la page 3 se termine par Épaule — Scores fonctionnels. L'ordre CIF serait :
  examen analytique (observation, puis modules : amplitudes / force / tests) → **examen fonctionnel** (limitations du tronc
  commun **et** scores des modules regroupés) → diagnostic.
  Proposition : une `position: 'after-modules'`, ou une catégorie `kind: 'fonctionnel'` sur les sections de scores, pour
  regrouper « Activités et participation ».
- Les **drapeaux** viennent avant la douleur : c'est correct. En revanche l'**anamnèse** mélange l'histoire clinique et le contexte de vie. Ce dernier
  serait mieux présenté comme une sous-partie « Facteurs contextuels », qui nourrit directement le diagnostic CIF.
- **Évolution** apparaît entre le plan de traitement et la conclusion : c'est cohérent, mais le tableau fait 1,5 page (pages 4–5) et
  repousse la conclusion et la signature en page 5.

### b3. Intitulés
- Les libellés du PDF reprennent les **aides à la saisie** : « Limitations d'activités (AVQ, transferts, habillage, toilette,
  préhension…) », « Restrictions de participation (travail, loisirs, sport, vie sociale) », « Rotation interne main-dos G
  (niveau atteint) ». Le libellé passe alors sur 3 lignes dans la colonne de 150 pt. Il faut un **libellé court dédié au PDF**
  (`pdfLabel`), par exemple « Limitations d'activités ».
- La répétition du préfixe « Épaule — » sur 4 titres de section alourdit la lecture. Mieux vaut **un seul titre de région
  avec le côté** (« Épaule droite ») et des sous-titres (Amplitudes, Force, Tests, Scores).
- « Côté évalué : Droit » n'apparaît que dans les scores. Le **côté atteint** devrait figurer dans l'en-tête de la région et
  dans la synthèse.
- « Bilan musculaire / Testing musculaire » fait doublon (titre de section + titre de tableau). Un seul titre suffit : « Force musculaire (cotation 0–5) ».
- Dans la synthèse, le diagnostic est une **concaténation par « — »** de 4 champs. On ne distingue plus déficiences, limitations,
  restrictions et hypothèse. Il faut soit des puces étiquetées (D / L / R), soit le brouillon automatique de diagnostic prévu en V1.

### b4. Doublons de saisie (voir aussi d)
- `aides_techniques` (anamnèse) et `aides` (fonctionnel) : même liste saisie deux fois.
- `limitations` / `restrictions` saisis dans **Bilan fonctionnel** puis dans **Diagnostic kiné**.
- `profession` et `prescripteur` existent dans la fiche Patient **et** dans le bilan.
- `nb_seances` existe dans la prescription **et** dans le plan (voulu : prescrites ou envisagées, mais à expliciter).

### b5. Contenu clinique (modules, constats ponctuels)
- **Rachis lombaire** : pas de **STarT Back** (questionnaire recommandé par la HAS 2019 pour stratifier le risque). Ajout léger
  conseillé (9 items, calcul simple).
- **Gériatrie** : la HAS 2009 demande **Romberg + station unipodale + TUG**. Le Romberg n'existe que dans le module
  neurologique. Il faut l'ajouter au module gériatrie et vérifier le seuil du TUG (≥ 20 s en 2009, > 15 s en 2024 : afficher la source).
- **Tests « NT »** : la ligne Yocum « NT / NT » est imprimée. Un test non testé n'a pas sa place dans le PDF, ce qui est cohérent avec la
  règle « vide = absent ».

---

## (c) Recommandations de présentation PDF (priorisées)

### Priorité 1 — conformité et lisibilité médecin-conseil
1. **Page 1 = fiche de synthèse autonome.** Encadré structuré en 5 lignes fixes : **Évaluation** (indicateurs clés,
   avec « initial → actuel » en suivi) · **Diagnostic kiné** (D / L / R en puces courtes) · **Objectifs** (2–3 prioritaires) ·
   **Protocole** (N séances × rythme, lieu, 3–4 techniques principales) · **Propositions** (pour le final : arrêt,
   poursuite N séances avec motif, réorientation, entretien). Une mention discrète « Drapeaux rouges : aucun » ou une alerte
   en gras doit figurer.
2. **Option d'export « Fiche de synthèse seule (1 page) »** en plus du « Bilan complet ». C'est ce que la NGAP demande
   d'adresser au médecin. Le bilan complet reste au dossier ou se transmet sur demande. Cette option réduit aussi la charge
   de lecture du prescripteur.
3. **Bilan final** : renommer en « Bilan final — compte rendu de fin de traitement » et ajouter dans la synthèse :
   période de soins (du … au …), **séances réalisées / prescrites**, résultats chiffrés, conseils remis
   (référence au programme d'exercices remis le …).
4. **Évolution compacte** (aujourd'hui environ 1,5 page) :
   - n'afficher **que le côté atteint**, ou une ligne avec les deux côtés quand le côté sain varie, et **masquer les lignes
     identiques sur tous les bilans** (« = stable » côté sain : 9 lignes inutiles dans l'exemple) ;
   - fusionner actif et passif sur une ligne (« 145° (160°) ») ou ne garder que l'actif par défaut ;
   - donner un titre court par groupe et laisser la colonne Évolution sans le mot « mieux » répété : une flèche
     ▲/▼ suffit, avec un « + » ou « − » qui reste lisible en noir et blanc. La légende reste en bas.
   - Objectif : **≤ 1/2 page** pour une région.

### Priorité 2 — hiérarchie et compacité
5. **Libellés courts pour le PDF** (`pdfLabel`) et colonne de libellés ramenée à environ 120 pt. On évite les libellés sur 3 lignes.
6. **Regrouper par région** : un titre « Épaule droite » (côté issu du champ « côté »), puis des sous-blocs Amplitudes, Force,
   Tests, sans répéter le préfixe.
7. **Schéma corporel réduit** : il occupe aujourd'hui environ 60 % de la page 2. Le passer à environ 45 % de la largeur, **à côté** des EVA
   et des caractéristiques de la douleur (2 colonnes). On gagne ainsi environ 1/3 de page.
8. **Tableaux d'amplitudes** : garder la colonne Norme et ajouter éventuellement une colonne « Déficit » (% ou écart avec le côté
   sain) sur le seul côté atteint. Valeurs déficitaires en **gras**, ce qui est déjà fait et fonctionne en noir et blanc. Intégrer
   « Rotation interne main-dos » au tableau (colonnes G/D) plutôt qu'en lignes libellé/valeur.
9. **Tests spécifiques** : masquer les tests NT, puis regrouper les tests **positifs** en tête ou les signaler en gras (déjà fait).
   Une option « positifs uniquement » rendrait le bilan plus compact.
10. **Scores** : une seule ligne par score, « QuickDASH 47,7 % — incapacité importante ». Les repères (« 0 = aucune
    incapacité… ») passent en note de bas de tableau ou disparaissent. Supprimer le sous-titre répété « QuickDASH —
    Incapacités du membre supérieur ». Ne pas répéter l'interprétation complète en synthèse **et** en section : la version courte va en synthèse,
    la version détaillée dans la section.
11. **Sauts de page** : garder ensemble Diagnostic, Objectifs et Plan (le bloc « projet thérapeutique »). Conclusion et
    signature ne doivent jamais se retrouver seules en haut de page.

### Priorité 3 — esthétique
12. La charte actuelle (bleu-vert, titres colorés, filets fins, fond teinté pour le bloc diagnostic et projet) est **propre et
    sobre**. On la conserve. Points à ajuster : contraste des libellés gris (trop clairs à l'impression laser, à foncer d'environ 15 %),
    taille minimale 8,5 pt pour les valeurs, et un **filet ou numéro de section** (1. Contexte, 2. Examen, 3. Fonctionnel,
    4. Diagnostic et projet) pour donner le plan d'un coup d'œil.
13. Pied de page : ajouter la **date de naissance** à côté du nom, pour identifier sans ambiguïté une page isolée, ce que l'ANAES
    recommande pour les fiches « identifiées ».
14. Pour les bilans de suivi, une **mini-courbe** (sparkline) de l'EVA et du score principal dans la synthèse est possible en
    option. Elle reste lisible en noir et blanc si chaque point porte sa valeur.

---

## (d) Éléments superflus ou trop lourds à la saisie

| Élément | Constat | Proposition |
|---|---|---|
| `limitations` / `restrictions` en double (Fonctionnel + Diagnostic) | Double saisie | Ne garder la saisie qu'en Fonctionnel. Le Diagnostic est **pré-rempli** (brouillon automatique V1) et modifiable |
| `aides_techniques` (anamnèse) et `aides` (fonctionnel) | Même liste deux fois | Une seule liste, dans « Contexte de vie » |
| `profession`, `prescripteur` dans le bilan | Déjà dans la fiche Patient | Pré-remplir depuis la fiche Patient, sans redemander |
| EVA min + max + actuelle | 3 curseurs | Garder actuelle + max. Min est optionnel et repliable |
| Périmètres d'œdème (2 × repère + G/D) | Lourd si inutile | Déjà conditionnel : OK |
| Mentions de l'ordonnance (5 cases) | Peu utile cliniquement | Garder domicile / ALD / AT. Le reste est facultatif |
| Plan : 15 techniques | Long à parcourir | Présélection selon les modules actifs et les techniques fréquentes en tête. Les 5 premières cochées vont en synthèse |
| Pelvi-périnéal (47 champs), respiratoire (29), neuro (24) | Modules longs | Saisie en 2 niveaux : « essentiel » visible, « approfondi » replié |
| Questionnaires longs (Oswestry, Tinetti, Berg) | Lourds au cabinet | Prévoir la saisie du **score total seul** si le questionnaire a été rempli sur papier par le patient |
| Tests chronométrés : protocole de vitesse de marche (4 m / 10 m) | Détail rare | Valeur par défaut 4 m, champ replié |
| Pronostic | Rarement rempli | Garder, mais facultatif et replié |

---

## (e) Futur module « Programme d'exercices » : bonnes pratiques de la fiche patient

Sources : [Physio-pedia, *Strategies for Home Exercise Prescription*](https://www.physio-pedia.com/Strategies_for_Home_Exercise_Prescription) ;
[CERT, Slade et al. 2016, BJSM](https://bjsm.bmj.com/content/52/3/147.full) (description complète d'un exercice : matériel,
position, dosage, progression, adaptation) ;
[CHCS, littératie en santé](https://www.chcs.org/media/4-Improving-Written-Communication-to-Promote-Health-Literacy_2024.pdf) et
[CDC Clear Communication Index](https://www.cdc.gov/ccindex/widget.html) (police ≥ 12 pt, message principal en tête,
voix active) ; [Physitrack, synthèse sur l'adhésion](https://www.physitrack.com/en-ca/insights/10-minute-hep-build-home-exercise-programs-patients-do)
(source commerciale, à prendre avec prudence : adhésion souvent < 50 %, programmes courts de 3 à 5 exercices mieux suivis) ;
[modèle de surveillance de la douleur, Silbernagel 2007](https://physicaltherapyfirst.com/blog/continued-sports-activity-using-a-pain-monitoring-model-during-rehabilitation-in-patients-with-achilles-tendinopathy/)
(douleur tolérée ≤ 5/10, revenue à l'état de base le lendemain matin, pas d'aggravation d'une semaine à l'autre).
L'HAS lombalgie 2019 insiste aussi sur les exercices à domicile dans la rééducation active.

### Structure de la fiche (A4, 1 à 2 pages)
1. **En-tête** : cabinet, praticien, téléphone · « Mon programme d'exercices » · patient, date, date de la prochaine révision.
2. **Mon objectif** en une phrase, dans les mots du patient (repris de « objectifs et attentes du patient ») : par exemple
   « Pouvoir me coiffer sans douleur ». Relier explicitement le programme à l'objectif améliore l'adhésion.
3. **Quand et combien** : un encadré récapitulatif (« 5 jours sur 7, environ 15 minutes, de préférence le matin »).
4. **Les exercices** : **3 à 6 au maximum** (au-delà, l'adhésion chute). Une **carte par exercice**, numérotée, jamais coupée par
   un saut de page :
   - **Nom simple** (sans jargon) + objectif en 5 mots (« Assouplir l'épaule ») ;
   - **Position de départ** (1 ligne) ;
   - **Consignes** : 2 à 4 étapes numérotées, verbes à l'impératif, une action par phrase ;
   - **Dosage très visible**, en gras et en grand, dans une pastille : « 3 séries × 10 répétitions », « tenir 30 s », « repos
     1 min ». Préciser aussi tempo et charge si besoin, au format CERT ;
   - **Repère de difficulté** : « Effort ressenti : moyen (5–6/10) » ou « 2 à 3 répétitions encore possibles à la fin » ;
   - **Précaution** spécifique en italique, précédée d'un pictogramme textuel « ⚠ » (lisible en noir et blanc) ;
   - **Adaptation** : « Trop facile ? … / Trop difficile ? … » (progression et régression), ce qui pallie l'impossibilité de faire évoluer le papier ;
   - une case « Consigne personnelle du kiné ».
5. **Règles de sécurité générales** (encadré fixe) : la douleur pendant l'exercice est acceptable si elle reste **≤ 3–5/10**
   et revient à l'état habituel **le lendemain matin**. Arrêter et contacter le cabinet ou le médecin en cas de douleur vive, de
   gonflement, d'engourdissement, d'essoufflement inhabituel, de douleur thoracique ou de malaise. Respirer normalement, sans bloquer.
   Pour les personnes âgées : exercices d'équilibre près d'un appui stable (plan de travail), chaussures fermées, sol dégagé.
   Le seuil de douleur doit être réglable par le praticien et masqué si non pertinent (post-opératoire, neurologique).
6. **Suivi d'adhésion** : un tableau à cocher « semaine 1 à 4 × L M M J V S D » en bas de page. C'est simple, imprimable, et
   on le relit au bilan suivant.
7. **Signature** du praticien + rappel « Ce programme est personnel ; ne pas le modifier sans avis ».

### Typographie et mise en page
- Corps **≥ 12 pt** (14 pt pour les patients âgés ou malvoyants, option « gros caractères »), titres d'exercice 14–16 pt,
  dosage 14 pt gras. Interligne 1,3. Fond blanc, texte noir. **Aucune information portée par la couleur seule.**
- Phrases courtes (≤ 15 mots), vocabulaire courant (« genou plié » plutôt que « flexion de genou »). Les termes techniques
  vont entre parenthèses si on les garde.
- Une colonne. Pas de tableaux complexes pour les consignes.
- Pas d'illustration en V1 (hors périmètre). Les **consignes de position** doivent donc être d'autant plus précises.
  Idée pour la V2 : un QR code vers une vidéo du cabinet.

### Côté données (pour l'agent contenu)
- Chaque exercice reprend la grille du cahier des charges (nom, objectif, position, consignes, dosage, fréquence, précautions,
  niveau) **plus** `progression`, `regression`, `contreIndications` (bloquantes : par exemple pas d'exercice en charge si
  l'appui est interdit dans les consignes chirurgicales) et `tags` (module, déficit ciblé). Ces tags permettent la suggestion automatique.
- La suggestion doit **exclure** automatiquement les exercices incompatibles avec un drapeau rouge coché ou une consigne
  chirurgicale (appui, amplitude autorisée).
- Le bilan doit indiquer « Programme d'auto-rééducation remis le … (N exercices) », ce qui alimente les rubriques
  *conseils* de la fiche de synthèse et *propositions consécutives* (entretien autonome).
