# Profils cliniques du bilan adaptatif — V1.1

*Rapport de l'agent « Expert métier kinésithérapie + Backend schéma » — 05/12/2026.*
*Données : `js/schema/profiles/*.js` ; résolveur : `js/schema/adaptive.js` ; contrat : `docs/ARCHITECTURE.md` (V1.1).*

## Objet

Le bilan adaptatif ne crée aucun nouveau stockage : un **profil clinique** désigne, parmi les champs existants du
schéma, ceux qui sont affichés par défaut (« essentiels ») pour une orientation donnée (zone › articulation ›
profil › côté). Tout le reste du bilan reste accessible derrière « + Plus d'éléments » et dans la vue complète V1.
Un champ rempli n'est jamais caché.

Pour chaque profil : 3 à 6 questions propres (puces, boutons radio, cases ; texte libre exceptionnel), l'examen
essentiel du côté atteint (amplitudes clés — passives seulement quand elles sont décisives : capsulite,
post-opératoire, raideur, fracture —, muscles clés, 3 à 5 tests quand un test pertinent existe), **un** score
recommandé parmi les échelles de l'application, 4 à 6 objectifs courts et des techniques suggérées (valeurs de
« Techniques envisagées »). Le praticien reste libre : objectifs et techniques sont des suggestions à cocher.

## Socle commun à tous les profils (tronc commun)

| Étape | Essentiel par défaut | En « Plus » |
|---|---|---|
| 1. Motif et orientation | Motifs en puces, accès direct, nombre de séances prescrites, diagnostic médical ; mode de début, date de début, consignes chirurgicales (si post-opératoire), ancienneté (< 6 semaines / 6 semaines – 3 mois / > 3 mois). Bilans intermédiaire et final : séances effectuées, évolution inattendue, événements, résultats obtenus. | Motif rédigé, prescripteur, médecin traitant, date et mentions de l'ordonnance ; histoire, mécanisme. |
| 2. Interrogatoire | Drapeaux rouges (+ conduite tenue), EVA actuelle et maximale, type et horaire de la douleur, antécédents en puces, traitements, questions du profil, activités limitées en puces, arrêt de travail, sport interrompu, drapeaux jaunes. | Échelle utilisée, EVA minimale, schéma corporel, facteurs aggravants / soulageants, irradiations, antécédents rédigés, examens, profession, loisirs, latéralité (sauf membre supérieur), environnement… |
| 3. Examen | Examen du profil + score. Post-opératoire / traumatique : cicatrice et œdème (périmètres si œdème). | Observation et palpation, autres amplitudes / muscles / tests du module, autres scores. |
| 4. Synthèse et plan | Déficiences et hypothèses (brouillon automatique), projet du patient, objectifs à court terme (suggestions), techniques (suggestions), rythme, lieu. Bilan final : propositions et conclusion. | Limitations et restrictions (brouillon), facteurs, pronostic, objectifs à moyen terme, précisions, modalité, conclusion (initial / intermédiaire). |

Champs ajoutés au tronc commun (aucun champ V1 supprimé ni renommé) : `prescription.motifs`,
`anamnese.anciennete`, `anamnese.antecedents`, `anamnese.arret_sport`, `fonctionnel.activites_limitees` (options
proposées selon la zone / l'articulation, plus celles déjà cochées). Drapeaux rouges ajoutés, proposés seulement
pour l'orientation concernée (les drapeaux V1 restent proposés partout) : déformation structurale du rachis,
rachialgie d'horaire inflammatoire, douleur dorsale non mécanique / thoracique, traumatisme cervical à haut risque
(règle canadienne), impotence fonctionnelle totale ou déformation après traumatisme d'un membre. Le syndrome de la
queue de cheval (troubles sphinctériens / anesthésie en selle), le déficit neurologique progressif et le
traumatisme majeur existaient déjà : non dupliqués.

Nouveau module court **Rachis dorsal** : questions (postures, douleur à l'inspiration, irradiation intercostale,
terrain rachidien), mobilité active (flexion, extension ; rotations et inclinaisons G/D ; repères indicatifs),
indice d'Ott, palpation axiale (épineuses, pression postéro-antérieure) et latérale (paravertébrale,
costo-vertébrale, intercostale), ampliation thoracique, tests (compression thoracique, slump, Adams). Pas de
questionnaire : aucun score validé propre à la dorsalgie n'est disponible dans l'application.

## Mesure de la charge de saisie

Nombre d'éléments saisissables affichés par défaut, bilan initial vierge, côté unique (`countEssential` : un champ
= 1, un mouvement / muscle / test = 1 par côté affiché ; champs conditionnels masqués non comptés ; un
questionnaire compte pour 1, ses items étant remplis à part) :

- **Épaule › Tendinopathie de la coiffe / conflit — côté droit : 43** (étape 1 : 7, étape 2 : 15, étape 3 : 14,
  étape 4 : 7 ; 36 champs). Le QuickDASH ajoute 11 items.
- Tous profils : de 32 (encombrement bronchique) à 56 (névralgie cervico-brachiale : testing myotomal et tests
  neurodynamiques comparés G/D, le rachis n'étant pas latéralisé). Un test vérifie que chaque profil reste entre
  25 et 75.

## Liste des profils

*Section générée à partir des données (`js/schema/profiles/*.js`), libellés tels qu'affichés à l'écran.*

### Membre supérieur

#### Épaule

*Module : `epaule` — côté demandé : oui — score par défaut : QuickDASH — Incapacités du membre supérieur.*

**Dépistage (« Je ne sais pas encore »)** : Douleur nocturne ; Amplitudes actives : Antépulsion / élévation antérieure, Abduction, Rotation latérale coude au corps ; Amplitudes passives : Rotation latérale coude au corps ; Testing musculaire : Supra-épineux, Infra-épineux / petit rond, Subscapulaire ; Conflit sous-acromial : Neer, Hawkins-Kennedy ; Coiffe des rotateurs : Jobe, Patte, Belly press ; Instabilité et labrum : Appréhension.

##### Tendinopathie de la coiffe / conflit sous-acromial

- **Questions** : Douleur nocturne ; Activité répétée bras au-dessus de l'horizontale (travail, sport) ; Infiltration(s) déjà réalisée(s).
- **Remontés en essentiel** : Latéralité *(tronc commun)*.
- **Examen essentiel** : Amplitudes actives : Antépulsion / élévation antérieure, Abduction, Rotation latérale coude au corps ; Rotation médiale main-dos (niveau atteint) (côté atteint) ; Arc douloureux (60–120° d'abduction) ; Testing musculaire : Supra-épineux, Infra-épineux / petit rond, Subscapulaire ; Conflit sous-acromial : Neer, Hawkins-Kennedy ; Coiffe des rotateurs : Jobe, Patte, Belly press.
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Diminuer la douleur (EVA ≤ 3/10) et retrouver un sommeil sans réveil ; Récupérer une élévation active complète et indolore ; Renforcer la coiffe des rotateurs et les stabilisateurs de la scapula ; Reprendre progressivement les gestes bras levés (travail, sport) ; Rendre le patient autonome dans la gestion de la charge et l'auto-rééducation.
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Renforcement musculaire ; Thérapie manuelle / mobilisations ; Étirements / assouplissements ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial, côté unique) : 43.*

##### Rupture de la coiffe des rotateurs (traitement conservateur)

- **Questions** : Perte de force / difficulté à lever le bras ; Douleur nocturne ; Projet thérapeutique ; Infiltration(s) déjà réalisée(s).
- **Remontés en essentiel** : Latéralité *(tronc commun)*.
- **Examen essentiel** : Amplitudes actives : Antépulsion / élévation antérieure, Abduction, Rotation latérale coude au corps ; Amplitudes passives : Antépulsion / élévation antérieure, Rotation latérale coude au corps ; Testing musculaire : Deltoïde antérieur, Supra-épineux, Infra-épineux / petit rond, Subscapulaire ; Coiffe des rotateurs : Jobe, Lag sign en rotation externe, Belly press, Signe du clairon.
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Soulager la douleur, en particulier nocturne ; Préserver ou récupérer les amplitudes passives ; Renforcer le deltoïde antérieur et les rotateurs restants (compensation) ; Retrouver une élévation active fonctionnelle (gestes au-dessus de l'épaule) ; Informer le patient et préparer, si besoin, l'avis chirurgical.
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Renforcement musculaire ; Thérapie manuelle / mobilisations ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial, côté unique) : 44.*

##### Capsulite rétractile

- **Questions** : Phase de la capsulite ; Facteurs associés à la capsulite ; Douleur nocturne ; Infiltration(s) déjà réalisée(s).
- **Remontés en essentiel** : Latéralité *(tronc commun)*.
- **Examen essentiel** : Amplitudes actives : Antépulsion / élévation antérieure, Abduction, Rotation latérale coude au corps ; Amplitudes passives : Antépulsion / élévation antérieure, Abduction, Rotation latérale coude au corps, Rotation médiale à 90° d'abduction ; Rotation médiale main-dos (niveau atteint) (côté atteint) ; Testing musculaire : Deltoïde moyen, Infra-épineux / petit rond.
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Soulager la douleur sans forcer les amplitudes en phase douloureuse ; Expliquer l'évolution naturelle et ses phases (éducation, réassurance) ; Récupérer progressivement les amplitudes passives (RL1 en priorité) ; Retrouver les gestes du quotidien (se coiffer, main dans le dos) ; Rendre le patient autonome avec un programme d'auto-mobilisation pluriquotidien.
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Thérapie manuelle / mobilisations ; Programme d'auto-rééducation ; Physiothérapie (électrothérapie, cryothérapie, thermothérapie) ; Balnéothérapie.
- *Éléments essentiels affichés (bilan initial, côté unique) : 41.*

##### Instabilité / luxation de l'épaule

- **Questions** : Nombre d'épisodes de luxation / subluxation ; Âge au premier épisode ; Réduction de la luxation ; Appréhension dans certains gestes (armé du bras, sommeil) ; Sport à risque d'instabilité.
- **Remontés en essentiel** : Latéralité *(tronc commun)*.
- **Examen essentiel** : Amplitudes actives : Antépulsion / élévation antérieure, Abduction, Rotation latérale coude au corps, Rotation latérale à 90° d'abduction ; Testing musculaire : Subscapulaire, Infra-épineux / petit rond, Dentelé antérieur, Deltoïde moyen ; Instabilité et labrum : Appréhension, Relocation, Sulcus sign, Tiroir antérieur / postérieur.
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Restaurer la stabilité active (coiffe des rotateurs, stabilisateurs de la scapula) ; Améliorer le contrôle neuromusculaire en position d'armé ; Supprimer l'appréhension dans les gestes du quotidien ; Reprendre le sport progressivement, sur critères objectifs ; Prévenir les récidives (éducation, programme d'entretien).
- **Techniques suggérées** : Renforcement musculaire ; Reprogrammation neuromotrice / proprioception ; Éducation thérapeutique / conseils ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial, côté unique) : 44.*

##### Épaule opérée (coiffe, prothèse, stabilisation)

- **Questions** : Type d'intervention ; Immobilisation ; Durée d'immobilisation ; Travail autorisé par le chirurgien / le médecin.
- **Remontés en essentiel** : Latéralité *(tronc commun)* ; Cicatrice *(tronc commun)* ; Œdème *(tronc commun)*.
- **Examen essentiel** : Amplitudes passives : Antépulsion / élévation antérieure, Abduction, Rotation latérale coude au corps, Rotation médiale à 90° d'abduction ; Amplitudes actives : Antépulsion / élévation antérieure, Abduction, Rotation latérale coude au corps ; Mouvements non recherchés (NR) ou non autorisés ; Testing musculaire : Deltoïde antérieur, Deltoïde moyen.
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Protéger la réparation en respectant les consignes chirurgicales ; Contrôler la douleur et l'inflammation post-opératoires ; Récupérer les amplitudes passives autorisées, puis actives ; Restaurer progressivement la force selon les délais de cicatrisation ; Retrouver l'autonomie dans les activités quotidiennes, puis professionnelles.
- **Techniques suggérées** : Thérapie manuelle / mobilisations ; Physiothérapie (électrothérapie, cryothérapie, thermothérapie) ; Éducation thérapeutique / conseils ; Programme d'auto-rééducation ; Renforcement musculaire.
- *Éléments essentiels affichés (bilan initial, côté unique) : 43.*

##### Fracture de l'extrémité proximale de l'humérus

- **Questions** : Traitement de la lésion ; Durée d'immobilisation ; Consolidation ; Travail autorisé par le chirurgien / le médecin.
- **Remontés en essentiel** : Latéralité *(tronc commun)* ; Cicatrice *(tronc commun)* ; Œdème *(tronc commun)*.
- **Examen essentiel** : Amplitudes passives : Antépulsion / élévation antérieure, Abduction, Rotation latérale coude au corps ; Amplitudes actives : Antépulsion / élévation antérieure, Abduction, Rotation latérale coude au corps ; Mouvements non recherchés (NR) ou non autorisés ; Testing musculaire : Deltoïde antérieur, Deltoïde moyen.
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Respecter les délais de consolidation et les consignes médicales ; Lutter contre la douleur, l'œdème et l'enraidissement ; Récupérer les amplitudes passives puis actives ; Renforcer progressivement le deltoïde et la coiffe ; Retrouver l'autonomie (habillage, toilette) et prévenir une nouvelle chute.
- **Techniques suggérées** : Thérapie manuelle / mobilisations ; Physiothérapie (électrothérapie, cryothérapie, thermothérapie) ; Renforcement musculaire ; Programme d'auto-rééducation ; Éducation thérapeutique / conseils.
- *Éléments essentiels affichés (bilan initial, côté unique) : 42.*

#### Coude

*Module : `coude_poignet_main` — côté demandé : oui — score par défaut : QuickDASH — Incapacités du membre supérieur.*

**Dépistage (« Je ne sais pas encore »)** : Coude et avant-bras ; Force de préhension (dynamomètre) (G et D) ; Coude : Cozen, Épicondylalgie médiale, Tinel au coude.

##### Épicondylalgie latérale (tennis elbow)

- **Questions** : Gestes répétés / préhension en force (travail, outils, raquette) ; Infiltration(s) déjà réalisée(s) ; Cervicalgie ou douleur irradiée du cou associée.
- **Remontés en essentiel** : Latéralité *(tronc commun)*.
- **Examen essentiel** : Coude et avant-bras : Déficit d'extension du coude ; Poignet : Flexion du poignet ; Force de préhension (dynamomètre) (G et D) ; Testing musculaire : Extenseurs du poignet ; Coude : Cozen, Mill, Maudsley.
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Diminuer la douleur épicondylienne à la préhension ; Adapter la charge (gestes, outils, ergonomie) et informer sur l'évolution ; Restaurer une force de préhension indolore ; Renforcer progressivement les extenseurs du poignet ; Reprendre les activités professionnelles et sportives.
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Renforcement musculaire ; Thérapie manuelle / mobilisations ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial, côté unique) : 38.*

##### Épicondylalgie médiale (épitrochléalgie)

- **Questions** : Gestes répétés / préhension en force (travail, outils, raquette) ; Infiltration(s) déjà réalisée(s) ; Fourmillements des 4e et 5e doigts (nerf ulnaire).
- **Remontés en essentiel** : Latéralité *(tronc commun)*.
- **Examen essentiel** : Coude et avant-bras : Déficit d'extension du coude ; Poignet : Extension du poignet ; Force de préhension (dynamomètre) (G et D) ; Testing musculaire : Fléchisseurs du poignet ; Coude : Épicondylalgie médiale, Tinel au coude, Test de flexion du coude, Stress en valgus / varus.
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Diminuer la douleur épitrochléenne ; Adapter la charge (gestes répétés, lancer, outils) ; Restaurer la force des fléchisseurs-pronateurs et de la préhension ; Surveiller les signes d'atteinte du nerf ulnaire ; Reprendre les activités professionnelles et sportives.
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Renforcement musculaire ; Thérapie manuelle / mobilisations ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial, côté unique) : 39.*

##### Raideur du coude post-traumatique / fracture

- **Questions** : Traitement de la lésion ; Durée d'immobilisation ; Consolidation ; Travail autorisé par le chirurgien / le médecin.
- **Remontés en essentiel** : Latéralité *(tronc commun)* ; Cicatrice *(tronc commun)* ; Œdème *(tronc commun)*.
- **Examen essentiel** : Coude et avant-bras : Flexion du coude, Déficit d'extension du coude, Pronation, Supination ; Testing musculaire : Biceps brachial, Triceps brachial ; Coude : Tinel au coude.
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Récupérer la flexion-extension et la prono-supination ; Contrôler la douleur et l'œdème ; Atteindre l'arc fonctionnel (flexion-extension 30–130°, pronation et supination 50°) ; Renforcer les fléchisseurs et extenseurs du coude ; Retrouver l'usage du membre supérieur dans les activités quotidiennes.
- **Techniques suggérées** : Thérapie manuelle / mobilisations ; Programme d'auto-rééducation ; Physiothérapie (électrothérapie, cryothérapie, thermothérapie) ; Renforcement musculaire ; Éducation thérapeutique / conseils.
- *Éléments essentiels affichés (bilan initial, côté unique) : 40.*

#### Poignet et main

*Module : `coude_poignet_main` — côté demandé : oui — score par défaut : QuickDASH — Incapacités du membre supérieur.*

**Dépistage (« Je ne sais pas encore »)** : Poignet : Flexion du poignet, Extension du poignet ; Coude et avant-bras : Pronation, Supination ; Force de préhension (dynamomètre) (G et D) ; Poignet et main : Phalen, Tinel au canal carpien, Finkelstein, Grind test ; Sensibilité (territoires médian, ulnaire, radial ; discrimination 2 points).

##### Syndrome du canal carpien

- **Questions** : Fourmillements nocturnes réveillant le patient (soulagés en secouant la main) ; Territoire des fourmillements ; Maladresse, lâchage d'objets ; Orthèse portée (repos nocturne ou fonction).
- **Remontés en essentiel** : Latéralité *(tronc commun)*.
- **Examen essentiel** : Force de pince (pinch) (G et D) ; Testing musculaire : Court abducteur / opposant du pouce ; Poignet et main : Phalen, Tinel au canal carpien, Durkan ; Sensibilité (territoires médian, ulnaire, radial ; discrimination 2 points).
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Diminuer les paresthésies nocturnes (orthèse de repos, positions) ; Adapter les gestes et postures du poignet ; Préserver la force de pince et l'opposition du pouce ; Favoriser le glissement des tendons et du nerf médian ; Surveiller l'évolution sensitive et motrice (réorientation si déficit).
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Programme d'auto-rééducation ; Thérapie manuelle / mobilisations.
- *Éléments essentiels affichés (bilan initial, côté unique) : 38.*

##### Ténosynovite de De Quervain

- **Questions** : Gestes répétés / préhension en force (travail, outils, raquette) ; Grossesse récente / portage d'un nourrisson ; Orthèse portée (repos nocturne ou fonction) ; Infiltration(s) déjà réalisée(s).
- **Remontés en essentiel** : Latéralité *(tronc commun)*.
- **Examen essentiel** : Poignet : Inclinaison radiale, Inclinaison ulnaire ; Opposition du pouce (Kapandji) (côté atteint) ; Force de pince (pinch) (G et D) ; Poignet et main : Finkelstein, Grind test.
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Diminuer la douleur de la styloïde radiale ; Mettre le pouce au repos relatif (orthèse, adaptation du portage et des gestes) ; Retrouver une préhension et une pince indolores ; Renforcer progressivement les muscles du pouce et du poignet ; Reprendre les activités quotidiennes et le portage.
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Programme d'auto-rééducation ; Physiothérapie (électrothérapie, cryothérapie, thermothérapie) ; Renforcement musculaire ; Massage / techniques myotensives.
- *Éléments essentiels affichés (bilan initial, côté unique) : 38.*

##### Fracture du radius distal / suites d'immobilisation

- **Questions** : Traitement de la lésion ; Durée d'immobilisation ; Consolidation ; Signes évocateurs d'un syndrome douloureux régional complexe (SDRC).
- **Remontés en essentiel** : Latéralité *(tronc commun)* ; Cicatrice *(tronc commun)* ; Œdème *(tronc commun)*.
- **Examen essentiel** : Poignet : Flexion du poignet, Extension du poignet, Inclinaison ulnaire ; Coude et avant-bras : Pronation, Supination ; Distance pulpe-pli palmaire (doigt le plus raide) (côté atteint) ; Force de préhension (dynamomètre) (G et D).
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Contrôler la douleur et l'œdème ; Récupérer les amplitudes du poignet et la prono-supination ; Préserver ou récupérer la mobilité des doigts ; Restaurer la force de préhension ; Dépister et prévenir un syndrome douloureux régional complexe ; Retrouver l'autonomie dans les activités quotidiennes.
- **Techniques suggérées** : Thérapie manuelle / mobilisations ; Drainage lymphatique / contention ; Programme d'auto-rééducation ; Renforcement musculaire ; Physiothérapie (électrothérapie, cryothérapie, thermothérapie) ; Éducation thérapeutique / conseils.
- *Éléments essentiels affichés (bilan initial, côté unique) : 41.*

##### Rhizarthrose

- **Questions** : Orthèse portée (repos nocturne ou fonction) ; Infiltration(s) déjà réalisée(s) ; Atteinte bilatérale ou arthrose d'autres doigts.
- **Remontés en essentiel** : Latéralité *(tronc commun)*.
- **Examen essentiel** : Opposition du pouce (Kapandji) (côté atteint) ; Force de pince (pinch) (G et D) ; Testing musculaire : Court abducteur / opposant du pouce ; Poignet et main : Grind test, Finkelstein.
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Diminuer la douleur à la pince ; Protéger l'articulation trapézo-métacarpienne (orthèse, économie articulaire, aides techniques) ; Préserver l'ouverture de la première commissure ; Renforcer les muscles stabilisateurs du pouce ; Maintenir l'autonomie dans les gestes fins.
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Programme d'auto-rééducation ; Renforcement musculaire ; Physiothérapie (électrothérapie, cryothérapie, thermothérapie).
- *Éléments essentiels affichés (bilan initial, côté unique) : 36.*

##### Doigt : entorse, lésion tendineuse

- **Questions** : Doigt(s) atteint(s) ; Type de lésion du doigt ; Protocole de rééducation prescrit ; Durée d'immobilisation.
- **Remontés en essentiel** : Latéralité *(tronc commun)* ; Cicatrice *(tronc commun)* ; Œdème *(tronc commun)*.
- **Examen essentiel** : Amplitudes des doigts (MCP, IPP, IPD) ; Distance pulpe-pli palmaire (doigt le plus raide) (côté atteint) ; Testing musculaire : Fléchisseur superficiel des doigts, Fléchisseur profond des doigts, Extenseur commun des doigts.
- **Score** : QuickDASH — Incapacités du membre supérieur.
- **Objectifs suggérés** : Protéger la réparation ou l'entorse selon le protocole prescrit ; Contrôler l'œdème du doigt ; Récupérer les amplitudes des articulations digitales (MCP, IPP, IPD) ; Limiter les adhérences tendineuses ; Retrouver une préhension fonctionnelle.
- **Techniques suggérées** : Thérapie manuelle / mobilisations ; Drainage lymphatique / contention ; Programme d'auto-rééducation ; Éducation thérapeutique / conseils ; Renforcement musculaire.
- *Éléments essentiels affichés (bilan initial, côté unique) : 38.*

### Membre inférieur

#### Hanche

*Module : `hanche` — côté demandé : oui — score par défaut : Indice algofonctionnel de Lequesne — Hanche.*

**Dépistage (« Je ne sais pas encore »)** : Amplitudes passives : Flexion, Extension, Abduction, Rotation interne, Rotation externe ; Thomas (flessum de hanche / rétraction) ; Testing musculaire : Moyen fessier, Grand fessier ; Tests : FADIR, FABER, Trendelenburg, Douleur à la palpation du grand trochanter.

##### Coxarthrose

- **Questions** : Localisation principale de la douleur ; Projet chirurgical ; Infiltration(s) déjà réalisée(s).
- **Remontés en essentiel** : Périmètre de marche *(tronc commun)* ; Aides techniques utilisées *(tronc commun)*.
- **Examen essentiel** : Amplitudes passives : Flexion, Extension, Abduction, Rotation interne ; Thomas (flessum de hanche / rétraction) ; Testing musculaire : Moyen fessier, Grand fessier, Quadriceps ; Tests : Trendelenburg, FABER.
- **Score** : Indice algofonctionnel de Lequesne — Hanche.
- **Objectifs suggérés** : Diminuer la douleur et la gêne fonctionnelle ; Entretenir les amplitudes (extension, rotation médiale, abduction) ; Renforcer les abducteurs et extenseurs de hanche ; Améliorer le périmètre et la qualité de la marche ; Encourager une activité physique régulière et adaptée (éducation, contrôle du poids).
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Renforcement musculaire ; Étirements / assouplissements ; Rééducation de la marche ; Programme d'auto-rééducation ; Balnéothérapie.
- *Éléments essentiels affichés (bilan initial, côté unique) : 41.*

##### Prothèse totale de hanche

- **Questions** : Voie d'abord ; Appui autorisé ; Précautions de mouvement prescrites ; Suites opératoires.
- **Remontés en essentiel** : Aides techniques utilisées *(tronc commun)* ; Cicatrice *(tronc commun)* ; Œdème *(tronc commun)*.
- **Examen essentiel** : Amplitudes passives : Flexion, Extension, Abduction ; Testing musculaire : Moyen fessier, Quadriceps, Ilio-psoas ; Tests : Trendelenburg ; Longueur du membre inférieur (EIAS-malléole médiale) (G et D).
- **Score** : Indice algofonctionnel de Lequesne — Hanche.
- **Objectifs suggérés** : Respecter les précautions post-opératoires et prévenir la luxation ; Contrôler la douleur et l'œdème ; Récupérer les amplitudes utiles (flexion, abduction, extension) ; Renforcer le moyen fessier et le quadriceps ; Sevrer progressivement les aides à la marche ; Retrouver l'autonomie (escaliers, transferts, voiture).
- **Techniques suggérées** : Renforcement musculaire ; Rééducation de la marche ; Éducation thérapeutique / conseils ; Thérapie manuelle / mobilisations ; Travail de l'équilibre / prévention des chutes ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial, côté unique) : 42.*

##### Douleur latérale de hanche (tendinopathie glutéale)

- **Questions** : Localisation principale de la douleur ; Douleur couché(e) sur le côté ; Douleur debout « hanché(e) » ou jambes croisées ; Infiltration(s) déjà réalisée(s).
- **Examen essentiel** : Amplitudes passives : Flexion, Adduction ; Testing musculaire : Moyen fessier, Grand fessier ; Pont fessier unipodal (endurance) (G et D) ; Tests : Douleur à la palpation du grand trochanter, Trendelenburg, Ober.
- **Score** : Indice algofonctionnel de Lequesne — Hanche.
- **Objectifs suggérés** : Diminuer la douleur trochantérienne (gestion de la charge, éviter les positions de compression) ; Renforcer progressivement les abducteurs de hanche ; Améliorer le contrôle du bassin en appui unipodal ; Reprendre la marche prolongée et les escaliers sans douleur ; Informer sur les postures à éviter (jambes croisées, hanché, couché sur le côté douloureux).
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Renforcement musculaire ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial, côté unique) : 39.*

##### Conflit fémoro-acétabulaire

- **Questions** : Localisation principale de la douleur ; Accrochages, blocages, ressauts douloureux ; Sport en flexion / rotation de hanche (football, arts martiaux, danse, hockey…).
- **Examen essentiel** : Amplitudes passives : Flexion, Rotation interne, Rotation externe ; Testing musculaire : Moyen fessier, Grand fessier, Ilio-psoas ; Tests : FADIR, FABER, Scour test.
- **Score** : Indice algofonctionnel de Lequesne — Hanche.
- **Objectifs suggérés** : Diminuer la douleur inguinale ; Adapter les activités en flexion-rotation (éducation) ; Améliorer le contrôle moteur lombo-pelvien et la force des muscles de hanche ; Entretenir les amplitudes sans reproduire le conflit ; Reprendre progressivement le sport.
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Renforcement musculaire ; Reprogrammation neuromotrice / proprioception ; Programme d'auto-rééducation ; Thérapie manuelle / mobilisations.
- *Éléments essentiels affichés (bilan initial, côté unique) : 38.*

#### Genou

*Module : `genou` — côté demandé : oui — score par défaut : Score de Lysholm.*

**Dépistage (« Je ne sais pas encore »)** : Amplitudes : Flexion, Flessum ; Testing musculaire : Quadriceps, Ischio-jambiers ; Épanchement et fémoro-patellaire : Choc rotulien, Signe du rabot ; Ligaments : Lachman-Trillat ; Ménisques : McMurray.

##### Gonarthrose

- **Questions** : Gonflements / épanchements à répétition ; Dérobements, sensation d'instabilité ; Projet chirurgical ; Infiltration(s) déjà réalisée(s).
- **Remontés en essentiel** : Périmètre de marche *(tronc commun)* ; Aides techniques utilisées *(tronc commun)*.
- **Examen essentiel** : Amplitudes : Flexion, Flessum ; Périmètre à la pointe de la rotule (épanchement) (G et D) ; Testing musculaire : Quadriceps, Ischio-jambiers, Moyen fessier ; Déficit d'extension active (quadriceps lag) ; Épanchement et fémoro-patellaire : Choc rotulien, Signe du rabot ; Ménisques : Douleur à la palpation de l'interligne.
- **Score** : Indice algofonctionnel de Lequesne — Genou.
- **Objectifs suggérés** : Diminuer la douleur et la gêne fonctionnelle ; Récupérer ou entretenir l'extension complète et la flexion ; Renforcer le quadriceps et les muscles de la hanche ; Améliorer la marche (périmètre, escaliers) ; Encourager une activité physique régulière et le contrôle du poids (éducation).
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Renforcement musculaire ; Rééducation de la marche ; Programme d'auto-rééducation ; Balnéothérapie ; Physiothérapie (électrothérapie, cryothérapie, thermothérapie).
- *Éléments essentiels affichés (bilan initial, côté unique) : 43.*

##### Prothèse totale de genou

- **Questions** : Appui autorisé ; Attelle / orthèse de genou prescrite ; Suites opératoires.
- **Remontés en essentiel** : Aides techniques utilisées *(tronc commun)* ; Cicatrice *(tronc commun)* ; Œdème *(tronc commun)*.
- **Examen essentiel** : Amplitudes : Flexion, Flessum ; Périmètre à la pointe de la rotule (épanchement) (G et D) ; Testing musculaire : Quadriceps, Ischio-jambiers ; Déficit d'extension active (quadriceps lag).
- **Score** : Indice algofonctionnel de Lequesne — Genou.
- **Objectifs suggérés** : Contrôler la douleur et l'œdème ; Obtenir l'extension complète et une flexion fonctionnelle (≥ 90° puis ≥ 110°) ; Restaurer le verrouillage actif du quadriceps ; Sevrer les aides à la marche et retrouver les escaliers ; Retrouver l'autonomie dans les activités quotidiennes.
- **Techniques suggérées** : Thérapie manuelle / mobilisations ; Renforcement musculaire ; Drainage lymphatique / contention ; Physiothérapie (électrothérapie, cryothérapie, thermothérapie) ; Rééducation de la marche ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial, côté unique) : 39.*

##### Entorse du genou / ligamentoplastie du LCA

- **Questions** : Prise en charge du LCA ; Type de greffe ; Gestes associés ; Appui autorisé ; Type de sport pratiqué.
- **Remontés en essentiel** : Cicatrice *(tronc commun)* ; Œdème *(tronc commun)*.
- **Examen essentiel** : Amplitudes : Flexion, Flessum ; Périmètre sus-rotulien + 15 cm (amyotrophie) (G et D) ; Testing musculaire : Quadriceps, Ischio-jambiers ; Déficit d'extension active (quadriceps lag) ; Épanchement et fémoro-patellaire : Choc rotulien ; Ligaments : Lachman-Trillat, Ressaut rotatoire ; Arrêt au Lachman.
- **Score** : Score de Lysholm.
- **Objectifs suggérés** : Contrôler l'épanchement et la douleur ; Récupérer l'extension complète et la flexion ; Restaurer la force du quadriceps et des ischio-jambiers (symétrie ≥ 90 %) ; Rééduquer le contrôle neuromusculaire et la proprioception ; Reprendre la course puis le sport sur critères objectifs (tests de saut).
- **Techniques suggérées** : Renforcement musculaire ; Reprogrammation neuromotrice / proprioception ; Thérapie manuelle / mobilisations ; Physiothérapie (électrothérapie, cryothérapie, thermothérapie) ; Programme d'auto-rééducation ; Éducation thérapeutique / conseils.
- *Éléments essentiels affichés (bilan initial, côté unique) : 44.*

##### Lésion méniscale

- **Questions** : Blocages ; Gonflements / épanchements à répétition ; Prise en charge méniscale ; Appui autorisé.
- **Examen essentiel** : Amplitudes : Flexion, Flessum ; Testing musculaire : Quadriceps, Ischio-jambiers ; Épanchement et fémoro-patellaire : Test du balayage ; Ménisques : McMurray, Thessaly, Douleur à la palpation de l'interligne.
- **Score** : Score de Lysholm.
- **Objectifs suggérés** : Contrôler la douleur et l'épanchement ; Récupérer des amplitudes complètes (en respectant le protocole en cas de suture) ; Renforcer le quadriceps et les ischio-jambiers ; Améliorer le contrôle neuromusculaire du membre inférieur ; Reprendre progressivement les activités en charge et le sport.
- **Techniques suggérées** : Renforcement musculaire ; Reprogrammation neuromotrice / proprioception ; Physiothérapie (électrothérapie, cryothérapie, thermothérapie) ; Programme d'auto-rééducation ; Éducation thérapeutique / conseils.
- *Éléments essentiels affichés (bilan initial, côté unique) : 38.*

##### Syndrome douloureux fémoro-patellaire

- **Questions** : Luxation de la rotule ; Augmentation récente de la charge (entraînement, travail, marche) ; Dérobements, sensation d'instabilité.
- **Examen essentiel** : Amplitudes : Flexion ; Testing musculaire : Quadriceps, Vaste médial, Moyen fessier ; Épanchement et fémoro-patellaire : Signe du rabot, Smillie, Signe de Zohlen / Clarke.
- **Score** : Score de Lysholm.
- **Objectifs suggérés** : Diminuer la douleur antérieure du genou (gestion de la charge) ; Renforcer le quadriceps et les muscles de la hanche ; Améliorer le contrôle dynamique du genou (valgus dynamique) ; Reprendre escaliers, accroupissement et course sans douleur ; Rendre le patient autonome dans son programme d'exercices.
- **Techniques suggérées** : Renforcement musculaire ; Éducation thérapeutique / conseils ; Reprogrammation neuromotrice / proprioception ; Étirements / assouplissements ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial, côté unique) : 36.*

##### Tendinopathie patellaire

- **Questions** : Augmentation récente de la charge (entraînement, travail, marche) ; Sport avec sauts / impulsions répétés ; Comportement de la douleur à l'effort ; Infiltration(s) déjà réalisée(s).
- **Remontés en essentiel** : Palpation (points douloureux, contractures, chaleur) *(tronc commun)*.
- **Examen essentiel** : Amplitudes : Flexion ; Distance talon-fesse (côté atteint) ; Testing musculaire : Quadriceps, Triceps sural ; Tests de saut / reprise sportive (hop tests, LSI).
- **Score** : Score de Lysholm.
- **Objectifs suggérés** : Diminuer la douleur tendineuse en adaptant la charge ; Renforcer progressivement le tendon (isométrique, lent et lourd, puis pliométrie) ; Améliorer la souplesse du quadriceps et du triceps sural ; Reprendre les sauts et le sport avec une douleur tolérable (≤ 3/10) ; Prévenir les récidives (planification de l'entraînement).
- **Techniques suggérées** : Renforcement musculaire ; Éducation thérapeutique / conseils ; Étirements / assouplissements ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial, côté unique) : 36.*

#### Cheville et pied

*Module : `cheville_pied` — côté demandé : oui — score par défaut : Cumberland Ankle Instability Tool (CAIT).*

**Dépistage (« Je ne sais pas encore »)** : Règles d'Ottawa (traumatisme récent) ; Amplitudes passives : Flexion dorsale, Flexion plantaire, Inversion ; Testing musculaire : Triceps sural, Court et long fibulaires ; Tests : Tiroir antérieur, Thompson, Windlass test.

##### Entorse latérale de cheville

- **Questions** : Craquement / sensation de déchirure lors du traumatisme ; Appui possible immédiatement après le traumatisme ; Nombre d'entorses antérieures (même cheville) ; Contention / orthèse.
- **Remontés en essentiel** : Œdème *(tronc commun)*.
- **Examen essentiel** : Règles d'Ottawa (traumatisme récent) ; Amplitudes passives : Flexion dorsale, Flexion plantaire, Inversion ; Testing musculaire : Court et long fibulaires, Triceps sural ; Appui unipodal yeux fermés (G et D) ; Tests : Tiroir antérieur, Talar tilt, Squeeze test.
- **Score** : Cumberland Ankle Instability Tool (CAIT).
- **Objectifs suggérés** : Contrôler la douleur et l'œdème ; Récupérer la flexion dorsale et une marche sans boiterie ; Renforcer les fibulaires et le triceps sural ; Restaurer la proprioception et l'équilibre unipodal ; Reprendre le sport et prévenir la récidive (programme proprioceptif).
- **Techniques suggérées** : Reprogrammation neuromotrice / proprioception ; Renforcement musculaire ; Physiothérapie (électrothérapie, cryothérapie, thermothérapie) ; Drainage lymphatique / contention ; Éducation thérapeutique / conseils ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial, côté unique) : 42.*

##### Instabilité chronique de cheville

- **Questions** : Nombre d'entorses antérieures (même cheville) ; Dérobements / sensation d'instabilité ; Contention / orthèse.
- **Examen essentiel** : Amplitudes passives : Flexion dorsale, Inversion ; Lunge test (weight-bearing lunge, distance orteil-mur) (côté atteint) ; Testing musculaire : Court et long fibulaires ; Appui unipodal yeux fermés (G et D) ; Proprioception, Star Excursion / Y-Balance test ; Tests : Tiroir antérieur, Talar tilt.
- **Score** : Cumberland Ankle Instability Tool (CAIT).
- **Objectifs suggérés** : Restaurer le contrôle neuromusculaire et l'équilibre unipodal ; Renforcer les éverseurs (fibulaires) et les muscles de la cheville ; Récupérer une flexion dorsale complète ; Reprendre le sport en sécurité, sur critères fonctionnels ; Prévenir les récidives (programme proprioceptif, contention si besoin).
- **Techniques suggérées** : Reprogrammation neuromotrice / proprioception ; Renforcement musculaire ; Travail de l'équilibre / prévention des chutes ; Programme d'auto-rééducation ; Éducation thérapeutique / conseils.
- *Éléments essentiels affichés (bilan initial, côté unique) : 38.*

##### Tendinopathie d'Achille

- **Questions** : Augmentation récente de la charge (entraînement, travail, marche) ; Douleur / raideur aux premiers pas (matin, après repos) ; Localisation de la douleur achilléenne ; Traitement récent par fluoroquinolones ou corticoïdes.
- **Remontés en essentiel** : Palpation (points douloureux, contractures, chaleur) *(tronc commun)*.
- **Examen essentiel** : Amplitudes passives : Flexion dorsale, Flexion dorsale ; Testing musculaire : Triceps sural ; Heel rise test (montées sur pointe unipodales) (G et D) ; Tests : Thompson.
- **Score** : aucun questionnaire adapté disponible dans l'application.
- **Objectifs suggérés** : Diminuer la douleur en adaptant la charge (éducation) ; Renforcer progressivement le triceps sural (isométrique, excentrique, lent et lourd) ; Restaurer l'endurance du mollet (montées sur pointe) ; Reprendre la course et les sauts avec une douleur tolérable ; Prévenir les récidives (planification de l'entraînement, chaussage).
- **Techniques suggérées** : Renforcement musculaire ; Éducation thérapeutique / conseils ; Programme d'auto-rééducation ; Étirements / assouplissements.
- *Éléments essentiels affichés (bilan initial, côté unique) : 36.*

##### Fracture de cheville / suites d'immobilisation

- **Questions** : Lésion ; Traitement de la lésion ; Durée d'immobilisation ; Appui autorisé ; Consolidation.
- **Remontés en essentiel** : Aides techniques utilisées *(tronc commun)* ; Cicatrice *(tronc commun)* ; Œdème *(tronc commun)*.
- **Examen essentiel** : Amplitudes passives : Flexion dorsale, Flexion plantaire, Inversion, Éversion ; Lunge test (weight-bearing lunge, distance orteil-mur) (côté atteint) ; Testing musculaire : Triceps sural, Tibial antérieur, Court et long fibulaires.
- **Score** : aucun questionnaire adapté disponible dans l'application.
- **Objectifs suggérés** : Contrôler l'œdème et la douleur ; Récupérer les amplitudes, en priorité la flexion dorsale ; Reprendre l'appui et sevrer les aides techniques ; Renforcer le triceps sural et les muscles de la cheville ; Restaurer l'équilibre et une marche sans boiterie.
- **Techniques suggérées** : Thérapie manuelle / mobilisations ; Drainage lymphatique / contention ; Renforcement musculaire ; Rééducation de la marche ; Reprogrammation neuromotrice / proprioception ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial, côté unique) : 41.*

##### Fasciapathie plantaire

- **Questions** : Douleur / raideur aux premiers pas (matin, après repos) ; Augmentation récente de la charge (entraînement, travail, marche) ; Semelles / talonnettes déjà portées.
- **Remontés en essentiel** : Palpation (points douloureux, contractures, chaleur) *(tronc commun)*.
- **Examen essentiel** : Amplitudes passives : Flexion dorsale, Flexion dorsale, Extension de l'hallux ; Heel rise test (montées sur pointe unipodales) (côté atteint) ; Tests : Windlass test, Tinel au canal tarsien ; Statique du pied (plat, creux, valgus de l'arrière-pied, hallux valgus), chaussage.
- **Score** : aucun questionnaire adapté disponible dans l'application.
- **Objectifs suggérés** : Diminuer la douleur aux premiers pas ; Adapter la charge (station debout, course) et le chaussage ; Assouplir le triceps sural et l'aponévrose plantaire ; Renforcer les muscles intrinsèques du pied et le triceps sural ; Reprendre la marche prolongée et la course sans douleur.
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Étirements / assouplissements ; Renforcement musculaire ; Programme d'auto-rééducation ; Thérapie manuelle / mobilisations.
- *Éléments essentiels affichés (bilan initial, côté unique) : 36.*

### Rachis

#### Rachis cervical

*Module : `rachis_cervical` — côté demandé : non — score par défaut : Neck Disability Index (NDI).*

**Dépistage (« Je ne sais pas encore »)** : Irradiation de la douleur ; Amplitudes sagittales (actives) ; Inclinaisons et rotations (actives) ; Endurance des fléchisseurs profonds (craniocervical flexion / chin tuck tenu) ; Tests : Spurling, Distraction cervicale.

##### Cervicalgie commune

- **Questions** : Irradiation de la douleur ; Postures prolongées (écran, tête penchée, conduite) ; Sommeil perturbé par la douleur.
- **Remontés en essentiel** : Palpation (points douloureux, contractures, chaleur) *(tronc commun)*.
- **Examen essentiel** : Amplitudes sagittales (actives) ; Inclinaisons et rotations (actives) ; Endurance des fléchisseurs profonds (craniocervical flexion / chin tuck tenu) ; Tests : Spurling, Distraction cervicale.
- **Score** : Neck Disability Index (NDI).
- **Objectifs suggérés** : Diminuer la douleur et rassurer (évolution le plus souvent favorable) ; Restaurer la mobilité cervicale ; Améliorer l'endurance des fléchisseurs profonds et des muscles scapulaires ; Adapter le poste de travail et les postures prolongées ; Rendre le patient autonome avec un programme d'exercices.
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Thérapie manuelle / mobilisations ; Renforcement musculaire ; Programme d'auto-rééducation ; Massage / techniques myotensives.
- *Éléments essentiels affichés (bilan initial) : 41.*

##### Névralgie cervico-brachiale (radiculalgie cervicale)

- **Questions** : Irradiation de la douleur ; Territoire des paresthésies / de la douleur radiculaire ; Douleur majorée par la toux, l'éternuement ; Maladresse des deux mains ou troubles de la marche (myélopathie à éliminer).
- **Examen essentiel** : Amplitudes sagittales (actives) : Extension ; Inclinaisons et rotations (actives) ; Testing musculaire : Deltoïde, Biceps brachial, Extenseurs du poignet, Triceps brachial, Fléchisseurs des doigts ; Tests : Spurling, Distraction cervicale, ULTT1, Signe de Bakody, Signe de Hoffmann ; Examen neurologique (dermatomes, réflexes).
- **Score** : Neck Disability Index (NDI).
- **Objectifs suggérés** : Soulager la douleur radiculaire (positions antalgiques, éducation) ; Surveiller l'évolution neurologique (force, sensibilité, réflexes) et réorienter en cas d'aggravation ; Restaurer la mobilité cervicale sans majorer l'irradiation ; Mobiliser le système nerveux (neurodynamique) selon la tolérance ; Reprendre progressivement les activités et le travail.
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Thérapie manuelle / mobilisations ; Programme d'auto-rééducation ; Renforcement musculaire.
- *Éléments essentiels affichés (bilan initial) : 56.*

##### Entorse cervicale (« coup du lapin »)

- **Questions** : Circonstances du traumatisme ; Apparition des douleurs après le traumatisme ; Collier cervical porté ; Irradiation de la douleur.
- **Examen essentiel** : Coup du lapin : grade QTF ; Amplitudes sagittales (actives) ; Inclinaisons et rotations (actives) ; Endurance des fléchisseurs profonds (craniocervical flexion / chin tuck tenu) ; Tests de sécurité : Sharp-Purser, Ligaments alaires ; Tests : Spurling.
- **Score** : Neck Disability Index (NDI).
- **Objectifs suggérés** : Rassurer et encourager la reprise précoce des activités (éviter le collier prolongé) ; Diminuer la douleur ; Restaurer la mobilité cervicale ; Améliorer le contrôle moteur et l'endurance des muscles profonds du cou ; Prévenir la chronicisation (repérage des drapeaux jaunes).
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Thérapie manuelle / mobilisations ; Renforcement musculaire ; Reprogrammation neuromotrice / proprioception ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial) : 42.*

##### Cervicalgie avec céphalées (céphalées cervicogéniques)

- **Questions** : Fréquence des céphalées ; Localisation des céphalées ; Céphalées déclenchées par les mouvements / postures du cou ; Signes associés aux céphalées.
- **Examen essentiel** : Amplitudes sagittales (actives) ; Inclinaisons et rotations (actives) : Rotation ; Test de flexion-rotation (C1-C2) ; Endurance des fléchisseurs profonds (craniocervical flexion / chin tuck tenu) ; Contractures / points gâchettes.
- **Score** : Neck Disability Index (NDI).
- **Objectifs suggérés** : Diminuer la fréquence et l'intensité des céphalées ; Restaurer la mobilité cervicale haute (C1-C2) ; Améliorer l'endurance des fléchisseurs profonds du cou ; Adapter les postures et l'hygiène de vie (sommeil, écrans) ; Réorienter vers le médecin si les céphalées ne semblent pas d'origine cervicale.
- **Techniques suggérées** : Thérapie manuelle / mobilisations ; Renforcement musculaire ; Éducation thérapeutique / conseils ; Programme d'auto-rééducation ; Massage / techniques myotensives.
- *Éléments essentiels affichés (bilan initial) : 38.*

#### Rachis dorsal

*Module : `rachis_dorsal` — côté demandé : non — score par défaut : aucun.*

**Dépistage (« Je ne sais pas encore »)** : Amplitudes sagittales (actives) ; Rotations et inclinaisons (actives) ; Indice d'Ott (allongement C7 → C7 + 30 cm en flexion) ; Palpation axiale (positif = douleur) ; Palpation latérale (positif = douleur) ; Tests : Compression thoracique.

##### Dorsalgie commune

- **Questions** : Postures prolongées (écran, conduite, travail penché) ; Douleur à l'inspiration profonde, à la toux ; Irradiation en ceinture / intercostale ; Terrain rachidien connu.
- **Examen essentiel** : Amplitudes sagittales (actives) ; Rotations et inclinaisons (actives) ; Indice d'Ott (allongement C7 → C7 + 30 cm en flexion) ; Palpation axiale (positif = douleur) ; Palpation latérale (positif = douleur) ; Tests : Compression thoracique, Test d'Adams.
- **Score** : aucun questionnaire adapté disponible dans l'application.
- **Objectifs suggérés** : Diminuer la douleur ; Restaurer la mobilité du rachis thoracique et du gril costal ; Améliorer la posture et l'endurance des extenseurs du tronc et des muscles scapulaires ; Adapter le poste de travail et les postures prolongées ; Rendre le patient autonome avec un programme d'exercices.
- **Techniques suggérées** : Thérapie manuelle / mobilisations ; Éducation thérapeutique / conseils ; Renforcement musculaire ; Étirements / assouplissements ; Programme d'auto-rééducation ; Massage / techniques myotensives.
- *Éléments essentiels affichés (bilan initial) : 46.*

#### Rachis lombaire

*Module : `rachis_lombaire` — côté demandé : non — score par défaut : Oswestry Disability Index (ODI).*

**Dépistage (« Je ne sais pas encore »)** : Irradiation de la douleur ; Distance doigts-sol ; Extension ; Tests neurodynamiques : Lasègue, Slump test ; Testing myotomal : Quadriceps, Tibial antérieur, Long extenseur de l'hallux, Triceps sural.

##### Lombalgie commune aiguë

- **Questions** : Épisodes antérieurs ; Irradiation de la douleur ; Douleur aggravée par.
- **Examen essentiel** : Distance doigts-sol ; Extension ; Mouvements répétés / préférence directionnelle (centralisation, périphérisation) ; Tests neurodynamiques : Lasègue.
- **Score** : Oswestry Disability Index (ODI).
- **Objectifs suggérés** : Rassurer et expliquer le caractère bénin (rester actif) ; Diminuer la douleur et la peur du mouvement ; Restaurer la mobilité lombaire ; Reprendre rapidement les activités quotidiennes et le travail ; Prévenir la récidive et la chronicisation (activité physique régulière).
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Programme d'auto-rééducation ; Thérapie manuelle / mobilisations ; Renforcement musculaire.
- *Éléments essentiels affichés (bilan initial) : 34.*

##### Lombalgie chronique

- **Questions** : Irradiation de la douleur ; Douleur aggravée par ; Prises en charge antérieures ; Activité physique régulière maintenue malgré la douleur.
- **Examen essentiel** : Distance doigts-sol ; Indice de Schober (allongement) ; Test de Biering-Sørensen (endurance des extenseurs) ; Test de Shirado-Ito (endurance des abdominaux) ; Autres tests : Mouvements aberrants en flexion, Prone instability test ; Tests neurodynamiques : Lasègue.
- **Score** : Oswestry Disability Index (ODI).
- **Objectifs suggérés** : Réduire l'incapacité fonctionnelle et la peur du mouvement ; Restaurer la condition physique (endurance, force du tronc et des membres inférieurs) ; Reprendre progressivement les activités évitées (exposition graduée) ; Favoriser le maintien ou le retour au travail ; Rendre le patient acteur et autonome (activité physique régulière, auto-rééducation).
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Renforcement musculaire ; Réentraînement à l'effort ; Programme d'auto-rééducation ; Étirements / assouplissements.
- *Éléments essentiels affichés (bilan initial) : 38.*

##### Radiculalgie (sciatique, cruralgie)

- **Questions** : Irradiation de la douleur ; Trajet de la douleur radiculaire ; Douleur dominante ; Faiblesse ressentie (pied qui accroche, genou qui lâche).
- **Examen essentiel** : Tests neurodynamiques : Lasègue, Lasègue croisé, Slump test, Léri ; Testing myotomal : Quadriceps, Tibial antérieur, Long extenseur de l'hallux, Triceps sural ; Réflexes ostéotendineux (rotulien L4, achilléen S1) et sensibilité ; Mouvements répétés / préférence directionnelle (centralisation, périphérisation).
- **Score** : Oswestry Disability Index (ODI).
- **Objectifs suggérés** : Soulager la douleur radiculaire (positions antalgiques, préférence directionnelle) ; Surveiller l'évolution neurologique ; réorienter en urgence si déficit moteur ou troubles sphinctériens ; Maintenir les activités compatibles et la marche ; Mobiliser le système nerveux selon la tolérance ; Reprendre progressivement le travail et les activités.
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Thérapie manuelle / mobilisations ; Programme d'auto-rééducation ; Renforcement musculaire.
- *Éléments essentiels affichés (bilan initial) : 48.*

##### Rachis lombaire opéré (hernie discale, arthrodèse)

- **Questions** : Intervention ; Niveau(x) opéré(s) ; Consignes post-opératoires ; Douleur radiculaire depuis l'intervention.
- **Remontés en essentiel** : Cicatrice *(tronc commun)*.
- **Examen essentiel** : Testing myotomal : Quadriceps, Tibial antérieur, Long extenseur de l'hallux, Triceps sural ; Tests neurodynamiques : Lasègue, Slump test ; Réflexes ostéotendineux (rotulien L4, achilléen S1) et sensibilité.
- **Score** : Oswestry Disability Index (ODI).
- **Objectifs suggérés** : Respecter les consignes chirurgicales et rassurer ; Contrôler la douleur et surveiller l'évolution neurologique ; Reprendre progressivement la marche et les positions (assis, debout) ; Renforcer les muscles du tronc et des membres inférieurs ; Préparer la reprise du travail et des activités physiques.
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Renforcement musculaire ; Rééducation de la marche ; Programme d'auto-rééducation ; Réentraînement à l'effort.
- *Éléments essentiels affichés (bilan initial) : 44.*

##### Canal lombaire étroit

- **Questions** : Douleurs / fourmillements des jambes à la marche, obligeant à s'arrêter (claudication) ; Soulagement penché en avant / assis (caddie, vélo) ; Irradiation de la douleur.
- **Remontés en essentiel** : Périmètre de marche *(tronc commun)* ; Aides techniques utilisées *(tronc commun)* ; Troubles de l'équilibre / des déplacements *(tronc commun)*.
- **Examen essentiel** : Extension ; Testing myotomal : Quadriceps, Tibial antérieur, Long extenseur de l'hallux, Triceps sural ; Réflexes ostéotendineux (rotulien L4, achilléen S1) et sensibilité ; Tests neurodynamiques : Slump test.
- **Score** : Oswestry Disability Index (ODI).
- **Objectifs suggérés** : Augmenter le périmètre de marche (marche fractionnée, vélo) ; Diminuer la douleur des membres inférieurs (positions en flexion, éducation) ; Renforcer les muscles du tronc et des membres inférieurs ; Améliorer l'équilibre et prévenir les chutes ; Maintenir une activité physique régulière et l'autonomie.
- **Techniques suggérées** : Réentraînement à l'effort ; Renforcement musculaire ; Éducation thérapeutique / conseils ; Travail de l'équilibre / prévention des chutes ; Rééducation de la marche ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial) : 44.*

### Autres bilans

#### Gériatrie (équilibre, chutes)

*Module : `geriatrie` — côté demandé : non — score par défaut : Test de Tinetti (POMA) — Équilibre et marche.*

**Dépistage (« Je ne sais pas encore »)** : Nombre de chutes (12 derniers mois) ; Peur de tomber ; Timed Up and Go (TUG) ; Test assis-debout 5 fois (5 × STS) ; Appui unipodal (G et D) ; Protocole de vitesse de marche ; Vitesse de marche (confortable).

##### Prévention des chutes / patient chuteur

- **Questions** : Nombre de chutes (12 derniers mois) ; Chute avec traumatisme (fracture, plaie, hospitalisation) ; Peur de tomber ; Facteurs de risque de chute.
- **Remontés en essentiel** : Aides techniques utilisées *(tronc commun)* ; Autonomie pour les activités de la vie quotidienne (AVQ) *(tronc commun)*.
- **Examen essentiel** : Timed Up and Go (TUG) ; Appui unipodal (G et D) ; Test assis-debout 5 fois (5 × STS) ; Protocole de vitesse de marche ; Vitesse de marche (confortable) ; Arrêt de la marche lors d'une double tâche (Stops walking when talking) ; Se relève seul(e) du sol.
- **Score** : Test de Tinetti (POMA) — Équilibre et marche.
- **Objectifs suggérés** : Diminuer le risque de chute (équilibre, force des membres inférieurs) ; Améliorer la vitesse et la sécurité de la marche ; Apprendre à se relever du sol ; Adapter l'environnement et les aides techniques ; Maintenir une activité physique régulière (programme à domicile).
- **Techniques suggérées** : Travail de l'équilibre / prévention des chutes ; Renforcement musculaire ; Rééducation de la marche ; Éducation thérapeutique / conseils ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial) : 40.*

##### Syndrome post-chute / peur de tomber

- **Questions** : Nombre de chutes (12 derniers mois) ; Station au sol prolongée (> 1 h) lors d'une chute ; Chute avec traumatisme (fracture, plaie, hospitalisation) ; Peur de tomber.
- **Remontés en essentiel** : Aides techniques utilisées *(tronc commun)*.
- **Examen essentiel** : Se relève seul(e) du sol ; Timed Up and Go (TUG) ; Test assis-debout 5 fois (5 × STS) ; Romberg yeux ouverts.
- **Score** : Short FES-I — Inquiétude de tomber.
- **Objectifs suggérés** : Restaurer la confiance et diminuer la peur de tomber ; Réapprendre à se relever du sol et à gérer une chute ; Reprendre la marche en sécurité, à l'intérieur puis à l'extérieur ; Renforcer les membres inférieurs et améliorer l'équilibre ; Prévenir la perte d'autonomie (aides techniques, téléassistance, entourage).
- **Techniques suggérées** : Travail de l'équilibre / prévention des chutes ; Rééducation de la marche ; Renforcement musculaire ; Éducation thérapeutique / conseils.
- *Éléments essentiels affichés (bilan initial) : 35.*

##### Déconditionnement / perte d'autonomie

- **Questions** : Nombre de chutes (12 derniers mois) ; Peur de tomber ; Facteurs de risque de chute.
- **Remontés en essentiel** : Autonomie pour les activités de la vie quotidienne (AVQ) *(tronc commun)* ; Aides techniques utilisées *(tronc commun)* ; Périmètre de marche *(tronc commun)*.
- **Examen essentiel** : Test assis-debout 5 fois (5 × STS) ; Assis-debout sans les bras impossible ; Protocole de vitesse de marche ; Vitesse de marche (confortable) ; Timed Up and Go (TUG) ; Se relève seul(e) du sol.
- **Score** : Test de Tinetti (POMA) — Équilibre et marche.
- **Objectifs suggérés** : Restaurer la force des membres inférieurs et l'endurance ; Améliorer les transferts et la marche ; Retrouver l'autonomie dans les activités quotidiennes ; Prévenir les chutes ; Mettre en place un programme d'activité physique adapté.
- **Techniques suggérées** : Renforcement musculaire ; Réentraînement à l'effort ; Rééducation de la marche ; Travail de l'équilibre / prévention des chutes ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial) : 38.*

#### Neurologie

*Module : `neuro` — côté demandé : oui — score par défaut : Échelle d'équilibre de Berg (BBS).*

**Dépistage (« Je ne sais pas encore »)** : Pathologie neurologique, côté atteint, date de l'événement ; Testing global ; Sensibilité superficielle — membre supérieur atteint ; Sensibilité superficielle — membre inférieur atteint ; Functional Ambulation Classification (FAC) ; Aide à la marche.

##### AVC / hémiplégie

- **Questions** : Pathologie neurologique, côté atteint, date de l'événement ; Troubles de l'équilibre / des déplacements *(tronc commun)* ; Autonomie pour les activités de la vie quotidienne (AVQ) *(tronc commun)*.
- **Examen essentiel** : Fléchisseurs du coude (côté atteint) ; Fléchisseurs du poignet et des doigts (côté atteint) ; Triceps sural (côté atteint) ; Testing global : Abducteurs d'épaule, Fléchisseurs du coude, Extenseurs du poignet, Fléchisseurs des doigts, Fléchisseurs de hanche, Extenseurs du genou, Releveurs du pied ; Sensibilité profonde (position, kinesthésie) — membre supérieur atteint ; Sensibilité profonde (position, kinesthésie) — membre inférieur atteint ; Fonctions supérieures (attention, négligence, aphasie, apraxie) ; Retournements, transferts, station assise ; Functional Ambulation Classification (FAC) ; Aide à la marche ; Vitesse de marche (10 m).
- **Score** : Échelle d'équilibre de Berg (BBS).
- **Objectifs suggérés** : Favoriser la récupération motrice et la commande sélective ; Prévenir les complications (rétractions, spasticité gênante, épaule douloureuse) ; Améliorer les transferts et l'équilibre assis puis debout ; Restaurer une marche sécurisée, avec ou sans aide ; Retrouver l'autonomie dans les activités quotidiennes (implication de l'entourage).
- **Techniques suggérées** : Renforcement musculaire ; Travail de l'équilibre / prévention des chutes ; Rééducation de la marche ; Étirements / assouplissements ; Reprogrammation neuromotrice / proprioception ; Éducation thérapeutique / conseils.
- *Éléments essentiels affichés (bilan initial, côté unique) : 46.*

##### Maladie de Parkinson

- **Questions** : Pathologie neurologique, côté atteint, date de l'événement ; Troubles de l'équilibre / des déplacements *(tronc commun)* ; Aides techniques utilisées *(tronc commun)*.
- **Examen essentiel** : Autres troubles du tonus (rigidité, dystonie, clonus, hypotonie) ; Retournements, transferts, station assise ; Functional Ambulation Classification (FAC) ; Vitesse de marche (10 m) ; Analyse de la marche (fauchage, steppage, recurvatum, appui, longueur du pas).
- **Score** : Échelle d'équilibre de Berg (BBS).
- **Objectifs suggérés** : Améliorer la marche (longueur du pas, demi-tours, indiçage) ; Prévenir les chutes (équilibre, stratégies de sécurité) ; Entretenir les amplitudes et la posture (lutte contre la flexion du tronc) ; Faciliter les transferts et les retournements ; Maintenir une activité physique régulière et soutenue.
- **Techniques suggérées** : Rééducation de la marche ; Travail de l'équilibre / prévention des chutes ; Renforcement musculaire ; Étirements / assouplissements ; Éducation thérapeutique / conseils ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial, côté unique) : 34.*

##### Sclérose en plaques

- **Questions** : Pathologie neurologique, côté atteint, date de l'événement ; Troubles de l'équilibre / des déplacements *(tronc commun)* ; Périmètre de marche *(tronc commun)*.
- **Examen essentiel** : Testing global : Fléchisseurs de hanche, Extenseurs du genou, Fléchisseurs du genou, Releveurs du pied, Fléchisseurs plantaires ; Quadriceps (côté atteint) ; Triceps sural (côté atteint) ; Sensibilité profonde (position, kinesthésie) — membre inférieur atteint ; Signes et coordination (positif = anormal) : Épreuve doigt-nez, Épreuve talon-genou ; Aide à la marche ; Vitesse de marche (10 m).
- **Score** : Échelle d'équilibre de Berg (BBS).
- **Objectifs suggérés** : Maintenir la force et l'endurance en respectant la fatigue ; Améliorer l'équilibre et la marche ; Limiter la spasticité gênante (étirements, postures) ; Préserver l'autonomie dans les activités quotidiennes ; Éduquer à la gestion de la fatigue et de la chaleur.
- **Techniques suggérées** : Renforcement musculaire ; Travail de l'équilibre / prévention des chutes ; Étirements / assouplissements ; Rééducation de la marche ; Réentraînement à l'effort ; Éducation thérapeutique / conseils.
- *Éléments essentiels affichés (bilan initial, côté unique) : 41.*

##### Atteinte nerveuse périphérique (paralysie, neuropathie)

- **Questions** : Pathologie neurologique, côté atteint, date de l'événement ; Troubles de l'équilibre / des déplacements *(tronc commun)*.
- **Examen essentiel** : Testing global ; Sensibilité superficielle — membre supérieur atteint ; Sensibilité superficielle — membre inférieur atteint ; Topographie des troubles sensitifs ; Orthèse (releveur, genouillère…).
- **Score** : aucun questionnaire adapté disponible dans l'application.
- **Objectifs suggérés** : Entretenir les amplitudes et prévenir les rétractions ; Stimuler la récupération motrice (renforcement adapté à la cotation) ; Rééduquer la sensibilité et protéger les zones hypoesthésiques ; Compenser le déficit (orthèse, aides techniques) ; Retrouver l'autonomie dans les activités quotidiennes.
- **Techniques suggérées** : Renforcement musculaire ; Physiothérapie (électrothérapie, cryothérapie, thermothérapie) ; Étirements / assouplissements ; Reprogrammation neuromotrice / proprioception ; Éducation thérapeutique / conseils.
- *Éléments essentiels affichés (bilan initial, côté unique) : 41.*

#### Respiratoire

*Module : `respiratoire` — côté demandé : non — score par défaut : aucun.*

**Dépistage (« Je ne sais pas encore »)** : Pathologie respiratoire, EFR, tabagisme (PA), exacerbations ; Dyspnée — échelle mMRC ; SpO2 au repos ; Fréquence cardiaque au repos ; Fréquence respiratoire ; Auscultation.

##### BPCO / réhabilitation respiratoire

- **Questions** : Pathologie respiratoire, EFR, tabagisme (PA), exacerbations ; Oxygénothérapie ; Dyspnée — échelle mMRC.
- **Examen essentiel** : SpO2 au repos ; Fréquence cardiaque au repos ; Fréquence respiratoire ; Dyspnée au repos (Borg modifiée CR10) ; Distance parcourue ; SpO2 minimale ; FC maximale ; Dyspnée en fin de test (Borg CR10).
- **Score** : aucun questionnaire adapté disponible dans l'application.
- **Objectifs suggérés** : Réduire la dyspnée et améliorer la tolérance à l'effort ; Réentraîner à l'effort (endurance, renforcement des membres) ; Améliorer le désencombrement bronchique si nécessaire ; Éduquer (inhalateurs, signes d'exacerbation, activité physique) ; Améliorer la qualité de vie et l'autonomie.
- **Techniques suggérées** : Réentraînement à l'effort ; Renforcement musculaire ; Kinésithérapie respiratoire / désencombrement ; Éducation thérapeutique / conseils ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial) : 36.*

##### Encombrement bronchique

- **Questions** : Pathologie respiratoire, EFR, tabagisme (PA), exacerbations ; Toux ; Expectorations (aspect, couleur, quantité).
- **Examen essentiel** : Auscultation ; Encombrement bronchique ; SpO2 au repos ; Fréquence respiratoire.
- **Score** : aucun questionnaire adapté disponible dans l'application.
- **Objectifs suggérés** : Désencombrer les voies aériennes ; Rendre la toux efficace ; Surveiller les signes de gravité (SpO2, fréquence respiratoire, fièvre) ; Éduquer le patient et l'entourage aux techniques de désencombrement ; Maintenir l'activité physique.
- **Techniques suggérées** : Kinésithérapie respiratoire / désencombrement ; Éducation thérapeutique / conseils ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial) : 32.*

##### Déconditionnement à l'effort (post-COVID, post-réanimation)

- **Questions** : Pathologie respiratoire, EFR, tabagisme (PA), exacerbations ; Dyspnée — échelle mMRC ; Autonomie pour les activités de la vie quotidienne (AVQ) *(tronc commun)*.
- **Examen essentiel** : SpO2 au repos ; Fréquence cardiaque au repos ; Distance parcourue ; SpO2 minimale ; FC maximale ; Dyspnée en fin de test (Borg CR10) ; Fatigue des membres inférieurs en fin de test (Borg CR10).
- **Score** : aucun questionnaire adapté disponible dans l'application.
- **Objectifs suggérés** : Réentraîner progressivement à l'effort en respectant la tolérance (fatigue, malaise après l'effort) ; Améliorer la dyspnée et la ventilation ; Renforcer les muscles des membres ; Reprendre les activités quotidiennes et professionnelles ; Éduquer à la gestion de l'énergie (fractionnement des activités).
- **Techniques suggérées** : Réentraînement à l'effort ; Renforcement musculaire ; Kinésithérapie respiratoire / désencombrement ; Éducation thérapeutique / conseils.
- *Éléments essentiels affichés (bilan initial) : 35.*

#### Pelvi-périnéal

*Module : `perineologie` — côté demandé : non — score par défaut : ICIQ-UI Short Form — Incontinence urinaire.*

**Dépistage (« Je ne sais pas encore »)** : Drapeaux rouges pelvi-périnéaux (avis médical) ; Motif / contexte ; Symptômes urinaires ; Consentement à l'examen endocavitaire recueilli ; Force — cotation (Oxford modifiée).

##### Incontinence urinaire d'effort

- **Questions** : Drapeaux rouges pelvi-périnéaux (avis médical) ; Symptômes urinaires ; Protections utilisées ; Épisodes de fuites ; Facteurs de risque ; Nombre d'accouchements.
- **Examen essentiel** : Consentement à l'examen endocavitaire recueilli ; Force — cotation (Oxford modifiée) ; Endurance (maintien de la contraction) ; Verrouillage périnéal à la toux (« the knack »).
- **Score** : ICIQ-UI Short Form — Incontinence urinaire.
- **Objectifs suggérés** : Diminuer ou supprimer les fuites à l'effort ; Renforcer les muscles du plancher pelvien (force, endurance) ; Automatiser le verrouillage périnéal à l'effort (toux, port de charges) ; Corriger les facteurs favorisants (constipation, poussées, toux, surpoids) ; Rendre autonome avec un programme d'exercices à domicile.
- **Techniques suggérées** : Rééducation périnéale (biofeedback, électrostimulation) ; Renforcement musculaire ; Éducation thérapeutique / conseils ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial) : 36.*

##### Urgenturie / incontinence mixte

- **Questions** : Drapeaux rouges pelvi-périnéaux (avis médical) ; Symptômes urinaires ; Mictions diurnes ; Mictions nocturnes (nycturie) ; Apports hydriques.
- **Examen essentiel** : Consentement à l'examen endocavitaire recueilli ; Force — cotation (Oxford modifiée) ; Endurance (maintien de la contraction) ; Relâchement.
- **Score** : ICIQ-UI Short Form — Incontinence urinaire.
- **Objectifs suggérés** : Diminuer la fréquence des urgences et des fuites ; Rééduquer le comportement mictionnel (catalogue, apports hydriques) ; Apprendre à inhiber l'urgence par la contraction périnéale ; Renforcer le plancher pelvien ; Rendre autonome avec un programme à domicile.
- **Techniques suggérées** : Rééducation périnéale (biofeedback, électrostimulation) ; Éducation thérapeutique / conseils ; Programme d'auto-rééducation ; Renforcement musculaire.
- *Éléments essentiels affichés (bilan initial) : 35.*

##### Rééducation du post-partum

- **Questions** : Drapeaux rouges pelvi-périnéaux (avis médical) ; Motif / contexte ; Nombre d'accouchements ; Symptômes urinaires ; Symptômes ano-rectaux ; Symptômes génito-sexuels.
- **Examen essentiel** : Consentement à l'examen endocavitaire recueilli ; Cicatrice (épisiotomie, déchirure) : souplesse, adhérences, douleur ; Tonus de base ; Force — cotation (Oxford modifiée) ; Verrouillage périnéal à la toux (« the knack ») ; Inversion de commande (poussée au lieu de contraction).
- **Score** : ICIQ-UI Short Form — Incontinence urinaire.
- **Objectifs suggérés** : Prendre conscience du périnée et du verrouillage à l'effort ; Renforcer le plancher pelvien (force, endurance) ; Traiter les fuites et les troubles ano-rectaux éventuels ; Assouplir la cicatrice périnéale si besoin ; Préparer la reprise progressive du sport (sans impact, puis avec impact).
- **Techniques suggérées** : Rééducation périnéale (biofeedback, électrostimulation) ; Éducation thérapeutique / conseils ; Renforcement musculaire ; Programme d'auto-rééducation ; Massage / techniques myotensives.
- *Éléments essentiels affichés (bilan initial) : 38.*

##### Incontinence après prostatectomie

- **Questions** : Drapeaux rouges pelvi-périnéaux (avis médical) ; Motif / contexte ; Symptômes urinaires ; Protections utilisées ; Épisodes de fuites.
- **Examen essentiel** : Consentement à l'examen endocavitaire recueilli ; Force — cotation (Oxford modifiée) ; Endurance (maintien de la contraction) ; Verrouillage périnéal à la toux (« the knack ») ; Sphincter anal (tonus, contraction volontaire).
- **Score** : ICIQ-UI Short Form — Incontinence urinaire.
- **Objectifs suggérés** : Diminuer les fuites urinaires et le nombre de protections ; Renforcer le sphincter strié et le plancher pelvien ; Automatiser le verrouillage à l'effort (toux, lever, changement de position) ; Adapter les apports hydriques et les habitudes mictionnelles ; Rendre le patient autonome (programme à domicile).
- **Techniques suggérées** : Rééducation périnéale (biofeedback, électrostimulation) ; Éducation thérapeutique / conseils ; Renforcement musculaire ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial) : 36.*

#### ATM / mâchoire

*Module : `atm` — côté demandé : non — score par défaut : aucun.*

**Dépistage (« Je ne sais pas encore »)** : Blocage ; Ouverture buccale active (inter-incisive) ; Trajectoire d'ouverture ; Douleur à la palpation (positif = douleur).

##### Dysfonction myogène de l'ATM (myalgies, bruxisme)

- **Questions** : Habitudes parafonctionnelles ; Stress / anxiété rapportés ; Céphalées.
- **Examen essentiel** : Ouverture buccale active (inter-incisive) ; Douleur à la palpation (positif = douleur) : Masséter, Temporal, Ptérygoïdien latéral, Ptérygoïdien médial.
- **Score** : aucun questionnaire adapté disponible dans l'application.
- **Objectifs suggérés** : Diminuer les douleurs des muscles masticateurs ; Réduire les parafonctions (prise de conscience, position de repos mandibulaire) ; Retrouver une ouverture buccale indolore ; Gérer le stress et les facteurs aggravants (éducation) ; Rendre autonome (auto-massages, exercices).
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Massage / techniques myotensives ; Thérapie manuelle / mobilisations ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial) : 37.*

##### Dysfonction articulaire de l'ATM (bruits, blocages)

- **Questions** : Blocage ; Signes associés ; Habitudes parafonctionnelles.
- **Examen essentiel** : Ouverture buccale active (inter-incisive) ; Trajectoire d'ouverture ; Bruits articulaires (G et D) ; Douleur à la palpation (positif = douleur) : ATM — pôle latéral, ATM — rétro-condylien.
- **Score** : aucun questionnaire adapté disponible dans l'application.
- **Objectifs suggérés** : Diminuer la douleur articulaire ; Améliorer le contrôle de la trajectoire d'ouverture ; Réduire les contraintes articulaires (parafonctions, alimentation) ; Prévenir les blocages ; Rendre autonome (exercices de contrôle mandibulaire).
- **Techniques suggérées** : Éducation thérapeutique / conseils ; Thérapie manuelle / mobilisations ; Reprogrammation neuromotrice / proprioception ; Programme d'auto-rééducation.
- *Éléments essentiels affichés (bilan initial) : 36.*

##### Limitation d'ouverture buccale

- **Questions** : Blocage ; Habitudes parafonctionnelles ; Stress / anxiété rapportés.
- **Examen essentiel** : Ouverture buccale active (inter-incisive) ; Ouverture passive (assistée) ; Propulsion ; Diduction (G et D) ; Trajectoire d'ouverture.
- **Score** : aucun questionnaire adapté disponible dans l'application.
- **Objectifs suggérés** : Augmenter l'ouverture buccale (objectif ≥ 40 mm) ; Diminuer la douleur à l'ouverture et à la mastication ; Restaurer une propulsion et des diductions symétriques ; Retrouver une alimentation normale ; Rendre autonome (auto-mobilisations quotidiennes).
- **Techniques suggérées** : Thérapie manuelle / mobilisations ; Programme d'auto-rééducation ; Éducation thérapeutique / conseils ; Massage / techniques myotensives.
- *Éléments essentiels affichés (bilan initial) : 34.*

## Arbitrages métier

1. **Scores absents** : quand l'application ne dispose d'aucun questionnaire validé adapté, le profil n'en
   impose pas (`score: null`) plutôt que de proposer un score hors sujet : tendinopathie d'Achille, fracture de
   cheville, fasciapathie plantaire, dorsalgie, atteinte nerveuse périphérique, profils respiratoires (mMRC et test
   de marche de 6 minutes en tiennent lieu), ATM. À ajouter dans une version ultérieure (après vérification des
   versions françaises validées et des conditions d'utilisation) : LEFS (membre inférieur, générique), VISA-A,
   FAAM, Oxford Hip / Knee, KOOS-PS / HOOS-PS, Kujala, VISA-P, WOSI, Boston (canal carpien), HIT-6, STarT Back,
   CAT (BPCO).
2. **Scores génériques retenus faute de mieux** : indice de Lequesne pour la douleur latérale de hanche et le
   conflit fémoro-acétabulaire, Lysholm pour le fémoro-patellaire et la tendinopathie patellaire, CAIT pour
   l'entorse aiguë (utile surtout au suivi, pour repérer l'évolution vers l'instabilité), NDI pour les céphalées
   cervicogéniques. QuickDASH retenu pour toute l'épaule (plus rapide que le Constant, qui reste disponible).
3. **Pas de test de provocation** pour l'épaule opérée et la fracture de l'humérus (phase de cicatrisation /
   consolidation), ni pour la capsulite (le signe clé est la perte de rotation latérale passive, mesurée). Pas de
   force de préhension pour le doigt opéré (protocole tendineux). La tendinopathie patellaire n'a pas de test
   dédié dans le schéma : palpation (observation) et testing en tiennent lieu.
4. **Côté** : le rachis n'est pas latéralisé (rotations et inclinaisons se comparent G/D) ; la neurologie l'est
   (côté de l'hémiplégie ; « bilatéral » pour la SEP ou la maladie de Parkinson). Les mesures dont l'intérêt est la
   comparaison au côté sain (force de préhension, périmètres, longueur des membres, pont fessier, appui unipodal,
   montées sur pointe, diductions) restent proposées des deux côtés ; les autres paires G/D ne montrent que le
   côté atteint.
5. **Nombre de séances du plan** : la consigne le demandait en essentiel, le contrat (règle 7) le retire car il est
   pré-rempli depuis la prescription. Le résolveur ne le liste pas, mais la règle « rempli ⇒ essentiel » le fait
   apparaître dès qu'il est pré-rempli : les deux exigences sont satisfaites.
6. **Antécédents** : la puce « cancer » des antécédents double partiellement le drapeau rouge « antécédent de
   cancer » ; conservée car les antécédents servent aussi au terrain (contre-indications, physiothérapie).
7. **Autres bilans** : questions choisies parmi les champs existants (pas de nouvelle section), y compris quelques
   champs du tronc commun (troubles de l'équilibre, autonomie, aides techniques). Pour la neurologie, le contexte
   (pathologie, côté, date) reste un texte libre existant.
8. **Rachis dorsal** : les normes d'amplitude sont des repères indicatifs volontairement prudents (mesure isolée du
   rachis thoracique peu reproductible) ; l'intérêt est la comparaison G/D et l'évolution.

## Sources et recommandations générales

Les profils s'appuient sur des recommandations et référentiels publics, résumés sans reproduction de texte :

- HAS — Prise en charge du patient présentant une lombalgie commune (2019) : drapeaux rouges et jaunes, rester
  actif, exercice thérapeutique au centre de la prise en charge, éducation.
- HAS / ANAES — recommandations et référentiels masso-kinésithérapiques : entorse externe de cheville, lombalgie,
  cervicalgie, ligamentoplastie du LCA, prothèses de hanche et de genou (critères de sortie, reprise sportive).
- HAS — Prévention des chutes accidentelles chez la personne âgée ; évaluation et prise en charge des personnes
  âgées faisant des chutes répétées (2009) : TUG, appui unipodal, relevé du sol, facteurs de risque.
- HAS — Réhabilitation respiratoire et guide du parcours de soins BPCO ; recommandations ATS/ERS sur le test de
  marche de 6 minutes.
- HAS / CNGOF — rééducation périnéale du post-partum et incontinence urinaire de la femme ; recommandations de
  l'AFU sur l'incontinence après prostatectomie.
- HAS — fiches de synthèse du bilan diagnostique kinésithérapique ; NGAP (titre XIV) pour la structure du bilan.
- Règles d'Ottawa (cheville) et règle canadienne du rachis cervical ; classification QTF des entorses cervicales ;
  consensus internationaux sur les tendinopathies (gestion de la charge) et sur la capsulite rétractile (phases
  évolutives).
- Tests cliniques usuels (Neer, Hawkins, Jobe, Lachman, McMurray, Lasègue, Spurling…) tels que décrits dans les
  ouvrages de référence d'examen clinique.

Ces sources ne remplacent pas le raisonnement clinique : les profils proposent un minimum utile, le praticien
complète selon le patient.

## Propositions pour la suite

- Ajouter les questionnaires listés en arbitrage 1 et les rattacher aux profils concernés.
- Étiqueter quelques exercices de la bibliothèque pour le module `rachis_dorsal` (aucun exercice ne le cible
  encore : la suggestion d'exercices n'y propose rien de spécifique).
- Pré-remplir `epaule_scores.cote` et `cheville_questionnaire.cote` (côté évalué) depuis `orientation.cote`.
- Proposer « Comparer avec le côté sain » par défaut au bilan final (mesure de l'écart résiduel).
