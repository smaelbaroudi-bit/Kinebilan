// Validated clinical questionnaires (French versions) with official scoring rules.
// Contract: docs/ARCHITECTURE.md — Scale = { id, title, shortTitle, description, reference, items, compute }.
// Extension: `better: 'higher'|'lower'` (direction of improvement, used by indicators.js).
// compute() returns score:null whenever the official rule for a valid score is not met (complete:false).

import { scored, fr, isNum } from './helpers.js';

function collect(answers, items) {
  const a = answers || {};
  const vals = [];
  for (const it of items) if (isNum(a[it.id])) vals.push(a[it.id]);
  return vals;
}
const sum = arr => arr.reduce((s, v) => s + v, 0);
const round1 = n => Math.round(n * 10) / 10;

function incomplete(n, total, max, unit, partial, rule) {
  const p = partial !== undefined && n > 0 ? ` — somme partielle : ${fr(partial)}` : '';
  return {
    score: null, max, unit, complete: false,
    interpretation: `Incomplet : ${n}/${total} items renseignés${rule ? ` (${rule})` : ''}${p}.`,
  };
}

/** Plain sum scale: valid only when every item is answered. */
function sumCompute(items, max, interpret) {
  return answers => {
    const vals = collect(answers, items);
    if (vals.length < items.length) return incomplete(vals.length, items.length, max, 'pts', sum(vals));
    const score = round1(sum(vals));
    return { score, max, unit: 'pts', complete: true, interpretation: interpret(score, answers) };
  };
}

/** ODI / NDI style: (sum / (5 × answered)) × 100, minimum answered items required. */
function percentCompute(items, minItems, interpret) {
  return answers => {
    const vals = collect(answers, items);
    if (vals.length < minItems) {
      return incomplete(vals.length, items.length, 100, '%', undefined, `minimum ${minItems} requis`);
    }
    const score = round1((sum(vals) / (5 * vals.length)) * 100);
    const raw = vals.length === items.length ? ` (score brut ${sum(vals)}/${5 * items.length})` : '';
    return { score, max: 100, unit: '%', complete: true, interpretation: interpret(score) + raw };
  };
}

function band(score, bands) {
  for (const [limit, text] of bands) if (score <= limit) return text;
  return bands[bands.length - 1][1];
}

// ---------------------------------------------------------------------------
// Oswestry Disability Index (ODI 2.1, version française)
// ---------------------------------------------------------------------------
const ODI_ITEMS = [
  { id: 'douleur', label: '1. Intensité de la douleur', options: scored([
    [0, 'Je n\'ai pas mal en ce moment'],
    [1, 'La douleur est très légère en ce moment'],
    [2, 'La douleur est modérée en ce moment'],
    [3, 'La douleur est plutôt intense en ce moment'],
    [4, 'La douleur est très intense en ce moment'],
    [5, 'La douleur est la pire que l\'on puisse imaginer en ce moment'],
  ]) },
  { id: 'soins', label: '2. Soins personnels (se laver, s\'habiller…)', options: scored([
    [0, 'Je peux prendre soin de moi normalement sans augmenter la douleur'],
    [1, 'Je peux prendre soin de moi normalement, mais c\'est très douloureux'],
    [2, 'Cela me fait mal de prendre soin de moi, et je le fais lentement et en faisant attention'],
    [3, 'J\'ai besoin d\'aide, mais dans l\'ensemble je parviens à me débrouiller seul(e)'],
    [4, 'J\'ai besoin d\'aide tous les jours pour la plupart de ces soins'],
    [5, 'Je ne m\'habille pas, me lave avec difficulté et reste au lit'],
  ]) },
  { id: 'charges', label: '3. Manutention de charges', options: scored([
    [0, 'Je peux soulever des charges lourdes sans augmenter la douleur'],
    [1, 'Je peux soulever des charges lourdes, mais cela augmente la douleur'],
    [2, 'La douleur m\'empêche de soulever des charges lourdes à partir du sol, mais j\'y parviens si elles sont bien placées (sur une table, par exemple)'],
    [3, 'La douleur m\'empêche de soulever des charges lourdes, mais je peux soulever des charges légères ou moyennes si elles sont bien placées'],
    [4, 'Je peux seulement soulever des objets très légers'],
    [5, 'Je ne peux soulever ni transporter quoi que ce soit'],
  ]) },
  { id: 'marche', label: '4. Marche', options: scored([
    [0, 'La douleur ne limite absolument pas mes déplacements'],
    [1, 'La douleur m\'empêche de marcher plus de 1,5 km'],
    [2, 'La douleur m\'empêche de marcher plus de 500 m'],
    [3, 'La douleur m\'empêche de marcher plus de 100 m'],
    [4, 'Je ne me déplace qu\'avec une canne ou des béquilles'],
    [5, 'Je reste au lit la plupart du temps et je me traîne seulement jusqu\'aux toilettes'],
  ]) },
  { id: 'assis', label: '5. Position assise', options: scored([
    [0, 'Je peux rester assis(e) sur n\'importe quel siège aussi longtemps que je veux'],
    [1, 'Je peux rester assis(e) aussi longtemps que je veux mais seulement sur mon siège favori'],
    [2, 'La douleur m\'empêche de rester assis(e) plus d\'une heure'],
    [3, 'La douleur m\'empêche de rester assis(e) plus d\'une demi-heure'],
    [4, 'La douleur m\'empêche de rester assis(e) plus de 10 minutes'],
    [5, 'La douleur m\'empêche de rester assis(e)'],
  ]) },
  { id: 'debout', label: '6. Position debout', options: scored([
    [0, 'Je peux rester debout aussi longtemps que je veux sans augmenter la douleur'],
    [1, 'Je peux rester debout aussi longtemps que je veux, mais cela augmente la douleur'],
    [2, 'La douleur m\'empêche de rester debout plus d\'une heure'],
    [3, 'La douleur m\'empêche de rester debout plus d\'une demi-heure'],
    [4, 'La douleur m\'empêche de rester debout plus de 10 minutes'],
    [5, 'La douleur m\'empêche de rester debout'],
  ]) },
  { id: 'sommeil', label: '7. Sommeil', options: scored([
    [0, 'Mon sommeil n\'est jamais perturbé par la douleur'],
    [1, 'Mon sommeil est parfois perturbé par la douleur'],
    [2, 'À cause de la douleur, je dors moins de 6 heures'],
    [3, 'À cause de la douleur, je dors moins de 4 heures'],
    [4, 'À cause de la douleur, je dors moins de 2 heures'],
    [5, 'La douleur m\'empêche complètement de dormir'],
  ]) },
  { id: 'sexuelle', label: '8. Vie sexuelle (s\'il y a lieu)', options: scored([
    [0, 'Ma vie sexuelle est normale et n\'augmente pas la douleur'],
    [1, 'Ma vie sexuelle est normale, mais elle augmente un peu la douleur'],
    [2, 'Ma vie sexuelle est presque normale, mais elle augmente beaucoup la douleur'],
    [3, 'Ma vie sexuelle est fortement limitée par la douleur'],
    [4, 'Ma vie sexuelle est presque inexistante à cause de la douleur'],
    [5, 'La douleur m\'interdit toute vie sexuelle'],
  ]) },
  { id: 'sociale', label: '9. Vie sociale', options: scored([
    [0, 'Ma vie sociale est normale et n\'augmente pas la douleur'],
    [1, 'Ma vie sociale est normale, mais elle augmente la douleur'],
    [2, 'La douleur n\'a pas d\'effet important sur ma vie sociale, sauf pour les activités demandant plus d\'énergie (sport…)'],
    [3, 'La douleur a réduit ma vie sociale et je ne sors plus autant qu\'auparavant'],
    [4, 'La douleur a limité ma vie sociale à ce qui se passe chez moi'],
    [5, 'Je n\'ai plus de vie sociale à cause de la douleur'],
  ]) },
  { id: 'deplacements', label: '10. Déplacements', options: scored([
    [0, 'Je peux me déplacer n\'importe où sans augmenter la douleur'],
    [1, 'Je peux me déplacer n\'importe où, mais cela augmente la douleur'],
    [2, 'La douleur est pénible mais je supporte des trajets de plus de 2 heures'],
    [3, 'La douleur me limite à des trajets de moins d\'une heure'],
    [4, 'La douleur me limite aux trajets courts et indispensables, de moins de 30 minutes'],
    [5, 'La douleur m\'empêche de me déplacer, sauf pour aller voir le médecin ou me rendre à l\'hôpital'],
  ]) },
];

const odi = {
  id: 'odi',
  title: 'Oswestry Disability Index (ODI)',
  shortTitle: 'Oswestry (ODI)',
  description: 'Incapacité fonctionnelle liée à la lombalgie. Pour chaque rubrique, cocher la phrase qui décrit le mieux la situation actuelle.',
  reference: 'Fairbank & Pynsent, Spine 2000 ; version française Vogler et al., Ann Readapt Med Phys 2008.',
  better: 'lower',
  items: ODI_ITEMS,
  compute: percentCompute(ODI_ITEMS, 8, s => band(s, [
    [20, 'Incapacité minime'],
    [40, 'Incapacité modérée'],
    [60, 'Incapacité sévère'],
    [80, 'Incapacité très sévère (invalidante)'],
    [100, 'Patient alité ou majoration des symptômes'],
  ])),
};

// ---------------------------------------------------------------------------
// Neck Disability Index (NDI, version française)
// ---------------------------------------------------------------------------
const NDI_ITEMS = [
  { id: 'douleur', label: '1. Intensité de la douleur', options: scored([
    [0, 'Je n\'ai pas mal en ce moment'],
    [1, 'La douleur est très légère en ce moment'],
    [2, 'La douleur est modérée en ce moment'],
    [3, 'La douleur est assez intense en ce moment'],
    [4, 'La douleur est très intense en ce moment'],
    [5, 'La douleur est la pire que l\'on puisse imaginer en ce moment'],
  ]) },
  { id: 'soins', label: '2. Soins personnels (se laver, s\'habiller…)', options: scored([
    [0, 'Je peux m\'occuper de moi normalement sans provoquer de douleur supplémentaire'],
    [1, 'Je peux m\'occuper de moi normalement, mais cela provoque une douleur supplémentaire'],
    [2, 'M\'occuper de moi est douloureux et je le fais lentement et prudemment'],
    [3, 'J\'ai besoin d\'un peu d\'aide, mais je fais la plupart des choses moi-même'],
    [4, 'J\'ai besoin d\'aide tous les jours pour la plupart de mes soins'],
    [5, 'Je ne m\'habille pas, je me lave avec difficulté et je reste au lit'],
  ]) },
  { id: 'charges', label: '3. Soulever des charges', options: scored([
    [0, 'Je peux soulever des charges lourdes sans douleur supplémentaire'],
    [1, 'Je peux soulever des charges lourdes, mais cela provoque une douleur supplémentaire'],
    [2, 'La douleur m\'empêche de soulever des charges lourdes du sol, mais j\'y arrive si elles sont bien placées (sur une table)'],
    [3, 'La douleur m\'empêche de soulever des charges lourdes, mais je peux soulever des charges légères ou moyennes si elles sont bien placées'],
    [4, 'Je ne peux soulever que des charges très légères'],
    [5, 'Je ne peux rien soulever ni porter'],
  ]) },
  { id: 'lecture', label: '4. Lecture', options: scored([
    [0, 'Je peux lire autant que je veux sans douleur au cou'],
    [1, 'Je peux lire autant que je veux avec une légère douleur au cou'],
    [2, 'Je peux lire autant que je veux avec une douleur modérée au cou'],
    [3, 'Je ne peux pas lire autant que je veux à cause d\'une douleur modérée au cou'],
    [4, 'Je peux à peine lire à cause d\'une douleur intense au cou'],
    [5, 'Je ne peux pas lire du tout'],
  ]) },
  { id: 'cephalees', label: '5. Maux de tête', options: scored([
    [0, 'Je n\'ai aucun mal de tête'],
    [1, 'J\'ai de légers maux de tête peu fréquents'],
    [2, 'J\'ai des maux de tête modérés peu fréquents'],
    [3, 'J\'ai des maux de tête modérés fréquents'],
    [4, 'J\'ai des maux de tête intenses fréquents'],
    [5, 'J\'ai mal à la tête presque tout le temps'],
  ]) },
  { id: 'concentration', label: '6. Concentration', options: scored([
    [0, 'Je peux me concentrer pleinement sans difficulté'],
    [1, 'Je peux me concentrer pleinement avec une légère difficulté'],
    [2, 'J\'ai une certaine difficulté à me concentrer'],
    [3, 'J\'ai beaucoup de difficultés à me concentrer'],
    [4, 'J\'ai énormément de difficultés à me concentrer'],
    [5, 'Je ne peux pas me concentrer du tout'],
  ]) },
  { id: 'travail', label: '7. Travail', options: scored([
    [0, 'Je peux travailler autant que je veux'],
    [1, 'Je peux faire mon travail habituel, mais pas plus'],
    [2, 'Je peux faire la plus grande partie de mon travail habituel, mais pas plus'],
    [3, 'Je ne peux pas faire mon travail habituel'],
    [4, 'Je peux à peine travailler'],
    [5, 'Je ne peux pas travailler du tout'],
  ]) },
  { id: 'conduite', label: '8. Conduite automobile (laisser vide si non concerné)', options: scored([
    [0, 'Je peux conduire sans douleur au cou'],
    [1, 'Je peux conduire aussi longtemps que je veux avec une légère douleur au cou'],
    [2, 'Je peux conduire aussi longtemps que je veux avec une douleur modérée au cou'],
    [3, 'Je ne peux pas conduire aussi longtemps que je veux à cause d\'une douleur modérée au cou'],
    [4, 'Je peux à peine conduire à cause d\'une douleur intense au cou'],
    [5, 'Je ne peux pas conduire du tout'],
  ]) },
  { id: 'sommeil', label: '9. Sommeil', options: scored([
    [0, 'Je n\'ai aucun problème de sommeil'],
    [1, 'Mon sommeil est très légèrement perturbé (moins d\'1 h sans dormir)'],
    [2, 'Mon sommeil est légèrement perturbé (1 à 2 h sans dormir)'],
    [3, 'Mon sommeil est modérément perturbé (2 à 3 h sans dormir)'],
    [4, 'Mon sommeil est très perturbé (3 à 5 h sans dormir)'],
    [5, 'Mon sommeil est complètement perturbé (5 à 7 h sans dormir)'],
  ]) },
  { id: 'loisirs', label: '10. Loisirs', options: scored([
    [0, 'Je peux pratiquer toutes mes activités de loisir sans douleur au cou'],
    [1, 'Je peux pratiquer toutes mes activités de loisir avec une certaine douleur au cou'],
    [2, 'Je peux pratiquer la plupart, mais pas toutes mes activités de loisir, à cause de la douleur'],
    [3, 'Je ne peux pratiquer que quelques-unes de mes activités de loisir à cause de la douleur'],
    [4, 'Je peux à peine pratiquer mes activités de loisir à cause de la douleur'],
    [5, 'Je ne peux pratiquer aucune activité de loisir'],
  ]) },
];

const ndi = {
  id: 'ndi',
  title: 'Neck Disability Index (NDI)',
  shortTitle: 'NDI',
  description: 'Incapacité fonctionnelle liée à la cervicalgie. Cocher, pour chaque rubrique, la phrase qui correspond le mieux à la situation actuelle.',
  reference: 'Vernon & Mior, J Manipulative Physiol Ther 1991 ; version française Wlodyka-Demaille et al., Ann Readapt Med Phys 2002.',
  better: 'lower',
  items: NDI_ITEMS,
  compute: percentCompute(NDI_ITEMS, 8, s => band(s, [
    [8, 'Pas d\'incapacité'],
    [28, 'Incapacité légère'],
    [48, 'Incapacité modérée'],
    [68, 'Incapacité sévère'],
    [100, 'Incapacité complète'],
  ])),
};

// ---------------------------------------------------------------------------
// QuickDASH (version française)
// ---------------------------------------------------------------------------
const DIFF = scored([
  [1, 'Aucune difficulté'], [2, 'Difficulté légère'], [3, 'Difficulté moyenne'],
  [4, 'Difficulté importante'], [5, 'Impossible'],
]);
const QD_ITEMS = [
  { id: 'q1', label: '1. Ouvrir un pot neuf ou bien fermé', options: DIFF },
  { id: 'q2', label: '2. Effectuer des tâches ménagères lourdes (nettoyer les sols ou les murs)', options: DIFF },
  { id: 'q3', label: '3. Porter des sacs de provisions ou une mallette', options: DIFF },
  { id: 'q4', label: '4. Se laver le dos', options: DIFF },
  { id: 'q5', label: '5. Couper la nourriture avec un couteau', options: DIFF },
  { id: 'q6', label: '6. Activités de loisir nécessitant une certaine force ou avec des chocs au niveau de l\'épaule, du bras ou de la main (bricolage, tennis, golf…)', options: DIFF },
  { id: 'q7', label: '7. Au cours des 7 derniers jours, votre problème a-t-il gêné vos relations avec votre famille, vos amis ou vos voisins ?', options: scored([
    [1, 'Pas du tout'], [2, 'Légèrement'], [3, 'Moyennement'], [4, 'Beaucoup'], [5, 'Extrêmement'],
  ]) },
  { id: 'q8', label: '8. Au cours des 7 derniers jours, avez-vous été limité(e) dans votre travail ou vos activités quotidiennes à cause de votre problème ?', options: scored([
    [1, 'Pas du tout limité(e)'], [2, 'Légèrement limité(e)'], [3, 'Moyennement limité(e)'], [4, 'Très limité(e)'], [5, 'Incapable'],
  ]) },
  { id: 'q9', label: '9. Douleur de l\'épaule, du bras ou de la main', options: scored([
    [1, 'Aucune'], [2, 'Légère'], [3, 'Moyenne'], [4, 'Sévère'], [5, 'Extrême'],
  ]) },
  { id: 'q10', label: '10. Picotements ou fourmillements dans l\'épaule, le bras ou la main', options: scored([
    [1, 'Aucun'], [2, 'Légers'], [3, 'Moyens'], [4, 'Sévères'], [5, 'Extrêmes'],
  ]) },
  { id: 'q11', label: '11. Au cours des 7 derniers jours, avez-vous eu des difficultés à dormir à cause de la douleur de votre épaule, de votre bras ou de votre main ?', options: scored([
    [1, 'Pas du tout de difficulté'], [2, 'Difficulté légère'], [3, 'Difficulté moyenne'],
    [4, 'Difficulté importante'], [5, 'Tellement de difficulté que je ne peux pas dormir'],
  ]) },
];

const quickdash = {
  id: 'quickdash',
  title: 'QuickDASH — Incapacités du membre supérieur',
  shortTitle: 'QuickDASH',
  description: 'Capacités au cours des 7 derniers jours, quel que soit le membre utilisé. Score de 0 (aucune incapacité) à 100 (incapacité maximale).',
  reference: 'Beaton et al., J Bone Joint Surg Am 2005 ; version française Institute for Work & Health / Fayad et al. 2009.',
  better: 'lower',
  items: QD_ITEMS,
  compute(answers) {
    const vals = collect(answers, QD_ITEMS);
    if (vals.length < 10) return incomplete(vals.length, 11, 100, '%', undefined, 'au moins 10 réponses sur 11 requises');
    const score = round1(((sum(vals) / vals.length) - 1) * 25);
    return {
      score, max: 100, unit: '%', complete: true,
      interpretation: band(score, [
        [20, 'Incapacité faible'], [40, 'Incapacité modérée'], [60, 'Incapacité importante'], [100, 'Incapacité sévère'],
      ]) + ' (repères indicatifs, 0 = aucune incapacité, 100 = incapacité maximale)',
    };
  },
};

// ---------------------------------------------------------------------------
// Score de Constant-Murley (épaule) — score brut non pondéré
// ---------------------------------------------------------------------------
const CONST_ROM = scored([[0, '0–30°'], [2, '31–60°'], [4, '61–90°'], [6, '91–120°'], [8, '121–150°'], [10, '> 150°']]);
const LIMIT4 = scored([[0, 'Totalement limité(e)'], [1, 'Très limité(e)'], [2, 'Moyennement limité(e)'], [3, 'Peu limité(e)'], [4, 'Non limité(e)']]);
const forceOpts = [[0, 'Impossible / < 0,5 kg (0 pt)']];
for (let kg = 1; kg <= 12; kg++) forceOpts.push([kg * 2, `${kg} kg (${kg * 2} pts)`]);
forceOpts.push([25, '≥ 12,5 kg (25 pts)']);

const CONSTANT_ITEMS = [
  { id: 'douleur', label: 'Douleur (15 pts)', options: scored([[0, 'Sévère'], [5, 'Modérée'], [10, 'Légère'], [15, 'Aucune']]) },
  { id: 'travail', label: 'Activités quotidiennes — gêne dans le travail (4 pts)', options: LIMIT4 },
  { id: 'loisirs', label: 'Activités quotidiennes — gêne dans les loisirs / sport (4 pts)', options: LIMIT4 },
  { id: 'sommeil', label: 'Sommeil (2 pts)', options: scored([[0, 'Réveils fréquents par la douleur'], [1, 'Réveils occasionnels'], [2, 'Sommeil non perturbé']]) },
  { id: 'niveau', label: 'Niveau d\'utilisation de la main sans douleur (10 pts)', options: scored([
    [2, 'Jusqu\'à la ceinture'], [4, 'Jusqu\'à l\'appendice xiphoïde'], [6, 'Jusqu\'au cou'], [8, 'Jusqu\'au sommet de la tête'], [10, 'Au-dessus de la tête'],
  ]) },
  { id: 'flexion', label: 'Antépulsion active (10 pts)', options: CONST_ROM },
  { id: 'abduction', label: 'Abduction active (10 pts)', options: CONST_ROM },
  { id: 're', label: 'Rotation externe — position atteinte (10 pts, cumulatif)', options: scored([
    [0, 'Aucune des positions'],
    [2, 'Main derrière la tête, coude en avant'],
    [4, 'Main derrière la tête, coude en arrière'],
    [6, 'Main sur la tête, coude en avant'],
    [8, 'Main sur la tête, coude en arrière'],
    [10, 'Élévation complète du bras'],
  ]) },
  { id: 'ri', label: 'Rotation interne — dos de la main atteint (10 pts)', options: scored([
    [0, 'Face latérale de la cuisse'], [2, 'Fesse'], [4, 'Jonction lombo-sacrée'], [6, 'Taille (L3)'], [8, 'T12'], [10, 'Région interscapulaire (T7)'],
  ]) },
  { id: 'force', label: 'Force en abduction à 90° (dynamomètre, 25 pts — 1 pt par 500 g)', options: scored(forceOpts) },
];

const constant = {
  id: 'constant',
  title: 'Score de Constant-Murley',
  shortTitle: 'Constant',
  description: 'Évaluation globale de l\'épaule : douleur (15), activités (20), mobilité (40), force (25). Score brut /100, à comparer au côté sain. Le score pondéré par l\'âge et le sexe n\'est pas calculé.',
  reference: 'Constant & Murley, Clin Orthop Relat Res 1987.',
  better: 'higher',
  items: CONSTANT_ITEMS,
  compute: sumCompute(CONSTANT_ITEMS, 100, s => band(s, [
    [69.9, 'Résultat mauvais (< 70)'], [79.9, 'Résultat moyen (70–79)'], [89.9, 'Bon résultat (80–89)'], [100, 'Excellent résultat (≥ 90)'],
  ]) + ' — score brut, non pondéré par l\'âge et le sexe'),
};

// ---------------------------------------------------------------------------
// Indices algofonctionnels de Lequesne (hanche / genou)
// ---------------------------------------------------------------------------
const ADL = scored([[0, 'Facilement'], [0.5, 'Assez facilement'], [1, 'Difficilement'], [1.5, 'Très difficilement'], [2, 'Impossible']]);
const lequesneCommon = [
  { id: 'nocturne', label: 'Douleur ou gêne nocturne', options: scored([[0, 'Non'], [1, 'Seulement en bougeant ou dans certaines positions'], [2, 'Même immobile']]) },
  { id: 'derouillage', label: 'Dérouillage matinal (raideur ou douleur au lever)', options: scored([[0, 'Non ou moins d\'1 minute'], [1, 'Moins de 15 minutes'], [2, '15 minutes ou plus']]) },
  { id: 'debout', label: 'Rester debout ou piétiner 30 minutes augmente-t-il la douleur ?', options: scored([[0, 'Non'], [1, 'Oui']]) },
  { id: 'marche', label: 'Douleur à la marche', options: scored([[0, 'Non'], [1, 'Seulement après une certaine distance'], [2, 'Très rapidement et de façon croissante']]) },
];
const lequesnePerimetre = [
  { id: 'perimetre', label: 'Périmètre de marche maximal (avec douleur éventuelle)', options: scored([
    [0, 'Illimité'], [1, 'Limité mais supérieur à 1 km'], [2, 'Environ 1 km (≈ 15 min)'], [3, '500 à 900 m'],
    [4, '300 à 500 m'], [5, '100 à 300 m'], [6, 'Moins de 100 m'],
  ]) },
  { id: 'aide', label: 'Aide à la marche', options: scored([[0, 'Aucune'], [1, 'Une canne ou une béquille'], [2, 'Deux cannes ou deux béquilles']]) },
];
function lequesneInterp(s) {
  if (s === 0) return 'Pas de handicap';
  return band(s, [
    [4, 'Handicap modeste'], [7, 'Handicap moyen'], [10, 'Handicap important'], [13, 'Handicap très important'], [24, 'Handicap extrême'],
  ]);
}
const LEQ_HANCHE_ITEMS = [
  ...lequesneCommon,
  { id: 'assis', label: 'Douleur en position assise prolongée (2 h) sans se relever', options: scored([[0, 'Non'], [1, 'Oui']]) },
  ...lequesnePerimetre,
  { id: 'chaussettes', label: 'Mettre ses chaussettes par devant', options: ADL },
  { id: 'ramasser', label: 'Ramasser un objet à terre', options: ADL },
  { id: 'escalier', label: 'Monter et descendre un étage', options: ADL },
  { id: 'voiture', label: 'Sortir d\'une voiture ou d\'un fauteuil profond', options: ADL },
];
const LEQ_GENOU_ITEMS = [
  ...lequesneCommon,
  { id: 'relever', label: 'Douleur en se relevant d\'un siège sans l\'aide des bras', options: scored([[0, 'Non'], [1, 'Oui']]) },
  ...lequesnePerimetre,
  { id: 'monter', label: 'Monter un étage', options: ADL },
  { id: 'descendre', label: 'Descendre un étage', options: ADL },
  { id: 'accroupir', label: 'S\'accroupir ou se mettre à genoux', options: ADL },
  { id: 'terrain', label: 'Marcher en terrain irrégulier', options: ADL },
];
const lequesne_hanche = {
  id: 'lequesne_hanche',
  title: 'Indice algofonctionnel de Lequesne — Hanche',
  shortTitle: 'Lequesne hanche',
  description: 'Coxopathie : douleur, périmètre de marche et activités quotidiennes. Score de 0 à 24.',
  reference: 'Lequesne et al., Scand J Rheumatol 1987.',
  better: 'lower',
  items: LEQ_HANCHE_ITEMS,
  compute: sumCompute(LEQ_HANCHE_ITEMS, 24, lequesneInterp),
};
const lequesne_genou = {
  id: 'lequesne_genou',
  title: 'Indice algofonctionnel de Lequesne — Genou',
  shortTitle: 'Lequesne genou',
  description: 'Gonopathie : douleur, périmètre de marche et activités quotidiennes. Score de 0 à 24.',
  reference: 'Lequesne et al., Scand J Rheumatol 1987.',
  better: 'lower',
  items: LEQ_GENOU_ITEMS,
  compute: sumCompute(LEQ_GENOU_ITEMS, 24, lequesneInterp),
};

// ---------------------------------------------------------------------------
// Score de Lysholm (genou)
// ---------------------------------------------------------------------------
const LYSHOLM_ITEMS = [
  { id: 'boiterie', label: 'Boiterie (5 pts)', options: scored([[5, 'Aucune'], [3, 'Légère ou intermittente'], [0, 'Sévère et constante']]) },
  { id: 'appui', label: 'Appui (5 pts)', options: scored([[5, 'Aucune aide'], [2, 'Canne ou béquille'], [0, 'Appui impossible']]) },
  { id: 'blocage', label: 'Blocage (15 pts)', options: scored([
    [15, 'Aucun blocage ni sensation d\'accrochage'], [10, 'Sensation d\'accrochage sans blocage'],
    [6, 'Blocage occasionnel'], [2, 'Blocage fréquent'], [0, 'Genou bloqué à l\'examen'],
  ]) },
  { id: 'instabilite', label: 'Instabilité (25 pts)', options: scored([
    [25, 'Jamais de dérobement'], [20, 'Rarement, lors d\'activités sportives ou d\'efforts importants'],
    [15, 'Fréquemment lors d\'activités sportives ou d\'efforts importants (ou incapable d\'y participer)'],
    [10, 'Occasionnellement lors des activités quotidiennes'], [5, 'Souvent lors des activités quotidiennes'], [0, 'À chaque pas'],
  ]) },
  { id: 'douleur', label: 'Douleur (25 pts)', options: scored([
    [25, 'Aucune'], [20, 'Inconstante et légère lors d\'efforts importants'], [15, 'Marquée lors d\'efforts importants'],
    [10, 'Marquée pendant ou après une marche de plus de 2 km'], [5, 'Marquée pendant ou après une marche de moins de 2 km'], [0, 'Constante'],
  ]) },
  { id: 'gonflement', label: 'Gonflement (10 pts)', options: scored([
    [10, 'Aucun'], [6, 'Lors d\'efforts importants'], [2, 'Lors d\'efforts ordinaires'], [0, 'Constant'],
  ]) },
  { id: 'escaliers', label: 'Montée des escaliers (10 pts)', options: scored([
    [10, 'Aucun problème'], [6, 'Légère gêne'], [2, 'Une marche à la fois'], [0, 'Impossible'],
  ]) },
  { id: 'accroupissement', label: 'Accroupissement (5 pts)', options: scored([
    [5, 'Aucun problème'], [4, 'Légère gêne'], [2, 'Pas au-delà de 90° de flexion'], [0, 'Impossible'],
  ]) },
];
const lysholm = {
  id: 'lysholm',
  title: 'Score de Lysholm',
  shortTitle: 'Lysholm',
  description: 'Symptômes et fonction du genou (lésions ligamentaires et méniscales). Score de 0 à 100.',
  reference: 'Lysholm & Gillquist, Am J Sports Med 1982 ; révision Tegner & Lysholm 1985.',
  better: 'higher',
  items: LYSHOLM_ITEMS,
  compute: sumCompute(LYSHOLM_ITEMS, 100, s => band(s, [
    [64, 'Résultat mauvais'], [83, 'Résultat moyen'], [94, 'Bon résultat'], [100, 'Excellent résultat'],
  ])),
};

// ---------------------------------------------------------------------------
// Cumberland Ankle Instability Tool (CAIT)
// ---------------------------------------------------------------------------
const CAIT_ITEMS = [
  { id: 'c1', label: '1. J\'ai mal à la cheville', options: scored([
    [5, 'Jamais'], [4, 'Pendant le sport'], [3, 'En courant sur un terrain irrégulier'], [2, 'En courant sur un terrain plat'],
    [1, 'En marchant sur un terrain irrégulier'], [0, 'En marchant sur un terrain plat'],
  ]) },
  { id: 'c2', label: '2. Ma cheville est instable', options: scored([
    [4, 'Jamais'], [3, 'Parfois pendant le sport (pas à chaque fois)'], [2, 'Souvent pendant le sport (à chaque fois)'],
    [1, 'Parfois pendant les activités quotidiennes'], [0, 'Souvent pendant les activités quotidiennes'],
  ]) },
  { id: 'c3', label: '3. Quand je fais des virages serrés, ma cheville est instable', options: scored([
    [3, 'Jamais'], [2, 'Parfois en courant'], [1, 'Souvent en courant'], [0, 'En marchant'],
  ]) },
  { id: 'c4', label: '4. Quand je descends les escaliers, ma cheville est instable', options: scored([
    [3, 'Jamais'], [2, 'Si je descends vite'], [1, 'Occasionnellement'], [0, 'Toujours'],
  ]) },
  { id: 'c5', label: '5. Ma cheville est instable quand je me tiens sur une jambe', options: scored([
    [2, 'Jamais'], [1, 'Sur la pointe du pied'], [0, 'Pied à plat'],
  ]) },
  { id: 'c6', label: '6. Ma cheville est instable quand…', options: scored([
    [3, 'Jamais'], [2, 'Je sautille d\'un côté à l\'autre'], [1, 'Je sautille sur place'], [0, 'Je saute'],
  ]) },
  { id: 'c7', label: '7. Ma cheville est instable quand…', options: scored([
    [4, 'Jamais'], [3, 'Je cours sur un terrain irrégulier'], [2, 'Je trottine sur un terrain irrégulier'],
    [1, 'Je marche sur un terrain irrégulier'], [0, 'Je marche sur un terrain plat'],
  ]) },
  { id: 'c8', label: '8. Habituellement, quand ma cheville commence à se tordre, je peux l\'arrêter (jamais d\'entorse : coter « Immédiatement »)', options: scored([
    [3, 'Immédiatement'], [2, 'Souvent'], [1, 'Parfois'], [0, 'Jamais'],
  ]) },
  { id: 'c9', label: '9. Après une torsion habituelle de ma cheville, elle redevient « normale » (jamais d\'entorse : coter « Presque immédiatement »)', options: scored([
    [3, 'Presque immédiatement'], [2, 'En moins d\'une journée'], [1, 'En 1 à 2 jours'], [0, 'En plus de 2 jours'],
  ]) },
];
const cait = {
  id: 'cait',
  title: 'Cumberland Ankle Instability Tool (CAIT)',
  shortTitle: 'CAIT',
  description: 'Instabilité fonctionnelle de la cheville concernée. Score de 0 à 30 (30 = cheville stable).',
  reference: 'Hiller et al., Arch Phys Med Rehabil 2006 ; version française CAIT-F (Geerinck et al. 2020).',
  better: 'higher',
  items: CAIT_ITEMS,
  compute: sumCompute(CAIT_ITEMS, 30, s => (s <= 25
    ? 'En faveur d\'une instabilité chronique de cheville (seuil ≤ 25)'
    : 'Pas d\'instabilité fonctionnelle significative (> 25)')),
};

// ---------------------------------------------------------------------------
// Tinetti — Performance Oriented Mobility Assessment (POMA)
// ---------------------------------------------------------------------------
const TINETTI_BAL = [
  { id: 'e1', label: 'Équilibre — 1. Équilibre en position assise', options: scored([[0, 'S\'incline ou glisse sur la chaise'], [1, 'Stable, sûr']]) },
  { id: 'e2', label: 'Équilibre — 2. Se lever de la chaise', options: scored([[0, 'Incapable sans aide'], [1, 'Capable mais utilise les bras'], [2, 'Capable sans utiliser les bras']]) },
  { id: 'e3', label: 'Équilibre — 3. Tentatives pour se lever', options: scored([[0, 'Incapable sans aide'], [1, 'Capable mais nécessite plus d\'une tentative'], [2, 'Capable en une seule tentative']]) },
  { id: 'e4', label: 'Équilibre — 4. Équilibre immédiat debout (5 premières secondes)', options: scored([[0, 'Instable (titube, bouge les pieds, oscillations du tronc)'], [1, 'Stable avec aide technique ou appui'], [2, 'Stable sans aide']]) },
  { id: 'e5', label: 'Équilibre — 5. Équilibre debout', options: scored([[0, 'Instable'], [1, 'Stable avec polygone élargi (talons > 10 cm) ou aide'], [2, 'Stable, polygone étroit, sans aide']]) },
  { id: 'e6', label: 'Équilibre — 6. Poussée sternale (pieds rapprochés, 3 poussées légères)', options: scored([[0, 'Commence à tomber'], [1, 'Vacille, s\'agrippe, mais se rattrape'], [2, 'Stable']]) },
  { id: 'e7', label: 'Équilibre — 7. Yeux fermés (même position)', options: scored([[0, 'Instable'], [1, 'Stable']]) },
  { id: 'e8a', label: 'Équilibre — 8a. Tour complet sur soi (360°) : pas', options: scored([[0, 'Pas discontinus'], [1, 'Pas continus']]) },
  { id: 'e8b', label: 'Équilibre — 8b. Tour complet sur soi (360°) : stabilité', options: scored([[0, 'Instable (s\'agrippe, titube)'], [1, 'Stable']]) },
  { id: 'e9', label: 'Équilibre — 9. S\'asseoir', options: scored([[0, 'Hésitant, distance mal évaluée, se laisse tomber'], [1, 'Utilise les bras ou mouvement peu fluide'], [2, 'Sûr, mouvement fluide']]) },
];
const TINETTI_GAIT = [
  { id: 'm10', label: 'Marche — 10. Initiation de la marche (immédiatement après l\'ordre)', options: scored([[0, 'Hésitations ou plusieurs essais'], [1, 'Sans hésitation']]) },
  { id: 'm11a', label: 'Marche — 11a. Pas du pied droit : dépasse le pied gauche', options: scored([[0, 'Non'], [1, 'Oui']]) },
  { id: 'm11b', label: 'Marche — 11b. Pas du pied droit : le pied quitte complètement le sol', options: scored([[0, 'Non'], [1, 'Oui']]) },
  { id: 'm11c', label: 'Marche — 11c. Pas du pied gauche : dépasse le pied droit', options: scored([[0, 'Non'], [1, 'Oui']]) },
  { id: 'm11d', label: 'Marche — 11d. Pas du pied gauche : le pied quitte complètement le sol', options: scored([[0, 'Non'], [1, 'Oui']]) },
  { id: 'm12', label: 'Marche — 12. Symétrie des pas', options: scored([[0, 'Longueurs des pas droit et gauche inégales'], [1, 'Pas droit et gauche égaux']]) },
  { id: 'm13', label: 'Marche — 13. Continuité des pas', options: scored([[0, 'Arrêts ou discontinuité des pas'], [1, 'Pas continus']]) },
  { id: 'm14', label: 'Marche — 14. Trajectoire (sur environ 3 m)', options: scored([[0, 'Déviation marquée'], [1, 'Déviation légère ou modérée, ou utilise une aide'], [2, 'Marche droit sans aide']]) },
  { id: 'm15', label: 'Marche — 15. Tronc', options: scored([[0, 'Balancement marqué ou utilise une aide'], [1, 'Sans balancement mais fléchit genoux ou dos, ou écarte les bras'], [2, 'Sans balancement, sans flexion, sans aide']]) },
  { id: 'm16', label: 'Marche — 16. Écartement des talons', options: scored([[0, 'Talons séparés'], [1, 'Talons se touchant presque pendant la marche']]) },
];
const TINETTI_ITEMS = [...TINETTI_BAL, ...TINETTI_GAIT];
const tinetti = {
  id: 'tinetti',
  title: 'Test de Tinetti (POMA) — Équilibre et marche',
  shortTitle: 'Tinetti',
  description: 'Évaluation de l\'équilibre (/16) et de la marche (/12) chez la personne âgée. Score total /28.',
  reference: 'Tinetti, J Am Geriatr Soc 1986.',
  better: 'higher',
  items: TINETTI_ITEMS,
  compute(answers) {
    const bal = collect(answers, TINETTI_BAL);
    const gait = collect(answers, TINETTI_GAIT);
    const n = bal.length + gait.length;
    if (n < TINETTI_ITEMS.length) return incomplete(n, TINETTI_ITEMS.length, 28, 'pts', sum(bal) + sum(gait));
    const score = sum(bal) + sum(gait);
    const risk = score < 20 ? 'Risque de chute élevé' : score <= 23 ? 'Risque de chute modéré' : 'Risque de chute faible';
    return {
      score, max: 28, unit: 'pts', complete: true,
      interpretation: `${risk} (équilibre ${sum(bal)}/16, marche ${sum(gait)}/12)`,
    };
  },
};

// ---------------------------------------------------------------------------
// Échelle d'équilibre de Berg (BBS)
// ---------------------------------------------------------------------------
const BERG_ITEMS = [
  { id: 'b1', label: '1. Passage de la position assise à la position debout', options: scored([
    [4, 'Se lève sans utiliser les mains et se stabilise seul'], [3, 'Se lève seul en s\'aidant des mains'],
    [2, 'Se lève en s\'aidant des mains après plusieurs essais'], [1, 'A besoin d\'une aide minimale pour se lever ou se stabiliser'],
    [0, 'A besoin d\'une aide modérée ou maximale pour se lever'],
  ]) },
  { id: 'b2', label: '2. Station debout sans appui (2 min)', options: scored([
    [4, 'Tient debout 2 min en sécurité'], [3, 'Tient debout 2 min sous surveillance'], [2, 'Tient debout 30 s sans appui'],
    [1, 'A besoin de plusieurs essais pour tenir 30 s sans appui'], [0, 'Incapable de tenir 30 s sans aide'],
  ]) },
  { id: 'b3', label: '3. Station assise sans dossier, pieds au sol (2 min)', options: scored([
    [4, 'Reste assis 2 min en sécurité'], [3, 'Reste assis 2 min sous surveillance'], [2, 'Reste assis 30 s'],
    [1, 'Reste assis 10 s'], [0, 'Incapable de rester assis 10 s sans appui'],
  ]) },
  { id: 'b4', label: '4. Passage de la position debout à la position assise', options: scored([
    [4, 'S\'assoit en sécurité avec une aide minime des mains'], [3, 'Contrôle la descente à l\'aide des mains'],
    [2, 'Utilise l\'arrière des jambes contre la chaise pour contrôler la descente'], [1, 'S\'assoit seul mais descente non contrôlée'],
    [0, 'A besoin d\'aide pour s\'asseoir'],
  ]) },
  { id: 'b5', label: '5. Transferts (chaise avec et sans accoudoirs)', options: scored([
    [4, 'Transfert en sécurité avec une utilisation minime des mains'], [3, 'Transfert en sécurité, utilisation indispensable des mains'],
    [2, 'Transfert avec consignes verbales et/ou surveillance'], [1, 'A besoin d\'une personne pour l\'aider'],
    [0, 'A besoin de deux personnes ou d\'une surveillance pour être en sécurité'],
  ]) },
  { id: 'b6', label: '6. Station debout yeux fermés (10 s)', options: scored([
    [4, 'Tient 10 s en sécurité'], [3, 'Tient 10 s sous surveillance'], [2, 'Tient 3 s'],
    [1, 'Ne garde pas les yeux fermés 3 s mais reste stable'], [0, 'A besoin d\'aide pour ne pas tomber'],
  ]) },
  { id: 'b7', label: '7. Station debout pieds joints (1 min)', options: scored([
    [4, 'Joint les pieds seul et tient 1 min en sécurité'], [3, 'Joint les pieds seul et tient 1 min sous surveillance'],
    [2, 'Joint les pieds seul mais ne tient pas 30 s'], [1, 'A besoin d\'aide pour prendre la position, tient 15 s'],
    [0, 'A besoin d\'aide pour prendre la position et ne tient pas 15 s'],
  ]) },
  { id: 'b8', label: '8. Atteinte vers l\'avant, bras tendu', options: scored([
    [4, 'Atteint plus de 25 cm en sécurité'], [3, 'Atteint plus de 12,5 cm'], [2, 'Atteint plus de 5 cm'],
    [1, 'Se penche en avant mais nécessite une surveillance'], [0, 'Perd l\'équilibre ou a besoin d\'un soutien externe'],
  ]) },
  { id: 'b9', label: '9. Ramasser un objet au sol depuis la station debout', options: scored([
    [4, 'Ramasse l\'objet facilement et en sécurité'], [3, 'Ramasse l\'objet sous surveillance'],
    [2, 'Ne ramasse pas l\'objet, s\'arrête à 2–5 cm et garde l\'équilibre seul'],
    [1, 'Ne ramasse pas l\'objet et nécessite une surveillance pendant l\'essai'],
    [0, 'Incapable d\'essayer ou a besoin d\'aide pour ne pas tomber'],
  ]) },
  { id: 'b10', label: '10. Se retourner pour regarder par-dessus les épaules gauche et droite', options: scored([
    [4, 'Regarde derrière des deux côtés avec un bon transfert du poids'], [3, 'Regarde derrière d\'un seul côté, transfert moindre de l\'autre'],
    [2, 'Se tourne seulement de profil mais garde l\'équilibre'], [1, 'A besoin d\'une surveillance pour se tourner'],
    [0, 'A besoin d\'aide pour ne pas perdre l\'équilibre ou tomber'],
  ]) },
  { id: 'b11', label: '11. Faire un tour complet sur soi-même (360°)', options: scored([
    [4, 'Tour complet en sécurité en 4 s ou moins de chaque côté'], [3, 'Tour complet en 4 s ou moins d\'un seul côté'],
    [2, 'Tour complet en sécurité mais lentement'], [1, 'A besoin d\'une surveillance rapprochée ou de consignes verbales'],
    [0, 'A besoin d\'aide pendant le tour'],
  ]) },
  { id: 'b12', label: '12. Poser alternativement les pieds sur une marche, sans appui', options: scored([
    [4, 'Seul et en sécurité, 8 posers en 20 s'], [3, 'Seul, 8 posers en plus de 20 s'],
    [2, '4 posers sans aide, sous surveillance'], [1, 'Plus de 2 posers avec une aide minime'],
    [0, 'A besoin d\'aide pour ne pas tomber ou incapable d\'essayer'],
  ]) },
  { id: 'b13', label: '13. Station debout, un pied devant l\'autre (30 s)', options: scored([
    [4, 'Place seul les pieds en tandem et tient 30 s'], [3, 'Place seul un pied en avant de l\'autre (décalé) et tient 30 s'],
    [2, 'Fait seul un petit pas et tient 30 s'], [1, 'A besoin d\'aide pour faire le pas mais tient 15 s'],
    [0, 'Perd l\'équilibre en faisant le pas ou en se tenant debout'],
  ]) },
  { id: 'b14', label: '14. Station unipodale', options: scored([
    [4, 'Lève la jambe seul et tient plus de 10 s'], [3, 'Lève la jambe seul et tient 5 à 10 s'],
    [2, 'Lève la jambe seul et tient 3 s ou plus'], [1, 'Essaie de lever la jambe, ne tient pas 3 s mais reste debout seul'],
    [0, 'Incapable d\'essayer ou a besoin d\'aide pour ne pas tomber'],
  ]) },
];
const berg = {
  id: 'berg',
  title: 'Échelle d\'équilibre de Berg (BBS)',
  shortTitle: 'Berg',
  description: '14 épreuves d\'équilibre statique et dynamique cotées de 0 à 4. Score total /56.',
  reference: 'Berg et al., Physiother Can 1989 ; Can J Public Health 1992.',
  better: 'higher',
  items: BERG_ITEMS,
  compute: sumCompute(BERG_ITEMS, 56, s => {
    const level = s <= 20 ? 'Équilibre très altéré (déplacements en fauteuil)'
      : s <= 40 ? 'Marche avec aide'
        : 'Autonomie à la marche';
    const fall = s < 45 ? ' — risque de chute augmenté (< 45)' : '';
    return level + fall;
  }),
};

// ---------------------------------------------------------------------------
// Short FES-I (peur de tomber)
// ---------------------------------------------------------------------------
const WORRY = scored([[1, 'Pas du tout inquiet(e)'], [2, 'Un peu inquiet(e)'], [3, 'Assez inquiet(e)'], [4, 'Très inquiet(e)']]);
const FES_ITEMS = [
  { id: 'f1', label: 'S\'habiller ou se déshabiller', options: WORRY },
  { id: 'f2', label: 'Prendre un bain ou une douche', options: WORRY },
  { id: 'f3', label: 'S\'asseoir sur une chaise ou se lever d\'une chaise', options: WORRY },
  { id: 'f4', label: 'Monter ou descendre des escaliers', options: WORRY },
  { id: 'f5', label: 'Attraper quelque chose au-dessus de sa tête ou par terre', options: WORRY },
  { id: 'f6', label: 'Monter ou descendre une pente', options: WORRY },
  { id: 'f7', label: 'Sortir dans un lieu social (réunion de famille, repas, activité associative…)', options: WORRY },
];
const fes_i_court = {
  id: 'fes_i_court',
  title: 'Short FES-I — Inquiétude de tomber',
  shortTitle: 'Short FES-I',
  description: 'À quel point êtes-vous inquiet(e) de tomber en réalisant chacune de ces activités ? Score de 7 à 28.',
  reference: 'Kempen et al., Age Ageing 2008 ; version française validée.',
  better: 'lower',
  items: FES_ITEMS,
  compute: sumCompute(FES_ITEMS, 28, s => (s <= 8 ? 'Inquiétude faible' : s <= 13 ? 'Inquiétude modérée' : 'Inquiétude élevée')),
};


// ---------------------------------------------------------------------------
// ICIQ-UI Short Form (incontinence urinaire) — items 3 à 5 scorés (0–21)
// La question 6 (circonstances des fuites, non scorée) est un champ checkboxes du module.
// ---------------------------------------------------------------------------
const ICIQ_ITEMS = [
  { id: 'frequence', label: 'À quelle fréquence avez-vous des fuites urinaires ?', options: scored([
    [0, 'Jamais'], [1, 'Environ une fois par semaine au maximum'], [2, 'Deux à trois fois par semaine'],
    [3, 'Environ une fois par jour'], [4, 'Plusieurs fois par jour'], [5, 'Tout le temps'],
  ]) },
  { id: 'quantite', label: 'Quelle est la quantité de vos fuites urinaires habituelles (avec ou sans protection) ?', options: scored([
    [0, 'Nulle'], [2, 'Une petite quantité'], [4, 'Une quantité moyenne'], [6, 'Une grande quantité'],
  ]) },
  { id: 'retentissement', label: 'Dans l\'ensemble, à quel point vos fuites urinaires vous dérangent-elles dans votre vie de tous les jours ? (0 = pas du tout, 10 = énormément)',
    options: Array.from({ length: 11 }, (_, i) => ({ value: i, label: i === 0 ? '0 — Pas du tout' : i === 10 ? '10 — Énormément' : String(i) })) },
];
const iciq_ui_sf = {
  id: 'iciq_ui_sf',
  title: 'ICIQ-UI Short Form — Incontinence urinaire',
  shortTitle: 'ICIQ-UI SF',
  description: 'Fréquence, quantité et retentissement des fuites urinaires au cours des 4 dernières semaines. Score de 0 à 21.',
  reference: 'Avery et al., Neurourol Urodyn 2004 ; version française Hajebrahimi / validation française 2006.',
  better: 'lower',
  items: ICIQ_ITEMS,
  compute: sumCompute(ICIQ_ITEMS, 21, s => (s === 0 ? 'Pas d\'incontinence rapportée'
    : s <= 5 ? 'Incontinence légère' : s <= 12 ? 'Incontinence modérée' : s <= 18 ? 'Incontinence sévère' : 'Incontinence très sévère')),
};

export const SCALES = {
  odi, ndi, quickdash, constant, lequesne_hanche, lequesne_genou, lysholm, cait, tinetti, berg, fes_i_court, iciq_ui_sf,
};
