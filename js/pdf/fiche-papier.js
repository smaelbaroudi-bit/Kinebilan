// « Fiche papier » : bilan kinésithérapique généraliste à remplir à la main, UNE page A4, noir et blanc.
// Vierge (patient null) ou pré-remplie (en-tête du cabinet + identité du patient).
// Pure (pas de DOM, pas de pdfMake global) : testable sous Node.
//
// Contraintes pdfmake 0.2 / Roboto prises en compte :
// - Roboto n'a pas les glyphes ☐ □ ✓ : les cases sont des rectangles `canvas` (pas de polyligne :
//   pdfmake mute leurs points lors d'une nouvelle mise en page) ;
// - la silhouette est un SVG (svg-to-pdfkit, mêmes formes que le schéma corporel de l'application) ;
// - toutes les valeurs imprimées sont tronquées et `noWrap` : la hauteur de la page ne dépend pas des
//   données (noms très longs, réglages du cabinet très longs) -> toujours une seule page.
import { formatDateFR, ageFromBirthdate } from '../utils.js';
import { okImage } from './images.js';
import { VIEW_W, VIEW_H, silhouetteShapes, shapeToString } from '../ui/body-paths.js';

// Marges ≥ 10 mm (28,35 pt) sur les 4 côtés. Pas de pied de page imprimé (la fonction `footer` sert
// seulement à compter les pages).
const MARGINS = [34, 30, 34, 30];
const PAGE_W = 595.28;
const CONTENT_W = PAGE_W - MARGINS[0] - MARGINS[2];
const INK = '#000000';
const GREY = '#555555';
const BOX = 7.4;

// Espacements selon la densité. 1 = compacte : filet de sécurité si la page débordait (jamais constaté).
const DENSITY = [
  { row: 4.2, sectionGap: 5.5, font: 8.6, check: 3.4, cell: 4.6 },
  { row: 3, sectionGap: 3, font: 8.2, check: 2, cell: 3.5 },
];

const SEXES = [['F', 'Femme'], ['M', 'Homme'], ['autre', 'Autre']];

/** Texte sur une ligne, tronqué à `max` caractères (« … » est présent dans Roboto). */
export function clipLine(value, max) {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  return s.slice(0, Math.max(1, max - 1)).replace(/[\s,;:.·-]+$/, '') + '…';
}

// Largeur approchée d'un caractère Roboto, en em (légèrement surestimée : sécurité).
function charEm(c) {
  if (/[ .,:;'’!|()/\-ijlIftr]/.test(c)) return 0.34;
  if (/[mwMW@]/.test(c)) return 0.92;
  if (/[A-Z]/.test(c)) return 0.69;
  if (/[a-z0-9]/.test(c)) return 0.58;
  return 0.64; // accents, symboles…
}

/** Largeur estimée (pt) d'un texte sur une ligne. */
export function textWidth(s, fontSize, bold = false) {
  let em = 0;
  for (const c of String(s || '').normalize('NFC')) em += charEm(c);
  return em * fontSize * (bold ? 1.06 : 1);
}

/** Texte sur une ligne tronqué (« … ») pour tenir dans `maxW` points : rien ne déborde, rien ne passe à la ligne. */
export function clipToWidth(value, maxW, fontSize, bold = false) {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (textWidth(s, fontSize, bold) <= maxW) return s;
  const chars = [...s];
  let w = textWidth('…', fontSize, bold), n = 0;
  while (n < chars.length && w + charEm(chars[n]) * fontSize * (bold ? 1.06 : 1) <= maxW) { w += charEm(chars[n]) * fontSize * (bold ? 1.06 : 1); n++; }
  return chars.slice(0, Math.max(1, n)).join('').replace(/[\s,;:.·-]+$/, '') + '…';
}

function cleanFile(s) {
  return String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
}

/** fiche-bilan-vierge.pdf | fiche-bilan-NOM-Prenom.pdf */
export function paperSheetFilename(patient = null) {
  if (!patient) return 'fiche-bilan-vierge.pdf';
  const nom = cleanFile(patient.nom).toUpperCase().slice(0, 40).replace(/-$/, '');
  const prenom = cleanFile(patient.prenom).slice(0, 40).replace(/-$/, '');
  const id = [nom, prenom].filter(Boolean).join('-');
  return id ? `fiche-bilan-${id}.pdf` : 'fiche-bilan-patient.pdf';
}

// ---------- briques graphiques ----------

/** Case à cocher dessinée (cochée = croix), alignée sur la ligne de texte. */
function box(checked = false) {
  const c = [{ type: 'rect', x: 0, y: 0, w: BOX, h: BOX, lineWidth: 0.75, lineColor: INK }];
  if (checked) {
    c.push({ type: 'line', x1: 1.4, y1: 1.4, x2: BOX - 1.4, y2: BOX - 1.4, lineWidth: 1.1, lineColor: INK });
    c.push({ type: 'line', x1: BOX - 1.4, y1: 1.4, x2: 1.4, y2: BOX - 1.4, lineWidth: 1.1, lineColor: INK });
  }
  return { canvas: c, width: BOX, margin: [0, 1.6, 0, 0] };
}

function check(label, checked = false) {
  return { columns: [box(checked), { text: label, width: 'auto', noWrap: true }], columnGap: 3, width: 'auto' };
}

/** Cases sur une ligne : [libellé] □ a  □ b  □ c */
function checkRow(labels, { label = null, gap = 10, checked = [], margin = [0, 0, 0, 0] } = {}) {
  const cols = [];
  if (label) cols.push({ text: label, bold: true, width: 'auto', noWrap: true });
  for (const l of labels) cols.push(check(l, checked.includes(l)));
  return { columns: cols, columnGap: gap, margin };
}

/** Grille de cases, `cols` colonnes (alignées d'une ligne à l'autre). */
function checkGrid(labels, cols, D, { widths = null, label = null, labelW = 0 } = {}) {
  const body = [];
  for (let i = 0; i < labels.length; i += cols) {
    const row = labels.slice(i, i + cols).map(l => (l ? check(l) : { text: '' }));
    while (row.length < cols) row.push({ text: '' });
    if (label) row.unshift(i === 0 ? { text: label, bold: true, noWrap: true } : { text: '' });
    body.push(row);
  }
  const w = widths || new Array(cols).fill('*');
  return {
    table: { widths: label ? [labelW, ...w] : w, body },
    layout: {
      hLineWidth: () => 0, vLineWidth: () => 0,
      paddingLeft: () => 0, paddingRight: () => 4, paddingTop: () => D.check / 2, paddingBottom: () => D.check / 2,
    },
  };
}

const dotted = { dash: { length: 0.8, space: 1.6 } };

function writeLayout(D) {
  return {
    hLineWidth: () => 0.6, vLineWidth: () => 0,
    hLineColor: () => GREY, hLineStyle: () => dotted,
    paddingLeft: (i) => (i === 0 ? 0 : 2), paddingRight: () => 4,
    paddingTop: () => D.row, paddingBottom: () => 1,
  };
}

/**
 * Une ligne de champs à écrire. items : [libellé, valeur|null, largeur] (zone soulignée en pointillés,
 * largeur = nombre ou '*') ou [libellé] seul (texte sans zone d'écriture, ex. « / semaine »).
 */
function fieldRow(items, D) {
  const widths = [], cells = [];
  for (const item of items) {
    const [label, value, w] = item;
    if (label) {
      widths.push('auto');
      cells.push({ text: label, bold: item.length > 1, border: [false, false, false, false], noWrap: true });
    }
    if (item.length === 1) continue;
    widths.push(w ?? '*');
    cells.push(value
      ? { text: value, bold: true, fontSize: D.font + 0.6, noWrap: true, border: [false, false, false, true] }
      : { text: ' ', border: [false, false, false, true] });
  }
  return { table: { widths, body: [cells] }, layout: writeLayout(D) };
}

function rule(width, lineWidth = 0.9) {
  return { canvas: [{ type: 'line', x1: 0, y1: 0, x2: width, y2: 0, lineWidth, lineColor: INK }], margin: [0, 1.2, 0, 1.5] };
}

/** Titre de rubrique souligné ; `aside` = élément aligné à droite sur la ligne du titre (ex. « □ aucun »). */
function sectionTitle(title, D, width = CONTENT_W, aside = null) {
  const text = { text: title.toUpperCase(), bold: true, fontSize: 9.2, characterSpacing: 0.4, noWrap: true };
  return {
    stack: [aside ? { columns: [{ ...text, width: '*' }, aside] } : text, rule(width)],
    margin: [0, D.sectionGap, 0, 0],
  };
}

/** Échelle 0..10 à entourer. */
function scale010(label, D) {
  const cells = [];
  for (let i = 0; i <= 10; i++) cells.push({ text: String(i), alignment: 'center', fontSize: D.font + 0.4 });
  return {
    width: 'auto',
    columns: [
      { text: label, width: 'auto', margin: [0, 2.5, 0, 0], noWrap: true },
      {
        width: 'auto',
        table: { widths: new Array(11).fill(12.6), body: [cells] },
        layout: {
          hLineWidth: () => 0.6, vLineWidth: () => 0.6, hLineColor: () => GREY, vLineColor: () => GREY,
          paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 2.4, paddingBottom: () => 1.4,
        },
      },
    ],
    columnGap: 3,
  };
}

/** Silhouettes face / dos à colorier (formes partagées avec le schéma corporel de l'application). */
export function silhouetteSVG(width = 130) {
  const PAD = 8, GAP = 18, TOP = 32;
  const W = PAD * 2 + VIEW_W * 2 + GAP;
  const H = TOP + VIEW_H + 4;
  const height = Math.round((width * H / W) * 10) / 10;
  const font = 'Helvetica, Arial, sans-serif';
  const parts = [];
  [['face', 'Face', 'D', 'G'], ['dos', 'Dos', 'G', 'D']].forEach(([id, label, left, right], i) => {
    const ox = PAD + i * (VIEW_W + GAP);
    parts.push({ tag: 'g', attrs: { transform: `translate(${ox} ${TOP})` },
      children: silhouetteShapes(id, { stroke: INK, fill: '#ffffff', detail: '#8a8a8a', sw: 2 }) });
    parts.push({ tag: 'text', attrs: { x: ox + VIEW_W / 2, y: 24, 'text-anchor': 'middle', 'font-family': font, 'font-size': 27, 'font-weight': 'bold', fill: INK }, text: label });
    parts.push({ tag: 'text', attrs: { x: ox + 4, y: TOP + 26, 'font-family': font, 'font-size': 27, 'font-weight': 'bold', fill: INK }, text: left });
    parts.push({ tag: 'text', attrs: { x: ox + VIEW_W - 4, y: TOP + 26, 'text-anchor': 'end', 'font-family': font, 'font-size': 27, 'font-weight': 'bold', fill: INK }, text: right });
  });
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${W} ${H}">`
      + parts.map(shapeToString).join('') + '</svg>',
    width, height,
  };
}

// ---------- blocs ----------

const HEAD_LEFT_W = 282;   // titre + ligne « Date / Bilan : □ initial … »
const HEAD_GAP = 10;
const LOGO_W = 42;

/**
 * En-tête du cabinet (4 lignes au plus, chacune tronquée à la largeur disponible : hauteur bornée).
 * Les n° RPPS / ADELI ne figurent pas sur cette fiche de travail (ils restent sur les PDF de bilan).
 */
function cabinetLines(settings, maxW) {
  const s = settings || {};
  const lines = [];
  const add = (text, fontSize, bold = false) => { if (text) lines.push({ text: clipToWidth(text, maxW, fontSize, bold), fontSize, bold, noWrap: true }); };
  add(s.nomCabinet, 9, true);
  add([s.praticien, s.titre].filter(Boolean).join(', '), 8);
  add([s.adresse, [s.codePostal, s.ville].filter(Boolean).join(' ')].filter(Boolean).join(', '), 8);
  add([s.telephone && `Tél. ${s.telephone}`, s.email].filter(Boolean).join('  ·  '), 8);
  return lines;
}

function header(settings, date, D) {
  const logo = okImage(settings && settings.logo) ? { image: settings.logo, fit: [LOGO_W, LOGO_W], width: LOGO_W } : null;
  const cabW = CONTENT_W - HEAD_LEFT_W - HEAD_GAP - (logo ? LOGO_W + 8 : 0) - 2;
  const cab = cabinetLines(settings, cabW);
  const right = [];
  if (cab.length) right.push({ stack: cab, alignment: 'right', lineHeight: 1.05, width: '*' });
  if (logo) right.push(logo);
  return {
    stack: [
      {
        columns: [
          {
            width: HEAD_LEFT_W,
            stack: [
              { text: 'Bilan kinésithérapique', fontSize: 16, bold: true },
              { columns: [
                { width: 104, stack: [fieldRow([['Date :', date ? formatDateFR(date) : null, '*']], D)] },
                { width: 'auto', stack: [checkRow(['initial', 'intermédiaire', 'final'], { label: 'Bilan :', gap: 7 })], margin: [0, D.row + 1, 0, 0] },
              ], columnGap: 10 },
            ],
          },
          right.length ? { columns: right, columnGap: 8, width: '*' } : { text: '', width: '*' },
        ],
        columnGap: HEAD_GAP,
      },
      rule(CONTENT_W, 1.4),
    ],
  };
}

function identity(patient, date, D) {
  const p = patient || {};
  const has = !!patient;
  const age = has && p.dateNaissance ? ageFromBirthdate(p.dateNaissance, date || new Date()) : null;
  const naissance = has && p.dateNaissance ? `${formatDateFR(p.dateNaissance)}${age !== null && age >= 0 ? ` (${age} ans)` : ''}` : null;
  // Valeur imprimée, tronquée à la largeur (pt) de sa zone : la ligne ne s'allonge ni ne déborde jamais.
  const val = (s, w) => (has && s ? clipToWidth(s, w, D.font + 0.6, true) : null);
  const sexe = {
    columns: [
      { text: 'Sexe :', bold: true, width: 'auto' },
      ...SEXES.map(([v, l]) => check(l, has && p.sexe === v)),
    ],
    columnGap: 8,
    margin: [0, D.row + 1, 0, 0],
  };
  return [
    sectionTitle('Identité', D, CONTENT_W, {
      text: has ? 'Document confidentiel — données de santé' : 'Document confidentiel une fois rempli — données de santé',
      width: 'auto', fontSize: 8, italics: true, color: GREY, margin: [0, 2, 0, 0],
    }),
    fieldRow([
      ['Nom :', val(String(p.nom || '').toUpperCase(), 166), '*'],
      ['Prénom :', val(p.prenom, 114), 120],
      ['Né(e) le :', val(naissance, 104), 110],
    ], D),
    {
      columns: [
        { width: 'auto', stack: [sexe] },
        { width: 118, stack: [fieldRow([['Tél. :', val(p.telephone, 82), '*']], D)] },
        { width: '*', stack: [fieldRow([['Profession / activités :', val(p.profession, 124), '*']], D)] },
      ],
      columnGap: 12,
    },
    fieldRow([
      ['Prescripteur :', val(p.medecinPrescripteur, 148), '*'],
      ['Date de prescription :', null, 64],
      ['Nb de séances prescrites :', null, 34],
    ], D),
  ];
}

function motifEtDouleur(D) {
  const sil = silhouetteSVG(140);
  const leftW = CONTENT_W - sil.width - 14;
  const left = [
    checkRow(['douleur', 'raideur', 'faiblesse', 'instabilité', 'post-op', 'post-trauma'], { label: 'Motif :', gap: 7, margin: [0, 0, 0, D.check] }),
    checkRow(['épaule', 'coude', 'poignet / main', 'hanche', 'genou', 'cheville / pied'], { label: 'Zone :', gap: 7, margin: [0, 0, 0, D.check] }),
    checkRow(['cervical', 'dorsal', 'lombaire'], { label: 'Rachis :', gap: 7, margin: [0, 0, 0, D.check] }),
    // QA-106 : bilans non articulaires
    checkRow(['neuro', 'respiratoire', 'pelvi-périnéal', 'gériatrie', 'ATM', 'autre : ………'], { label: 'Autre :', gap: 7 }),
    {
      columns: [
        { width: 'auto', stack: [checkRow(['D', 'G', 'bilatéral'], { label: 'Côté :', gap: 7 })], margin: [0, D.row + 1, 0, 0] },
        { width: '*', stack: [fieldRow([['Début / ancienneté :', null, '*']], D)] },
      ],
      columnGap: 14,
    },
    fieldRow([['Circonstances :', null, '*']], D),
    sectionTitle('Douleur', D, leftW),
    {
      columns: [
        { text: 'EVA', bold: true, width: 'auto', margin: [0, 2.5, 0, 0] },
        scale010('actuelle', D),
        scale010('max.', D),
      ],
      columnGap: 8,
      margin: [0, D.check / 2, 0, D.check / 2],
    },
    checkRow(['mécanique', 'inflammatoire', 'neuropathique (brûlure, décharge)'], { label: 'Type :', gap: 8, margin: [0, D.check / 2, 0, D.check / 2] }),
    checkRow(['à l\'effort', 'au repos', 'nocturne', 'dérouillage matinal'], { label: 'Horaire :', gap: 8, margin: [0, D.check / 2, 0, 0] }),
    fieldRow([['Aggravée par :', null, '*'], ['Soulagée par :', null, '*']], D),
  ];
  return [
    sectionTitle('Motif de consultation', D),
    {
      columns: [
        { width: leftW, stack: left },
        {
          width: sil.width,
          stack: [
            { svg: sil.svg, width: sil.width, height: sil.height },
            { text: 'Hachurer les zones douloureuses', fontSize: 8, italics: true, alignment: 'center', margin: [0, 1, 0, 0] },
          ],
        },
      ],
      columnGap: 14,
    },
  ];
}

const HALF_GAP = 16;
const HALF_W = (CONTENT_W - HALF_GAP) / 2;

function antecedentsEtDrapeaux(D) {
  const antecedents = [
    sectionTitle('Antécédents', D, HALF_W),
    checkGrid(['cardiopathie', 'HTA', 'diabète', 'ostéoporose', 'cancer', 'anticoagulants',
      'chirurgie(s)', 'traumatisme(s)', 'respiratoire', 'neurologique', 'allergies', 'tabac'], 3, D, { widths: [80, 74, '*'] }),
    fieldRow([['Traitements / autres :', null, '*']], D),
  ];
  const drapeaux = [
    sectionTitle('Drapeaux rouges', D, HALF_W, { ...check('aucun'), fontSize: D.font, bold: true }),
    checkGrid(['perte de poids inexpliquée', 'fièvre / AEG', 'douleur nocturne permanente', 'traumatisme violent',
      'déficit neurologique', 'troubles sphinctériens', 'corticothérapie prolongée', 'signes de phlébite'], 2, D, { widths: [128, '*'] }),
    { text: 'Si drapeau rouge : avis médical avant de poursuivre la prise en charge.', fontSize: 8, italics: true, margin: [0, D.row, 0, 0] },
  ];
  return [{ columns: [{ width: HALF_W, stack: antecedents }, { width: HALF_W, stack: drapeaux }], columnGap: HALF_GAP }];
}

function sideTable(title, rows, width, D) {
  const head = (t, align = 'center') => ({ text: t, bold: true, alignment: align, noWrap: true });
  const body = [[head(title, 'left'), head('D'), head('G')]];
  for (let i = 0; i < rows; i++) body.push([{ text: ' ' }, { text: ' ' }, { text: ' ' }]);
  return {
    width,
    table: { headerRows: 1, widths: ['*', 34, 34], body },
    layout: {
      hLineWidth: (i, node) => (i === 0 || i === 1 || i === node.table.body.length ? 0.8 : 0.5),
      vLineWidth: (i, node) => (i === 0 || i === node.table.widths.length ? 0.8 : 0.5),
      hLineColor: (i, node) => (i === 0 || i === 1 || i === node.table.body.length ? INK : GREY),
      vLineColor: () => GREY,
      paddingLeft: () => 3, paddingRight: () => 3,
      paddingTop: (i) => (i === 0 ? 2 : D.cell), paddingBottom: () => 1.2,
    },
  };
}

function examen(D) {
  const gap = 10;
  const w = (CONTENT_W - 2 * gap) / 3;
  return [
    sectionTitle('Examen clinique', D),
    checkRow(['œdème', 'cicatrice', 'amyotrophie', 'hématome', 'rougeur / chaleur', 'déformation', 'boiterie'],
      { label: 'Observation :', gap: 8, margin: [0, 0, 0, D.check + 1] }),
    {
      columns: [
        sideTable('Amplitudes (°)', 4, w, D),
        sideTable('Force (0 à 5)', 4, w, D),
        sideTable('Tests spécifiques', 4, w, D),
      ],
      columnGap: gap,
    },
    fieldRow([['Palpation / autres :', null, '*']], D),
  ];
}

function limitations(D) {
  return [
    sectionTitle('Limitations fonctionnelles', D),
    checkGrid(['marcher', 'escaliers', 'se lever / s\'asseoir', 'porter des charges', 's\'habiller',
      'toilette', 'dormir', 'conduire', 'travail', 'sport / loisirs'], 5, D),
    fieldRow([['Périmètre de marche :', null, 74], ['Score fonctionnel :', null, 54], ['Échelle :', null, '*']], D),
  ];
}

function objectifs(D) {
  return [
    sectionTitle('Diagnostic kinésithérapique et objectifs', D),
    fieldRow([['Diagnostic kiné :', null, '*']], D),
    fieldRow([['Objectifs :', null, '*']], D),
    fieldRow([[null, null, '*']], D),
  ];
}

function plan(D) {
  const sigW = 148;
  return [
    sectionTitle('Plan de traitement', D),
    {
      columns: [
        {
          width: '*',
          stack: [
            checkRow(['mobilisation', 'renforcement', 'étirements', 'proprioception', 'massage'], { gap: 9, margin: [0, 0, 0, D.check] }),
            checkRow(['physiothérapie', 'marche / équilibre', 'éducation / conseils', 'auto-exercices'], { gap: 9 }),
            fieldRow([['Autre technique :', null, '*']], D),
            {
              columns: [
                { width: 'auto', stack: [fieldRow([['Nb de séances :', null, 32], ['Fréquence :', null, 26], ['/ semaine']], D)] },
                { width: '*', stack: [checkRow(['cabinet', 'domicile'], { label: 'Lieu :', gap: 7 })], margin: [0, D.row + 1, 0, 0] },
              ],
              columnGap: 12,
            },
          ],
        },
        {
          width: sigW,
          table: { widths: ['*'], heights: [50], body: [[{ text: 'Signature du praticien', fontSize: 8, italics: true, color: GREY }]] },
          layout: {
            hLineWidth: () => 0.7, vLineWidth: () => 0.7, hLineColor: () => GREY, vLineColor: () => GREY,
            paddingLeft: () => 4, paddingTop: () => 3,
          },
          margin: [0, 2, 0, 0],
        },
      ],
      columnGap: 12,
    },
  ];
}

// ---------- document ----------

/**
 * Fiche papier de bilan, une page A4 portrait, noir et blanc.
 * @param {{settings?: object, patient?: object|null, date?: string|null, density?: 0|1}} args
 *   patient null -> fiche vierge (l'en-tête du cabinet est imprimé si les réglages sont renseignés) ;
 *   date (AAAA-MM-JJ) : imprimée dans « Date » et utilisée pour l'âge (sinon : âge à ce jour, date à écrire).
 *   density 1 : version plus serrée (filet de sécurité si la page débordait).
 * @returns pdfmake document definition
 */
export function buildPaperSheetDoc({ settings = {}, patient = null, date = null, density = 0 } = {}) {
  const D = DENSITY[density ? 1 : 0];
  settings = settings || {};
  const iso = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  const name = patient ? [String(patient.nom || '').toUpperCase(), patient.prenom || ''].filter(Boolean).join(' ') : '';
  const content = [
    header(settings, iso, D),
    ...identity(patient, iso, D),
    ...motifEtDouleur(D),
    ...antecedentsEtDrapeaux(D),
    ...examen(D),
    ...limitations(D),
    ...objectifs(D),
    ...plan(D),
  ];
  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: MARGINS,
    info: {
      title: patient ? `Fiche de bilan — ${clipLine(name, 80) || 'patient'}` : 'Fiche de bilan vierge',
      author: settings.praticien || settings.nomCabinet || 'KinéBilan',
      subject: 'Bilan kinésithérapique — fiche papier',
      creator: 'KinéBilan',
      producer: 'KinéBilan (pdfmake)',
    },
    content,
    // Rien n'est imprimé en pied de page : la fonction reçoit le nombre de pages (contrôle « 1 page »).
    footer: () => null,
    defaultStyle: { font: 'Roboto', fontSize: D.font, lineHeight: 1.1, color: INK },
  };
}
