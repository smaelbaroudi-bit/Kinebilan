// Régénère les exemples de fiche papier (données FICTIVES) :
//   docs/exemple-fiche-papier-vierge.pdf et docs/exemple-fiche-papier-preremplie.pdf
// Usage : node tools/gen-exemples-fiche-papier.mjs   (rendu pdfmake réel sous Node, polices embarquées)
import { writeFileSync } from 'node:fs';
import { buildPaperSheetDoc } from '../js/pdf/fiche-papier.js';
import { renderPdfNode } from '../tests/pdfmake-node.mjs';

const settings = {
  nomCabinet: 'Cabinet de kinésithérapie des Tilleuls', praticien: 'Camille Martin', titre: 'Masseur-kinésithérapeute D.E.',
  adresse: '12 rue des Lilas', codePostal: '00000', ville: 'Exempleville', telephone: '00 00 00 00 00', email: 'contact@exemple.invalid',
};
const patient = {
  nom: 'Exemple', prenom: 'Jeanne', dateNaissance: '1958-04-12', sexe: 'F', telephone: '00 00 00 00 00',
  profession: 'Enseignante retraitée', medecinPrescripteur: 'Dr Fictif',
};
const out = [
  ['exemple-fiche-papier-vierge.pdf', { settings: {} }],
  ['exemple-fiche-papier-preremplie.pdf', { settings, patient, date: '2026-12-05' }],
];
for (const [file, args] of out) {
  const { buffer, pages } = await renderPdfNode(buildPaperSheetDoc(args));
  if (pages !== 1) throw new Error(`${file} : ${pages} pages`);
  writeFileSync(new URL(`../docs/${file}`, import.meta.url), buffer);
  console.log(`docs/${file} : ${pages} page, ${Math.round(buffer.length / 1024)} Ko`);
}
