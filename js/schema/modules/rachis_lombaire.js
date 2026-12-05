import { opts, pairNumbers } from '../helpers.js';

export default {
  id: 'rachis_lombaire',
  title: 'Rachis lombaire',
  category: 'Musculo-squelettique',
  sections: [
    {
      // V1.1 — Questions propres aux profils cliniques. Imprimées seulement si renseignées.
      id: 'rachis_lombaire_interrogatoire',
      title: 'Rachis lombaire — Interrogatoire spécifique',
      fields: [
        { id: 'episodes', type: 'radio', label: 'Épisodes antérieurs', options: opts([
          ['premier', 'Premier épisode'], ['recidive', 'Récidive (épisodes antérieurs)'], ['continu', 'Douleur continue depuis plusieurs mois'],
        ]) },
        { id: 'irradiation', type: 'radio', label: 'Irradiation de la douleur', pdfLabel: 'Irradiation', options: opts([
          ['aucune', 'Aucune (douleur lombaire seule)'], ['fesse_cuisse', 'Fesse / cuisse (au-dessus du genou)'], ['sous_genou', 'Sous le genou (radiculaire)'],
        ]) },
        { id: 'aggravation', type: 'checkboxes', label: 'Douleur aggravée par', pdfLabel: 'Aggravée par', options: opts([
          ['assis', 'Position assise'], ['debout', 'Station debout'], ['flexion', 'Flexion du tronc'], ['extension', 'Extension du tronc'],
          ['marche', 'Marche'], ['toux', 'Toux, éternuement'], ['matin', 'Réveil / dérouillage matinal'],
        ]) },
        { id: 'prises_en_charge', type: 'checkboxes', label: 'Prises en charge antérieures', pdfLabel: 'Prises en charge antérieures', options: opts([
          ['kine', 'Kinésithérapie'], ['infiltrations', 'Infiltrations'], ['programme', 'Programme de réadaptation / restauration fonctionnelle'],
          ['chirurgie', 'Chirurgie du rachis'], ['aucune', 'Aucune'],
        ]) },
        { id: 'activite_maintenue', type: 'bool', label: 'Activité physique régulière maintenue malgré la douleur', pdfLabel: 'Activité physique maintenue' },
        { id: 'trajet', type: 'radio', label: 'Trajet de la douleur radiculaire', pdfLabel: 'Trajet', options: opts([
          ['l5', 'L5 (face latérale de jambe, dos du pied, gros orteil)'], ['s1', 'S1 (face postérieure, talon, bord latéral du pied)'],
          ['crural', 'Cruralgie L3-L4 (face antérieure de cuisse, genou, jambe)'], ['imprecis', 'Mal systématisé'],
        ]) },
        { id: 'douleur_dominante', type: 'radio', label: 'Douleur dominante', options: opts([
          ['jambe', 'Jambe > dos'], ['dos', 'Dos > jambe'], ['egale', 'Équivalente'],
        ]) },
        { id: 'faiblesse', type: 'bool', label: 'Faiblesse ressentie (pied qui accroche, genou qui lâche)', pdfLabel: 'Faiblesse ressentie' },
        { id: 'chir_type', type: 'radio', label: 'Intervention', options: opts([
          ['discectomie', 'Cure de hernie discale'], ['arthrodese', 'Arthrodèse'], ['decompression', 'Laminectomie / recalibrage'], ['autre', 'Autre'],
        ]) },
        { id: 'niveau_opere', type: 'text', label: 'Niveau(x) opéré(s)', placeholder: 'ex. L4-L5' },
        { id: 'consignes_postop', type: 'checkboxes', label: 'Consignes post-opératoires', pdfLabel: 'Consignes', options: opts([
          ['corset', 'Corset / lombostat'], ['assis_limite', 'Position assise limitée'], ['charges', 'Pas de port de charges / de flexion répétée'],
          ['sport_differe', 'Reprise sportive différée'],
        ]) },
        { id: 'douleur_residuelle', type: 'radio', label: 'Douleur radiculaire depuis l\'intervention', pdfLabel: 'Douleur radiculaire résiduelle', options: opts([
          ['disparue', 'Disparue'], ['amelioree', 'Améliorée'], ['persistante', 'Persistante / aggravée'],
        ]) },
        { id: 'claudication', type: 'bool', label: 'Douleurs / fourmillements des jambes à la marche, obligeant à s\'arrêter (claudication)', pdfLabel: 'Claudication neurogène' },
        { id: 'soulagement_flexion', type: 'bool', label: 'Soulagement penché en avant / assis (caddie, vélo)', pdfLabel: 'Soulagé en flexion' },
      ],
    },
    {
      id: 'lombaire_mobilite',
      title: 'Rachis lombaire — Mobilité',
      fields: [
        { id: 'amplitudes_sagittales', type: 'rom', label: 'Amplitudes lombaires sagittales (inclinomètre, actives)', shortLabel: 'lombaire',
          bilateral: false, help: 'Facultatif : mesure à l\'inclinomètre (double inclinométrie). Normes indicatives (AMA Guides).', movements: [
            { id: 'flexion', label: 'Flexion lombaire', norm: 60 },
            { id: 'extension', label: 'Extension lombaire', norm: 25 },
          ] },
        { id: 'amplitudes_laterales', type: 'rom', label: 'Inclinaisons lombaires (inclinomètre, actives)', shortLabel: 'lombaire',
          bilateral: true, movements: [
            { id: 'inclinaison', label: 'Inclinaison latérale lombaire', norm: 25 },
          ] },
        { id: 'dds', type: 'number', label: 'Distance doigts-sol', unit: 'cm', min: -30, max: 80, step: 1, better: 'lower',
          help: 'Valeur négative si les doigts dépassent le niveau du sol (sur une marche).',
          interpret: v => (v <= 0 ? 'Flexion globale complète' : v <= 10 ? 'Légère limitation' : v <= 25 ? 'Limitation modérée' : 'Limitation importante') },
        { id: 'schober', type: 'number', label: 'Indice de Schober (allongement)', unit: 'cm', min: 0, max: 15, step: 0.5, better: 'higher',
          help: 'Repère à l\'aplomb de L5 et 10 cm au-dessus ; mesurer l\'allongement en flexion maximale.',
          interpret: v => (v >= 5 ? 'Normal (10 → 15 cm ou plus)' : v >= 3 ? 'Raideur lombaire modérée' : 'Raideur lombaire importante') },
        ...pairNumbers('inclinaison', 'Inclinaison latérale (distance majeur-sol)', { unit: 'cm', min: 0, max: 100, step: 1, better: 'lower' }),
        { id: 'extension', type: 'select', label: 'Extension', options: opts([
          ['complete', 'Complète, indolore'], ['limitee', 'Limitée'], ['douloureuse', 'Douloureuse'], ['limitee_douloureuse', 'Limitée et douloureuse'],
        ]) },
        { id: 'mouvements_repetes', type: 'textarea', label: 'Mouvements répétés / préférence directionnelle (centralisation, périphérisation)', pdfLabel: 'Préférence directionnelle', rows: 2 },
        { id: 'schema_douleur', type: 'textarea', label: 'Schéma de mobilité (étoile de Maigne, arc douloureux)', pdfLabel: 'Schéma de mobilité', rows: 2 },
      ],
    },
    {
      id: 'lombaire_neuro',
      title: 'Rachis lombaire — Examen neurologique et neurodynamique',
      fields: [
        ...pairNumbers('lasegue', 'Lasègue (angle)', { unit: '°', min: 0, max: 90, step: 5, better: 'higher',
          interpret: v => (v < 60 ? 'Positif si reproduction de la douleur radiculaire sous le genou (< 60°)' : 'Angle ≥ 60° : signe de Lasègue habituellement négatif') }),
        { id: 'tests', type: 'tests', label: 'Tests neurodynamiques', bilateral: true, tests: [
          { id: 'lasegue', label: 'Lasègue (SLR)', help: 'Positif si douleur radiculaire sous le genou entre 30 et 70°.' },
          { id: 'lasegue_croise', label: 'Lasègue croisé', help: 'Très spécifique d\'une hernie discale.' },
          { id: 'slump', label: 'Slump test', help: 'Positif si symptômes reproduits et modifiés par la flexion cervicale.' },
          { id: 'leri', label: 'Léri (nerf fémoral)', help: 'Décubitus ventral, flexion du genou : douleur cruralgique.' },
        ] },
        { id: 'mmt', type: 'mmt', label: 'Testing myotomal', bilateral: true, muscles: [
          { id: 'psoas', label: 'Ilio-psoas (L2)' },
          { id: 'quadriceps', label: 'Quadriceps (L3-L4)' },
          { id: 'tibial_ant', label: 'Tibial antérieur (L4)' },
          { id: 'ehl', label: 'Long extenseur de l\'hallux (L5)' },
          { id: 'moyen_fessier', label: 'Moyen fessier (L5)' },
          { id: 'triceps_sural', label: 'Triceps sural (S1)' },
        ] },
        { id: 'reflexes', type: 'textarea', label: 'Réflexes ostéotendineux (rotulien L4, achilléen S1) et sensibilité', rows: 2 },
      ],
    },
    {
      id: 'lombaire_tests',
      title: 'Rachis lombaire — Tests spécifiques',
      fields: [
        { id: 'tests_sij', type: 'tests', label: 'Tests sacro-iliaques (cluster de Laslett)', bilateral: true, tests: [
          { id: 'distraction', label: 'Distraction (écartement)' },
          { id: 'compression', label: 'Compression (rapprochement)' },
          { id: 'thigh_thrust', label: 'Thigh thrust' },
          { id: 'gaenslen', label: 'Gaenslen' },
          { id: 'sacral_thrust', label: 'Sacral thrust' },
        ] },
        { id: 'tests_autres', type: 'tests', label: 'Autres tests', bilateral: false, tests: [
          { id: 'instabilite_prone', label: 'Prone instability test', help: 'Positif si la douleur à la pression postéro-antérieure disparaît quand les membres inférieurs sont décollés du sol.' },
          { id: 'flexion_aberrante', label: 'Mouvements aberrants en flexion', help: 'Arc douloureux, accrochage, retour en flexion assisté par les mains.' },
        ] },
        { id: 'sorensen', type: 'measure', label: 'Test de Biering-Sørensen (endurance des extenseurs)', unit: 's', min: 0, max: 400, step: 1, better: 'higher',
          interpret: v => (v < 176 ? 'Endurance réduite (< 176 s : facteur associé à la lombalgie chez l\'homme)' : 'Endurance satisfaisante (≥ 176 s)') },
        { id: 'shirado', type: 'measure', label: 'Test de Shirado-Ito (endurance des abdominaux)', unit: 's', min: 0, max: 400, step: 1, better: 'higher' },
      ],
    },
    {
      id: 'lombaire_questionnaire',
      title: 'Rachis lombaire — Questionnaire',
      fields: [
        { id: 'odi', type: 'questionnaire', label: 'Oswestry Disability Index', scale: 'odi' },
      ],
    },
  ],
};
