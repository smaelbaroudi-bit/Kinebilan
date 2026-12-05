# KinéBilan — Architecture & contrat d'interfaces

Application web progressive (PWA) de bilan kinésithérapique, **mobile d'abord** (iPhone + Android),
**100 % locale** (aucun serveur, données dans IndexedDB), génération d'un **PDF A4 imprimable**.

Toute l'interface et le PDF sont **en français**.

## Pile technique

- HTML + CSS + JavaScript **ES modules natifs, sans étape de build** (servable tel quel par n'importe quel
  serveur statique, ex. GitHub Pages). Pas de framework.
- Librairie PDF : **pdfmake 0.2.x** copiée dans `vendor/pdfmake/` (`pdfmake.min.js` + `vfs_fonts.js`),
  chargée **à la demande** par `loadPdfMake()` (`js/pdf/loader.js`, `<script>` classique injecté, promesse mémorisée)
  → global `window.pdfMake`, à la première génération de PDF. Aucun CDN ; les deux fichiers restent précachés
  (fonctionnement hors ligne).
- Stockage : IndexedDB (sans librairie).
- Service worker pour le hors-ligne + `manifest.webmanifest` pour l'installation.
- Cible : Safari iOS 16+, Chrome Android récents. Zones tactiles ≥ 44 px, police ≥ 16 px dans les champs
  (évite le zoom iOS), `env(safe-area-inset-*)` respecté.

## Arborescence et propriétaires

| Chemin | Propriétaire |
|---|---|
| `index.html`, `manifest.webmanifest`, `sw.js`, `icons/` | Agent A — Shell |
| `css/app.css` (jetons de design, mise en page globale) | Agent A |
| `js/app.js` (point d'entrée, routeur), `js/db.js`, `js/backup.js` | Agent A |
| `js/ui/screens/*.js` (liste patients, fiche patient, réglages cabinet) | Agent A |
| `js/schema/*.js` (tronc commun, modules, échelles) | Agent B — Contenu clinique |
| `js/ui/form-renderer.js`, `js/ui/bilan-editor.js`, `css/form.css` | Agent C — Formulaires |
| `js/ui/bodychart.js`, `js/ui/signature.js`, `css/widgets.css` | Agent D — Widgets |
| `js/pdf/*.js`, `vendor/pdfmake/` | Agent E — PDF |
| `js/utils.js` | Partagé (fourni ci-dessous, ne pas modifier la signature) |

Chaque agent **ne crée/modifie que ses fichiers**. `index.html` charge : `css/app.css`, `css/form.css`,
`css/widgets.css`, `css/programme.css`, puis `<script type="module" src="js/app.js">` (pdfmake n'est plus chargé au
démarrage : il retardait l'affichage de la liste de 17 s en 3G lente).

## Modèle de données (IndexedDB `kinebilan`, version 1)

Object stores : `patients` (keyPath `id`), `bilans` (keyPath `id`, index `patientId`), `settings` (keyPath `key`).

```js
Patient = {
  id: string,               // uid()
  nom, prenom: string,
  dateNaissance: 'YYYY-MM-DD' | '',
  sexe: 'F' | 'M' | 'autre' | '',
  telephone, profession, medecinPrescripteur, notes: string,
  createdAt, updatedAt: ISO string
}

Bilan = {
  id: string,
  patientId: string,
  type: 'initial' | 'intermediaire' | 'final',
  date: 'YYYY-MM-DD',
  modules: string[],        // ids des modules activés (voir MODULES)
  data: { [sectionId]: { [fieldId]: value } },
  status: 'brouillon' | 'termine',
  createdAt, updatedAt: ISO string
}

Settings (key = 'cabinet') = {
  key: 'cabinet',
  nomCabinet, praticien, titre /* ex. "Masseur-kinésithérapeute D.E." */,
  adresse, codePostal, ville, telephone, email, rpps, adeli: string,
  logo: dataURL | '', signature: dataURL | ''
}
```

### API `js/db.js` (Agent A)

```js
export async function getPatients()            // -> Patient[] trié par nom
export async function getPatient(id)
export async function savePatient(patient)     // crée ou met à jour (updatedAt auto) -> Patient
export async function deletePatient(id)        // supprime aussi ses bilans
export async function getBilans(patientId)     // -> Bilan[] trié par date croissante
export async function getBilan(id)
export async function saveBilan(bilan)         // -> Bilan
export async function deleteBilan(id)
export async function getLastBilanDates()      // -> Map(patientId -> date du dernier bilan), lue dans un résumé
                                               //    (enregistrement interne 'bilanIndex' du store settings, tenu à jour
                                               //    dans la même transaction que chaque écriture de bilan, non exporté)
export async function getSettings()            // -> Settings (objet vide par défaut avec key 'cabinet')
export async function saveSettings(settings)
export async function exportAll()              // -> { app:'kinebilan', version:1, exportedAt, patients, bilans, settings }
export async function importAll(dump, { merge = true })
```

## Format du schéma clinique (Agent B, consommé par C et E)

`js/schema/index.js` exporte :

```js
export const COMMON_SECTIONS   // Section[] — tronc commun, toujours présent, dans l'ordre
export const MODULES           // Module[]
export const SCALES            // { [scaleId]: Scale }
export function getSectionsForBilan(bilan)  // COMMON_SECTIONS + sections des modules actifs, ordre logique
                                            // (sections « conclusion » du tronc commun toujours en dernier)
```

```js
Module  = { id, title, category: 'Musculo-squelettique'|'Gériatrie'|'Neurologique'|'Respiratoire'|'Pelvi-périnéal', sections: Section[] }
Section = { id /* unique globalement, ex. 'epaule_amplitudes' */, title, description?, fields: Field[],
            position?: 'start'|'end' /* tronc commun : 'end' = après les modules */,
            bilanTypes?: string[] /* types de bilan où la section existe (défaut : tous) */ }
Field   = { id, type, label, help?, required?, showIf?: { field: fieldId /* même section */, equals?: any, notEmpty?: true }, ...propresAuType }
```

Types de champ et **forme de la valeur stockée** :

| type | propriétés | valeur |
|---|---|---|
| `text` | `placeholder?` | string |
| `textarea` | `placeholder?`, `rows?` | string |
| `number` | `unit?`, `min?`, `max?`, `step?`, `interpret?(value, ctx) -> string` | number \| null |
| `date` | | 'YYYY-MM-DD' |
| `select` | `options: [{value,label}]` | string |
| `radio` | `options: [{value,label}]` | string |
| `checkboxes` | `options: [{value,label}]` | string[] |
| `bool` | | true \| false \| null (Oui/Non) |
| `eva` | `min=0`, `max=10` | number \| null (échelle visuelle 0–10) |
| `rom` | `bilateral: boolean`, `movements: [{id,label,norm /* degrés */}]` | `{ [movementId]: { g?: number, d?: number, v?: number } }` (g/d si bilatéral sinon v) |
| `mmt` | `bilateral`, `muscles: [{id,label}]` | `{ [muscleId]: { g?, d?, v? } }` cotation 0–5 (string '0'..'5', '4+' et '4-' autorisés) |
| `tests` | `bilateral`, `tests: [{id,label,help?}]` | `{ [testId]: { g?, d?, v? } }` avec 'pos' \| 'neg' \| 'nt' |
| `questionnaire` | `scale: scaleId` | `{ answers: { [itemId]: number } }` |
| `measure` | `unit`, `interpret?(value, ctx)` — chiffre unique avec interprétation (TUG, 6MWT…) | number \| null |
| `bodychart` | | `{ marks: [{ x, y /* 0..1 normalisés */, view: 'face'\|'dos', kind: 'douleur'\|'irradiation'\|'paresthesie'\|'raideur', intensity?: 0..10 }] }` |
| `info` | `text` — texte statique, pas de valeur | — |

`ctx` = `{ patient, ageAns /* number|null */, bilan }`.

```js
Scale = {
  id, title, shortTitle, description, reference /* citation courte */,
  items: [{ id, label, options: [{ value: number, label }] }],
  compute(answers, ctx) -> { score: number|null, max: number|null, unit?: '%'|'pts', interpretation: string, complete: boolean }
}
```

### Indicateurs d'évolution — `js/schema/indicators.js` (Agent B)

```js
export function extractIndicators(bilan, ctx)
// -> [{ key /* stable entre bilans, ex. 'epaule_amplitudes.flexion.d' */, group /* titre section */,
//       label /* ex. 'Flexion D' */, value: number, unit: '°'|'/10'|'/5'|'s'|'m'|'%'|'pts'|'' ,
//       better: 'higher'|'lower' }]
// Couvre : champs eva, number/measure numériques, rom, mmt (convertir '4+'→4.5, '4-'→3.75 environ), scores de questionnaires.
```

## Interfaces UI

### `js/utils.js` (partagé — fourni)

`uid()`, `h(tag, attrs, ...children)` (créateur DOM), `ageFromBirthdate(iso)`, `formatDateFR(iso)`,
`debounce(fn, ms)`, `escapeHtml(s)`, `BILAN_TYPES` (libellés).

### Agent C — `js/ui/form-renderer.js`

```js
export function renderField(field, value, onChange, ctx)   // -> HTMLElement
export function renderSection(section, sectionValues, onChange /* (fieldId, value) */, ctx) // -> HTMLElement
```
Le type `bodychart` délègue à `createBodyChart` (Agent D).

### Agent C — `js/ui/bilan-editor.js`

```js
export async function renderBilanEditor(container, { bilanId, onExit, onPdf })
// Charge bilan + patient via db.js, affiche : en-tête (type, date, statut), choix des modules (puces par catégorie),
// sections en accordéon / navigation par sommaire, sauvegarde automatique (debounce) via saveBilan,
// bouton « Générer le PDF » → onPdf(bilanId). Bouton retour → onExit().
```

### Agent D — `js/ui/bodychart.js`, `js/ui/signature.js`

```js
export function createBodyChart(value, onChange)  // -> HTMLElement : silhouettes face/dos SVG, toucher = ajouter marque,
                                                  //    choix du type de symptôme, toucher une marque = la supprimer
export function bodyChartToSVG(value, { width = 300 } = {}) // -> string SVG autonome (face + dos côte à côte) pour le PDF
export function createSignaturePad(value /* dataURL|'' */, onChange) // -> HTMLElement (canvas tactile + effacer), retourne PNG dataURL
```

### Agent E — `js/pdf/generate.js`

```js
export async function generateBilanPdf({ bilan, patient, previousBilans /* bilans antérieurs du patient, triés */, settings, mode = 'complet' })
// mode 'complet' : page 1 = fiche de synthèse (NGAP/HAS, une page) + pages suivantes = bilan détaillé (sans redite de la page 1).
// mode 'synthese' : fiche de synthèse seule, une page A4 (envoi au prescripteur / médecin traitant).
// La synthèse est ajustée automatiquement pour tenir sur une page (troncature des textes longs, marque « […] »).
// -> Promise<Blob> (application/pdf). Importe getSectionsForBilan, SCALES, extractIndicators, bodyChartToSVG.
export async function sharePdf(blob, filename)   // navigator.share({files}) si possible sinon téléchargement / ouverture
export function pdfFilename(bilan, patient, mode = 'complet') // 'Bilan_initial_DUPONT_Jean_2026-11-19.pdf' ; mode 'synthese' : 'Synthese_bilan_initial_…'
```

### Agent A — routeur (`js/app.js`)

Hash routing : `#/` (patients), `#/patient/:id`, `#/bilan/:id` (→ renderBilanEditor), `#/reglages`.
Nouveau bilan depuis la fiche patient : choisir le type ; un bilan intermédiaire/final **pré-coche les modules**
du bilan précédent. `onPdf` → charge les données, appelle `generateBilanPdf` puis `sharePdf`.

## Publication / mise à jour

1. Avant chaque publication : `node tools/gen-precache.mjs` (liste PRECACHE + `CACHE_VERSION` = 8 premiers caractères
   du SHA-256 des fichiers précachés ; plus de numéro à incrémenter), puis `node tests/run.mjs` (vérifie aussi que
   `sw.js` est à jour).
2. Le nouveau service worker précache la version en arrière-plan (requêtes conditionnelles `no-cache` : un fichier
   déjà reçu par la page revient en 304, sans second téléchargement) puis **attend**.
3. L'application affiche « Nouvelle version disponible — Recharger ». Au clic : les sauvegardes en cours sont vidées
   (`flushPendingSaves()`, brouillons de secours inclus), `postMessage('SKIP_WAITING')`, puis un seul rechargement
   sur `controllerchange`. Tant que l'utilisateur n'a pas accepté, toute la page reste dans l'ancienne version.
4. Application installée reprise en arrière-plan (iOS) : `registration.update()` au retour au premier plan
   (au plus toutes les 30 min).
5. Transition depuis les versions à cache `kinebilan-v1`…`v3` (sans bandeau) : activation immédiate, une seule fois.

## Conventions

- Aucun `innerHTML` avec des données utilisateur non échappées.
- Pas de dépendance réseau à l'exécution.
- Le code doit s'exécuter dans le navigateur sans transpilation.
- Commentaires concis, noms de variables en anglais, libellés en français.

---

## V1 — Programme d'exercices, automatisations, sauvegarde chiffrée

### Données

Le programme est stocké **dans le bilan** (donc inclus dans la sauvegarde, sans changement de base) :

```js
bilan.programme = {
  items: [{
    exerciseId: string | null,     // null = exercice personnalisé
    custom?: { title, instructions: string[], precautions?: string[] }, // si exerciseId null
    dosage: Dosage,                // copie modifiable du dosage par défaut
    note?: string                  // consigne personnelle du praticien
  }],
  conseils: string,                // conseils généraux au patient
  frequence: string,               // ex. « Tous les jours, 1 fois »
  dureeSemaines: number | null,
  updatedAt: ISO string
}
Dosage = { sets?: number, reps?: number, holdSec?: number, durationMin?: number, restSec?: number, perDay?: number, perWeek?: number, side?: 'G'|'D'|'bilateral'|'' }
```

### `js/exercises/library.js` (Agent 2 — Expert métier)

```js
export const EXERCISE_CATEGORIES = { mobilite, etirement, renforcement, equilibre, proprioception, fonctionnel, respiratoire, perineal, endurance } // id -> libellé FR
export const EXERCISES = [Exercise]
export function getExercise(id)
Exercise = {
  id,                       // stable, ex. 'epaule_pendulaire'
  title, objective,         // libellés patient (vocabulaire simple, vouvoiement)
  modules: string[],        // ids de MODULES concernés ; ['general'] si transversal
  category,                 // clé de EXERCISE_CATEGORIES
  level: 1 | 2 | 3,         // 1 = débutant / douloureux / fragile
  position: string,         // position de départ
  instructions: string[],   // étapes courtes
  dosage: Dosage,           // dosage par défaut
  precautions: string[],    // à afficher au patient
  contraindications?: string[], // pour le praticien (non imprimé)
  targets: {                // ce que l'exercice travaille, ids repris du schéma clinique
    movements?: string[],   // ids de mouvements des champs rom du module (ex. 'flexion', 'rotation_externe')
    muscles?: string[],     // ids de muscles des champs mmt du module
    functions?: string[]    // parmi : 'douleur','equilibre','marche','transferts','endurance','respiration','desencombrement','continence','posture','mastication'
  },
  ageMin?: number, ageMax?: number
}
```

### `js/exercises/suggest.js` et `js/automation/*.js` (Agent 5 — IA & automatisation)

```js
// suggest.js
export function detectNeeds(bilan, ctx)
// -> [{ module, kind: 'movement'|'muscle'|'function', id, severity: 1..3, reason /* FR, ex. 'Flexion D 95° / 180°' */ }]
export function suggestExercises(bilan, ctx, { max = 8 } = {})
// -> [{ exerciseId, score, reasons: string[], dosage: Dosage }]  (dosage adapté : niveau 1 si EVA ≥ 7 ou âge ≥ 75, etc.)

// automation/synthesis.js
export function draftDiagnostic(bilan, ctx)   // -> { deficiences, limitations, restrictions, hypotheses } chaînes FR (brouillon)
export function draftSynthesisText(bilan, ctx) // -> string (conclusion / message au prescripteur, brouillon)

// automation/alerts.js
export function detectRedFlags(bilan)  // -> [{ label, sectionId }] drapeaux rouges cochés + valeurs d'alerte (SpO2 < 90, etc.)
```

### `js/ui/programme-editor.js` (Agent 4 — Frontend)

```js
export async function renderProgrammeEditor(container, { bilanId, onExit, onPdf })
// route #/programme/:bilanId ; onPdf(bilanId) -> PDF patient
```

### `js/pdf/programme-pdf.js` (Agent 3 — Backend)

```js
export async function generateProgrammePdf({ bilan, patient, settings }) // -> Blob
export function programmeFilename(bilan, patient) // 'Programme_exercices_DUPONT_Jean_2026-11-19.pdf'
```

### `js/crypto.js` (Agent 6 — Sécurité)

```js
export async function encryptJSON(obj, password)  // -> { app:'kinebilan', format:'encrypted', v:1, kdf:'PBKDF2-SHA256', iter, salt, iv, data } (base64)
export async function decryptJSON(envelope, password) // -> obj ; lève Error('MOT_DE_PASSE') si invalide
export function isEncrypted(dump)
```

## V1.1 — Bilan adaptatif, gain de temps, fiche papier

Validé par l'utilisateur le 05/12/2026 (arborescence 4 étapes, liste complète des profils, profils aussi
pour les « autres bilans », fiche papier vierge + pré-remplie). Version de référence avant travaux : V1.0
(commit b93521f, branche `main` publiée). **Aucune fonctionnalité V1 n'est supprimée** : l'éditeur V1 en accordéon reste
accessible (« Vue complète »), les PDF, le programme, la sauvegarde, l'évolution et les alertes sont inchangés.

### Principe : un moteur de présentation, pas un nouveau stockage

Les valeurs restent stockées dans `bilan.data[sectionId][fieldId]`, **avec les identifiants existants**.
Le bilan adaptatif ne fait que *choisir et ordonner* les champs à afficher. Conséquences :
- un bilan V1 s'ouvre dans le nouveau moteur sans migration ;
- PDF, indicateurs, alertes et sauvegarde continuent de fonctionner sans modification de format ;
- toute section affichée par le moteur doit appartenir à `getSectionsForBilan(bilan)` (tronc commun +
  modules de `bilan.modules`), sinon elle ne serait pas imprimée.

### Données ajoutées

```js
bilan.orientation = {            // facultatif (absent des bilans V1)
  zone: 'membre_sup' | 'membre_inf' | 'rachis' | 'autres' | null,
  articulation: 'epaule' | 'coude' | 'poignet_main' | 'hanche' | 'genou' | 'cheville_pied'
              | 'cervical' | 'dorsal' | 'lombaire'
              | 'geriatrie' | 'neuro' | 'respiratoire' | 'perineologie' | 'atm' | null,
  profil: '<id de profil>' | 'inconnu' | null,   // 'inconnu' = « Je ne sais pas encore » (dépistage)
  cote: 'g' | 'd' | 'bilat' | null,             // côté atteint, demandé une seule fois
  comparer: false,                              // true = afficher aussi le côté sain
}
```
Nouveaux **champs** (ajoutés dans les sections existantes, ids nouveaux et uniques, tous facultatifs) :
puces de motif, ancienneté, antécédents en puces, activités limitées en puces, questions propres aux profils
(sections nouvelles `<module>_interrogatoire` dans les modules), nouveau module court `rachis_dorsal`.

Options filtrables : une option de `checkboxes` peut porter `zones: ['rachis', …]` ou
`articulations: ['epaule', …]` ; le moteur ne propose que les options pertinentes **plus celles déjà cochées**.

### Profils — `js/schema/profiles/*.js` (Expert métier)

```js
// js/schema/profiles/index.js
export const ZONES = [{ id: 'membre_sup', label: 'Membre supérieur', articulations: ['epaule', 'coude', 'poignet_main'] }, …];
export const ARTICULATIONS = {
  epaule: {
    id: 'epaule', label: 'Épaule', zone: 'membre_sup', module: 'epaule', bilateral: true,
    screening: [ref, …],          // « Je ne sais pas encore » : examen de dépistage
    score: ref,                   // questionnaire par défaut de l'articulation
    profils: ['epaule_tendinopathie', …],
  }, …
};
export const PROFILES = { epaule_tendinopathie: Profile, … };

Profile = {
  id, articulation, label,
  interrogatoire: [ref, …],       // questions propres au profil (étape 2, 3 à 6)
  examen: [ref, …],               // amplitudes / force / tests essentiels (étape 3)
  score: ref,                     // UN questionnaire recommandé
  objectifs: ['texte court', …],  // suggestions (étape 4), 4 à 6
  techniques: ['<valeur de plan_traitement.techniques>', …],
  essentiel: [ref, …],            // facultatif : champs du tronc commun à remonter en essentiel
}
ref = 'sectionId.fieldId'                     // un champ entier
    | 'sectionId.fieldId:sub1,sub2'           // sous-ensemble (rom : mouvements, mmt : muscles, tests : tests)
    | 'sectionId.fieldId|passif'              // (rom) marqueur libre réservé, ignoré si inconnu
    | 'sectionId.base_*'                      // paire de champs base_g / base_d (ex. ri_main_dos_*) : côté atteint seul
```

**Précisions (implémentation V1.1, agent Expert métier)** :
- Fichiers : `profiles/index.js` (ZONES, ARTICULATIONS, PROFILES, `parseRef(ref)`), `membre-sup.js`, `membre-inf.js`,
  `rachis.js`, `autres.js`. 56 profils (14 membre supérieur, 15 membre inférieur, 10 rachis, 17 autres bilans) ;
  détail clinique et sources : `docs/rapports/profils-cliniques-v1.1.md`.
- Champs supplémentaires d'un profil : `shortLabel` (libellé court pour le fil d'Ariane). `essentiel` est toujours
  un tableau (éventuellement vide). Les refs d'un profil visent le tronc commun ou le module de son articulation ;
  une ref du tronc commun citée dans `interrogatoire` / `examen` est placée dans son bloc d'origine.
- `score` vaut `null` quand aucun questionnaire validé adapté n'existe dans `scales.js` (tendinopathie d'Achille,
  fracture de cheville, fasciapathie, dorsalgie, atteinte périphérique, respiratoire, ATM). `ARTICULATIONS[x].score`
  peut aussi être `null` (dorsal, respiratoire, ATM).
- `bilateral` : vrai pour les 6 articulations des membres et `neuro` (côté de l'hémiplégie) ; faux pour le rachis
  (rotations et inclinaisons se comparent G/D), la gériatrie, le respiratoire, le pelvi-périnéal et l'ATM.
- Sections nouvelles `<moduleId>_interrogatoire` (en tête de module, imprimées seulement si remplies) :
  `epaule_`, `coude_poignet_main_`, `hanche_`, `genou_`, `cheville_pied_`, `rachis_cervical_`, `rachis_dorsal_`,
  `rachis_lombaire_interrogatoire`. Pour gériatrie, neurologie, respiratoire, pelvi-périnéal et ATM, les questions
  du profil sont des champs existants (pas de section nouvelle).
- Nouveau module `rachis_dorsal` (catégorie Musculo-squelettique) : `rachis_dorsal_interrogatoire`, `dorsal_mobilite`
  (rom sagittal / latéral, indice d'Ott), `dorsal_examen` (palpation axiale et latérale, ampliation thoracique,
  tests). Pas de questionnaire.
- Champs ajoutés au tronc commun : `prescription.motifs`, `anamnese.anciennete`, `anamnese.antecedents`
  (option exclusive `aucun`), `anamnese.arret_sport`, `fonctionnel.activites_limitees` (options étiquetées) ;
  options étiquetées ajoutées à `drapeaux.rouges` (après les options V1, `aucun` reste en tête) :
  `rachis_deformation`, `rachis_inflammatoire`, `rachis_dorsale`, `cervical_trauma`, `impotence_trauma`.
  `detectRedFlags` les signale sans modification (il parcourt les options du schéma).

### Résolveur — `js/schema/adaptive.js` (pur, sans DOM, testé en node)

```js
export const STEPS = [
  { id: 'orientation', title: 'Motif et orientation' },
  { id: 'interrogatoire', title: 'Interrogatoire' },
  { id: 'examen', title: 'Examen' },
  { id: 'synthese', title: 'Synthèse et plan' },
];
export function modulesForOrientation(orientation) -> string[]          // ex. ['epaule']
export function buildStepPlan(bilan, { patient } = {}) -> Plan
Plan = { steps: [{ id, title, blocks: Block[] }], breadcrumb: [{ level, id, label }], profile: Profile|null }
Block = {
  id,                    // unique dans le plan
  sectionId, title,
  essential: Field[],    // clones dérivés des champs du schéma (même id), affichés par défaut
  more: Field[],         // reste de la section non placé ailleurs (« + Plus d'éléments »), [] si rien
  full: Field[],         // version complète à afficher quand « Plus » est ouvert (essential + more,
                         // sous-éléments complets) — un champ n'est jamais rendu deux fois à l'écran
  shortcuts: ['rom-normal' | 'mmt-5' | 'aucun-drapeau' | 'objectifs' | 'techniques' | 'diagnostic'],
  suggestions?: { objectifs: string[], techniques: string[] },
}
```
Règles du résolveur :
1. Chaque champ (`sectionId.fieldId`) apparaît **dans un seul bloc** de tout le plan.
2. **Un champ ou sous-élément rempli est toujours en `essential`** (jamais caché derrière « Plus »).
3. Clones dérivés : `movements` / `muscles` / `tests` filtrés selon la ref ; `options` filtrées par
   zone/articulation (options cochées conservées) ; pour un champ `bilateral`, `onlySides: ['d']`
   selon `orientation.cote` (sauf `comparer: true`, `cote` bilat ou absent, ou valeur déjà saisie de l'autre côté).
4. Sans orientation (bilan V1) ou `profil: 'inconnu'` : examen = `screening` de l'articulation ; sans
   articulation : toutes les sections des modules actifs, en `essential` ce qui est rempli.
5. Sections de modules hors orientation mais contenant des données : bloc « Éléments déjà saisis » en fin
   d'étape 3 (masquer sans effacer).
6. Étape 1 du bilan intermédiaire / final : essentiels de la section `suivi`.
7. Redondances supprimées de l'essentiel : profession et prescripteur (pré-remplis depuis la fiche patient),
   `anamnese.aides_techniques` (doublon de `fonctionnel.aides`), `diagnostic_kine.limitations/restrictions`
   (brouillon automatique), `plan_traitement.nb_seances` (pré-rempli depuis `prescription.nb_seances`).

**Précisions sur le résolveur (implémentation V1.1)** :
- Exports supplémentaires : `isFilled(value)` (valeur renseignée : `0`, `false` et « Aucun » comptent) et
  `countEssential(plan, bilan) -> { total, fields, parStep }` (éléments saisissables affichés par défaut).
- `Plan` porte aussi `modules` (= `bilan.modules` ∪ `modulesForOrientation`, sections utilisées pour le plan :
  l'éditeur doit enregistrer cette union dans `bilan.modules` pour que tout soit imprimé) et `orientation` (normalisée).
- `Block` porte aussi `hasMore` (vrai s'il reste des champs ou des sous-éléments derrière « Plus ») et, pour
  les blocs de la règle 5, `kind: 'deja-saisi'` (titre « Éléments déjà saisis — … ») ou `kind: 'module-ajoute'`
  (module actif hors orientation, sans donnée : tout en « Plus »). Quand un bloc n'a rien d'essentiel,
  `essential = []` et `more = full`.
- Ids de bloc : id de section, sauf sections partagées entre étapes : `anamnese_debut` (étape 1),
  `anamnese_atcd` et `anamnese_vie` (étape 2), `drapeaux_rouges` et `drapeaux_jaunes` (étape 2),
  `<section>__interrogatoire` (champ d'une section d'examen cité comme question), `deja_<section>`.
- Un champ conditionnel (`showIf`) suit toujours son champ déclencheur dans le même bloc (y compris quand le
  déclencheur devient essentiel parce qu'il est rempli) ; le renderer continue de le masquer.
- Arbitrage règle 7 / consigne « nb_seances essentiel » : `plan_traitement.nb_seances` n'est pas listé en
  essentiel, mais il y remonte dès qu'il est pré-rempli (règle 2).
- Le côté (`onlySides`, paires `_*`) ne s'applique qu'aux champs des modules de l'orientation, jamais au tronc
  commun ni aux blocs « déjà saisis ». Les options étiquetées sont filtrées dans `essential` et `more` ; `full`
  propose toutes les options.
- `anamnese.mode_debut = 'postop'` rend `observation.cicatrice` essentielle, quel que soit le profil.

### Rendu — `js/ui/form-renderer.js`
- `sidesOf(field)` respecte `field.onlySides` (sous-ensemble de `['g','d']`). Format de valeur inchangé.
- Aucune autre modification de format ; les clones dérivés se rendent avec `renderField`.

### Éditeur adaptatif — `js/ui/bilan-adaptive.js` (Frontend)
- Route `#/bilan/:id` → éditeur adaptatif ; `#/bilan/:id/complet` → éditeur V1 (accordéon) inchangé.
  Bouton « Vue complète » / « Vue guidée » pour passer de l'un à l'autre.
- Logique de session partagée (chargement, autosave 600 ms, brouillon de secours, flush, statut) extraite
  dans `js/ui/bilan-session.js`, utilisée par les deux éditeurs (comportement V1 identique).
- Barre d'étapes ①②③④ + fil d'Ariane cliquable « Membre supérieur › Épaule › Tendinopathie ✎ (D) ».
- Changer d'orientation : `bilan.modules = union(modulesForOrientation, modules contenant des données,
  modules ajoutés à la main)` — jamais d'effacement de données.
- Raccourcis : « Aucun drapeau rouge » (option exclusive `aucun`), « Amplitudes normales » (remplit les
  cases vides affichées avec la norme), « 5/5 partout » (cases vides affichées), objectifs suggérés (un
  toucher ajoute/retire une ligne « • … » dans `objectifs.court_terme`), « Cocher les techniques suggérées »,
  brouillon automatique du diagnostic à l'ouverture de l'étape 4 (champs vides seulement).
- Pré-remplissage à la création/ouverture si vide : `anamnese.profession`, `prescription.prescripteur`
  (fiche patient), `plan_traitement.nb_seances` (= `prescription.nb_seances`).

### Fiche papier — `js/pdf/fiche-papier.js` (Backend / PDF)
`buildPaperSheetDoc({ settings, patient = null }) -> docDefinition` : 1 page A4 exactement, noir et blanc,
cases à cocher, échelles à entourer, lignes d'écriture. Vierge (`patient` null) ou pré-remplie (en-tête du
cabinet + identité). Accès : liste des patients (« Fiche papier vierge ») et fiche patient (« Fiche papier
pré-remplie »).

### PDF existants
Inchangés, sauf une ligne « Orientation : … » sous l'en-tête quand `bilan.orientation` est renseigné.
