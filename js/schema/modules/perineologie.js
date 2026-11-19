import { opts } from '../helpers.js';

const OXFORD = [{ value: '', label: '—' }, ...opts([
  ['0', '0 — Aucune contraction'], ['1', '1 — Frémissement'], ['2', '2 — Contraction faible'],
  ['3', '3 — Contraction modérée, ascension'], ['4', '4 — Bonne contraction contre légère résistance'], ['5', '5 — Contraction forte contre résistance'],
])];

export default {
  id: 'perineologie',
  title: 'Pelvi-périnéologie',
  category: 'Pelvi-périnéal',
  sections: [
    {
      id: 'perineo_contexte',
      title: 'Pelvi-périnéal — Contexte',
      fields: [
        { id: 'contexte', type: 'checkboxes', label: 'Motif / contexte', options: opts([
          ['post_partum', 'Post-partum'], ['post_prostatectomie', 'Post-prostatectomie'],
          ['iue', 'Incontinence urinaire d\'effort'], ['urgenturie', 'Urgenturie / incontinence par urgenturie'], ['mixte', 'Incontinence mixte'],
          ['prolapsus', 'Prolapsus génital / pesanteur pelvienne'], ['anale', 'Incontinence anale'], ['constipation', 'Constipation terminale / dyschésie'],
          ['douleurs', 'Douleurs pelvi-périnéales'], ['sexuel', 'Troubles sexuels (dyspareunie, vaginisme)'],
        ]) },
        { id: 'delai', type: 'text', label: 'Délai depuis l\'accouchement / la chirurgie', showIf: { field: 'contexte', notEmpty: true } },
        { id: 'menopause', type: 'bool', label: 'Ménopause' },
        { id: 'traitement_hormonal', type: 'text', label: 'Traitement hormonal local / général' },
        { id: 'chirurgie_pelvienne', type: 'textarea', label: 'Chirurgies pelviennes (hystérectomie, cure de prolapsus, bandelette…)', rows: 2 },
        { id: 'facteurs', type: 'checkboxes', label: 'Facteurs de risque', options: opts([
          ['surpoids', 'Surpoids / obésité'], ['toux', 'Toux chronique'], ['constipation', 'Constipation chronique'],
          ['sport', 'Sport à impact (course, sauts, trampoline)'], ['port_charges', 'Port de charges'], ['tabac', 'Tabagisme'],
        ]) },
      ],
    },
    {
      id: 'perineo_obstetrique',
      title: 'Pelvi-périnéal — Antécédents obstétricaux',
      fields: [
        { id: 'parite', type: 'number', label: 'Nombre d\'accouchements', min: 0, max: 20, step: 1 },
        { id: 'voie_basse', type: 'number', label: 'Dont voie basse', min: 0, max: 20, step: 1, showIf: { field: 'parite', notEmpty: true } },
        { id: 'cesarienne', type: 'number', label: 'Dont césariennes', min: 0, max: 20, step: 1, showIf: { field: 'parite', notEmpty: true } },
        { id: 'instrumental', type: 'bool', label: 'Extraction instrumentale (forceps, ventouse, spatules)', showIf: { field: 'parite', notEmpty: true } },
        { id: 'poids_max', type: 'number', label: 'Poids de naissance maximal', unit: 'g', min: 300, max: 7000, step: 10, showIf: { field: 'parite', notEmpty: true },
          interpret: v => (v >= 4000 ? 'Macrosomie (≥ 4 000 g) : facteur de risque périnéal' : '') },
        { id: 'episiotomie', type: 'bool', label: 'Épisiotomie', showIf: { field: 'parite', notEmpty: true } },
        { id: 'dechirure', type: 'select', label: 'Déchirure périnéale', showIf: { field: 'parite', notEmpty: true }, options: opts([
          ['', '—'], ['aucune', 'Aucune'], ['1', '1er degré'], ['2', '2e degré'], ['3', '3e degré (sphincter anal)'], ['4', '4e degré (muqueuse anale)'],
        ]) },
        { id: 'peridurale', type: 'bool', label: 'Péridurale', showIf: { field: 'parite', notEmpty: true } },
        { id: 'allaitement', type: 'bool', label: 'Allaitement en cours', showIf: { field: 'parite', notEmpty: true } },
        { id: 'notes', type: 'textarea', label: 'Précisions (durée d\'expulsion, suites de couches)', rows: 2, showIf: { field: 'parite', notEmpty: true } },
      ],
    },
    {
      id: 'perineo_symptomes',
      title: 'Pelvi-périnéal — Symptômes',
      fields: [
        { id: 'drapeaux', type: 'checkboxes', label: 'Drapeaux rouges pelvi-périnéaux (avis médical)', options: opts([
          ['hematurie', 'Hématurie'], ['retention', 'Rétention urinaire / globe vésical'], ['infections', 'Infections urinaires récidivantes, fièvre'],
          ['rectorragie', 'Rectorragies, modification récente du transit'], ['metrorragie', 'Métrorragies post-ménopausiques'],
          ['douleur_aigue', 'Douleur pelvienne aiguë ou inexpliquée'], ['neuro', 'Anesthésie en selle, déficit neurologique'],
          ['perte_poids', 'Perte de poids inexpliquée'],
        ]) },
        { id: 'drapeaux_conduite', type: 'textarea', label: 'Conduite tenue', rows: 2, showIf: { field: 'drapeaux', notEmpty: true } },
        { id: 'urinaires', type: 'checkboxes', label: 'Symptômes urinaires', options: opts([
          ['fuites_effort', 'Fuites à l\'effort (toux, rire, sport)'], ['urgenturie', 'Urgenturie'], ['fuites_urgence', 'Fuites par urgenturie'],
          ['pollakiurie', 'Pollakiurie'], ['nycturie', 'Nycturie'], ['dysurie', 'Dysurie / poussée abdominale'],
          ['vidange', 'Sensation de vidange incomplète'], ['gouttes', 'Gouttes retardataires'], ['enuresie', 'Énurésie'],
        ]) },
        { id: 'anorectaux', type: 'checkboxes', label: 'Symptômes ano-rectaux', options: opts([
          ['gaz', 'Incontinence aux gaz'], ['selles_liquides', 'Incontinence aux selles liquides'], ['selles_solides', 'Incontinence aux selles solides'],
          ['urgence_fecale', 'Urgence défécatoire'], ['dyschesie', 'Dyschésie (évacuation difficile)'], ['manoeuvres', 'Manœuvres digitales'],
        ]) },
        { id: 'genitaux', type: 'checkboxes', label: 'Symptômes génito-sexuels', options: opts([
          ['pesanteur', 'Pesanteur / boule vaginale'], ['dyspareunie', 'Dyspareunie'], ['beance', 'Béance vulvaire, bruits vaginaux'],
          ['secheresse', 'Sécheresse vaginale'], ['erectile', 'Troubles érectiles'], ['fuites_sexuelles', 'Fuites lors des rapports'],
        ]) },
        { id: 'info_catalogue', type: 'info', text: 'Catalogue mictionnel sur 3 jours de préférence.' },
        { id: 'mictions_jour', type: 'number', label: 'Mictions diurnes', unit: '/jour', min: 0, max: 50, step: 1, better: 'lower',
          interpret: v => (v > 8 ? 'Pollakiurie diurne (> 8 mictions / jour)' : 'Fréquence normale (≤ 8 / jour)') },
        { id: 'nycturie', type: 'number', label: 'Mictions nocturnes (nycturie)', unit: '/nuit', min: 0, max: 20, step: 1, better: 'lower',
          interpret: v => (v >= 2 ? 'Nycturie significative (≥ 2 / nuit)' : '') },
        { id: 'protections', type: 'number', label: 'Protections utilisées', unit: '/jour', min: 0, max: 20, step: 1, better: 'lower' },
        { id: 'fuites_jour', type: 'number', label: 'Épisodes de fuites', unit: '/jour', min: 0, max: 50, step: 1, better: 'lower' },
        { id: 'boissons', type: 'number', label: 'Apports hydriques', unit: 'L/jour', min: 0, max: 10, step: 0.1 },
        { id: 'volume_max', type: 'number', label: 'Volume mictionnel maximal', unit: 'mL', min: 0, max: 1500, step: 10 },
      ],
    },
    {
      id: 'perineo_testing',
      title: 'Pelvi-périnéal — Examen et testing',
      description: 'Examen avec consentement explicite du/de la patient(e), tracé dans le dossier.',
      fields: [
        { id: 'consentement', type: 'bool', label: 'Consentement à l\'examen endocavitaire recueilli' },
        { id: 'trophicite', type: 'select', label: 'Trophicité muqueuse', options: opts([
          ['', '—'], ['normale', 'Normale'], ['atrophie_legere', 'Atrophie légère'], ['atrophie', 'Atrophie marquée'],
        ]) },
        { id: 'cicatrice', type: 'textarea', label: 'Cicatrice (épisiotomie, déchirure) : souplesse, adhérences, douleur', rows: 2 },
        { id: 'tonus', type: 'select', label: 'Tonus de base', options: opts([
          ['', '—'], ['hypotonie', 'Hypotonie'], ['normal', 'Normal'], ['hypertonie', 'Hypertonie / contracture'],
        ]) },
        { id: 'prolapsus', type: 'textarea', label: 'Prolapsus à la poussée (étage, stade POP-Q / Baden-Walker)', rows: 2 },
        { id: 'force', type: 'number', label: 'Force — cotation (Oxford modifiée)', unit: '/5', min: 0, max: 5, step: 1, better: 'higher' },
        { id: 'force_g', type: 'select', label: 'Faisceau releveur G (Oxford)', options: OXFORD },
        { id: 'force_d', type: 'select', label: 'Faisceau releveur D (Oxford)', options: OXFORD },
        { id: 'endurance', type: 'measure', label: 'Endurance (maintien de la contraction)', unit: 's', min: 0, max: 120, step: 1, better: 'higher',
          interpret: v => (v < 5 ? 'Endurance faible (< 5 s)' : v < 10 ? 'Endurance moyenne (5–9 s)' : 'Endurance satisfaisante (≥ 10 s)') },
        { id: 'repetitions', type: 'number', label: 'Répétitions (contractions maximales tenues)', min: 0, max: 30, step: 1, better: 'higher' },
        { id: 'rapides', type: 'number', label: 'Contractions rapides (1 s)', min: 0, max: 30, step: 1, better: 'higher' },
        { id: 'relachement', type: 'select', label: 'Relâchement', options: opts([
          ['', '—'], ['complet', 'Complet'], ['partiel', 'Partiel'], ['absent', 'Absent'],
        ]) },
        { id: 'verrouillage', type: 'bool', label: 'Verrouillage périnéal à la toux (« the knack »)' },
        { id: 'inversion', type: 'bool', label: 'Inversion de commande (poussée au lieu de contraction)' },
        { id: 'parasites', type: 'checkboxes', label: 'Contractions parasites', options: opts([
          ['abdominaux', 'Abdominaux (poussée)'], ['fessiers', 'Fessiers'], ['adducteurs', 'Adducteurs'], ['apnee', 'Apnée / blocage respiratoire'],
        ]) },
        { id: 'sphincter_anal', type: 'textarea', label: 'Sphincter anal (tonus, contraction volontaire)', rows: 2 },
        { id: 'sensibilite', type: 'textarea', label: 'Sensibilité périnéale, réflexes (anal, bulbo-caverneux)', rows: 2 },
      ],
    },
    {
      id: 'perineo_questionnaire',
      title: 'Pelvi-périnéal — ICIQ-UI SF',
      fields: [
        { id: 'iciq', type: 'questionnaire', label: 'ICIQ-UI Short Form', scale: 'iciq_ui_sf' },
        { id: 'iciq_circonstances', type: 'checkboxes', label: 'Quand perdez-vous des urines ? (non scoré)', options: opts([
          ['jamais', 'Jamais'], ['avant_toilettes', 'Avant d\'arriver aux toilettes'], ['toux', 'Quand je tousse ou éternue'],
          ['sommeil', 'Pendant mon sommeil'], ['activite', 'Quand je fais des efforts physiques ou de l\'exercice'],
          ['apres', 'Quand j\'ai fini d\'uriner et que je suis rhabillé(e)'], ['sans_raison', 'Sans raison évidente'], ['tout_temps', 'Tout le temps'],
        ]) },
      ],
    },
  ],
};
