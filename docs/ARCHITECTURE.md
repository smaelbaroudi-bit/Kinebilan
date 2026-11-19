# KinéBilan — Architecture & contrat d'interfaces

Application web progressive (PWA) de bilan kinésithérapique, **mobile d'abord** (iPhone + Android),
**100 % locale** (aucun serveur, données dans IndexedDB), génération d'un **PDF A4 imprimable**.

Toute l'interface et le PDF sont **en français**.

## Pile technique

- HTML + CSS + JavaScript **ES modules natifs, sans étape de build** (servable tel quel par n'importe quel
  serveur statique, ex. GitHub Pages). Pas de framework.
- Librairie PDF : **pdfmake 0.2.x** copiée dans `vendor/pdfmake/` (`pdfmake.min.js` + `vfs_fonts.js`),
  chargée par `<script>` classique → global `window.pdfMake`. Aucun CDN (fonctionnement hors ligne).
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
`css/widgets.css`, `vendor/pdfmake/pdfmake.min.js`, `vendor/pdfmake/vfs_fonts.js`, puis
`<script type="module" src="js/app.js">`.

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
            position?: 'start'|'end' /* tronc commun : 'end' = après les modules */ }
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
export async function generateBilanPdf({ bilan, patient, previousBilans /* bilans antérieurs du patient, triés */, settings })
// -> Promise<Blob> (application/pdf). Importe getSectionsForBilan, SCALES, extractIndicators, bodyChartToSVG.
export async function sharePdf(blob, filename)   // navigator.share({files}) si possible sinon téléchargement / ouverture
export function pdfFilename(bilan, patient)      // ex. 'Bilan_initial_DUPONT_Jean_2026-11-19.pdf'
```

### Agent A — routeur (`js/app.js`)

Hash routing : `#/` (patients), `#/patient/:id`, `#/bilan/:id` (→ renderBilanEditor), `#/reglages`.
Nouveau bilan depuis la fiche patient : choisir le type ; un bilan intermédiaire/final **pré-coche les modules**
du bilan précédent. `onPdf` → charge les données, appelle `generateBilanPdf` puis `sharePdf`.

## Conventions

- Aucun `innerHTML` avec des données utilisateur non échappées.
- Pas de dépendance réseau à l'exécution.
- Le code doit s'exécuter dans le navigateur sans transpilation.
- Commentaires concis, noms de variables en anglais, libellés en français.
