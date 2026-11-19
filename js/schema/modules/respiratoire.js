import { opts, fr, isNum, bilanValue } from '../helpers.js';

const CONST_SECTION = 'respiratoire_constantes';

// Distance théorique au test de marche de 6 min — Enright & Sherrill, Am J Respir Crit Care Med 1998 (40–80 ans).
function enright(ctx) {
  const age = ctx?.ageAns;
  const sex = ctx?.patient?.sexe;
  const h = bilanValue(ctx, CONST_SECTION, 'taille');
  const w = bilanValue(ctx, CONST_SECTION, 'poids');
  if (!isNum(age) || !isNum(h) || !isNum(w) || (sex !== 'M' && sex !== 'F')) return null;
  return sex === 'M'
    ? { pred: 7.57 * h - 5.02 * age - 1.76 * w - 309, lln: 153 }
    : { pred: 2.11 * h - 2.29 * w - 5.78 * age + 667, lln: 139 };
}

function interpret6mwt(v, ctx) {
  const e = enright(ctx);
  let s = v < 350 ? 'Distance < 350 m : capacité fonctionnelle altérée, pronostic péjoratif dans la BPCO' : 'Distance ≥ 350 m';
  if (e) {
    const pct = Math.round((v / e.pred) * 100);
    s += ` — théorique (Enright) ≈ ${Math.round(e.pred)} m, soit ${pct} %`;
    s += v < e.pred - e.lln ? ' : en dessous de la limite inférieure de la normale' : ' : dans les normes';
    if (ctx.ageAns < 40 || ctx.ageAns > 80) s += ' (équation validée de 40 à 80 ans)';
  } else {
    s += ' — renseigner âge, sexe, taille et poids pour la valeur théorique';
  }
  return s;
}

const spo2 = v => (v < 88 ? 'Hypoxémie sévère (< 88 %)' : v < 90 ? 'Hypoxémie (< 90 %)' : v < 95 ? 'Saturation diminuée (90–94 %)' : 'Saturation normale (≥ 95 %)');

export default {
  id: 'respiratoire',
  title: 'Respiratoire',
  category: 'Respiratoire',
  sections: [
    {
      id: 'respiratoire_constantes',
      title: 'Respiratoire — Paramètres de repos',
      fields: [
        { id: 'pathologie', type: 'textarea', label: 'Pathologie respiratoire, EFR, tabagisme (PA), exacerbations', rows: 2 },
        { id: 'taille', type: 'number', label: 'Taille', unit: 'cm', min: 50, max: 230, step: 1 },
        { id: 'poids', type: 'number', label: 'Poids', unit: 'kg', min: 2, max: 300, step: 0.5,
          interpret: (v, ctx) => {
            const h = bilanValue(ctx, CONST_SECTION, 'taille');
            if (!isNum(h) || h <= 0) return '';
            const imc = v / (h / 100) ** 2;
            const cls = imc < 18.5 ? 'insuffisance pondérale' : imc < 25 ? 'corpulence normale' : imc < 30 ? 'surpoids' : 'obésité';
            return `IMC ${fr(imc)} kg/m² (${cls})`;
          } },
        { id: 'fr', type: 'number', label: 'Fréquence respiratoire', unit: 'c/min', min: 0, max: 80, step: 1, better: 'lower',
          interpret: v => (v < 12 ? 'Bradypnée (< 12/min)' : v <= 20 ? 'Normale (12–20/min)' : v <= 25 ? 'Polypnée modérée' : 'Polypnée marquée (> 25/min) : signe de gravité') },
        { id: 'spo2_repos', type: 'number', label: 'SpO2 au repos', unit: '%', min: 50, max: 100, step: 1, better: 'higher', interpret: spo2 },
        { id: 'fc_repos', type: 'number', label: 'Fréquence cardiaque au repos', unit: 'bpm', min: 20, max: 250, step: 1,
          interpret: v => (v < 50 ? 'Bradycardie' : v <= 100 ? 'Normale (50–100 bpm)' : 'Tachycardie (> 100 bpm)') },
        { id: 'oxygene', type: 'bool', label: 'Oxygénothérapie' },
        { id: 'o2_debit', type: 'number', label: 'Débit d\'O2', unit: 'L/min', min: 0, max: 15, step: 0.5, showIf: { field: 'oxygene', equals: true } },
        { id: 'ventilation', type: 'text', label: 'Ventilation non invasive / appareillage', showIf: { field: 'oxygene', equals: true } },
      ],
    },
    {
      id: 'respiratoire_dyspnee',
      title: 'Respiratoire — Dyspnée et examen clinique',
      fields: [
        { id: 'mmrc', type: 'radio', label: 'Dyspnée — échelle mMRC', options: opts([
          ['0', '0 — Dyspnée pour un effort soutenu uniquement'],
          ['1', '1 — Dyspnée en marchant rapidement ou en montant une légère pente'],
          ['2', '2 — Marche plus lentement que les personnes de son âge ou doit s\'arrêter en marchant à son pas sur terrain plat'],
          ['3', '3 — Doit s\'arrêter pour respirer après environ 100 m ou quelques minutes de marche'],
          ['4', '4 — Trop essoufflé(e) pour quitter la maison, ou essoufflé(e) en s\'habillant'],
        ]) },
        { id: 'borg_repos', type: 'number', label: 'Dyspnée au repos (Borg modifiée CR10)', unit: '/10', min: 0, max: 10, step: 0.5, better: 'lower' },
        { id: 'morphologie', type: 'textarea', label: 'Morphologie thoracique, mode ventilatoire, signes de lutte (tirage, balancement)', rows: 2 },
        { id: 'ampliation', type: 'number', label: 'Ampliation thoracique (périmètre xiphoïdien inspiration – expiration)', unit: 'cm', min: 0, max: 20, step: 0.5, better: 'higher' },
        { id: 'auscultation', type: 'checkboxes', label: 'Auscultation', options: opts([
          ['normale', 'Murmure vésiculaire normal'], ['diminue', 'Murmure vésiculaire diminué'], ['crepitants', 'Crépitants'],
          ['sibilants', 'Sibilants'], ['ronchi', 'Ronchi (encombrement)'], ['souffle', 'Souffle'],
        ]) },
        { id: 'auscultation_desc', type: 'textarea', label: 'Localisation des bruits', rows: 2 },
        { id: 'toux', type: 'radio', label: 'Toux', options: opts([['absente', 'Absente'], ['efficace', 'Efficace'], ['peu_efficace', 'Peu efficace'], ['inefficace', 'Inefficace']]) },
        { id: 'encombrement', type: 'select', label: 'Encombrement bronchique', options: opts([
          ['', '—'], ['absent', 'Absent'], ['leger', 'Léger'], ['modere', 'Modéré'], ['important', 'Important'],
        ]) },
        { id: 'expectorations', type: 'text', label: 'Expectorations (aspect, couleur, quantité)' },
        { id: 'dep', type: 'measure', label: 'Débit expiratoire de pointe (DEP)', unit: 'L/min', min: 0, max: 900, step: 10, better: 'higher' },
        { id: 'dep_theorique', type: 'number', label: 'DEP théorique ou meilleure valeur personnelle', unit: 'L/min', min: 0, max: 900, step: 10 },
      ],
    },
    {
      id: 'respiratoire_6mwt',
      title: 'Respiratoire — Test de marche de 6 minutes',
      fields: [
        { id: 'info', type: 'info', text: 'Couloir de 30 m, consignes standardisées (ATS 2002). Arrêter si SpO2 < 85 %, douleur thoracique, dyspnée intolérable.' },
        { id: 'distance', type: 'measure', label: 'Distance parcourue', unit: 'm', min: 0, max: 1000, step: 1, better: 'higher', interpret: interpret6mwt },
        { id: 'spo2_debut', type: 'number', label: 'SpO2 au départ', unit: '%', min: 50, max: 100, step: 1 },
        { id: 'spo2_min', type: 'number', label: 'SpO2 minimale', unit: '%', min: 50, max: 100, step: 1, better: 'higher',
          interpret: v => (v < 88 ? 'Désaturation significative à l\'effort (< 88 %)' : v < 90 ? 'Désaturation (< 90 %)' : 'Pas de désaturation significative') },
        { id: 'fc_max', type: 'number', label: 'FC maximale', unit: 'bpm', min: 20, max: 250, step: 1 },
        { id: 'borg_fin', type: 'number', label: 'Dyspnée en fin de test (Borg CR10)', unit: '/10', min: 0, max: 10, step: 0.5, better: 'lower' },
        { id: 'borg_jambes', type: 'number', label: 'Fatigue des membres inférieurs en fin de test (Borg CR10)', unit: '/10', min: 0, max: 10, step: 0.5, better: 'lower' },
        { id: 'arrets', type: 'number', label: 'Nombre d\'arrêts', min: 0, max: 20, step: 1, better: 'lower' },
        { id: 'o2_test', type: 'text', label: 'Oxygène pendant le test (débit)' },
      ],
    },
  ],
};
