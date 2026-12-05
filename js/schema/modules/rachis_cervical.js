import { opts } from '../helpers.js';

export default {
  id: 'rachis_cervical',
  title: 'Rachis cervical',
  category: 'Musculo-squelettique',
  sections: [
    {
      // V1.1 — Questions propres aux profils cliniques. Imprimées seulement si renseignées.
      id: 'rachis_cervical_interrogatoire',
      title: 'Rachis cervical — Interrogatoire spécifique',
      fields: [
        { id: 'irradiation', type: 'radio', label: 'Irradiation de la douleur', pdfLabel: 'Irradiation', options: opts([
          ['aucune', 'Aucune (douleur cervicale seule)'], ['epaule', 'Vers l\'épaule / l\'omoplate'], ['bras', 'Dans le bras, au-dessus du coude'],
          ['main', 'Jusqu\'à l\'avant-bras / la main'],
        ]) },
        { id: 'posture_travail', type: 'bool', label: 'Postures prolongées (écran, tête penchée, conduite)', pdfLabel: 'Postures prolongées' },
        { id: 'sommeil', type: 'bool', label: 'Sommeil perturbé par la douleur', pdfLabel: 'Sommeil perturbé' },
        { id: 'territoire', type: 'checkboxes', label: 'Territoire des paresthésies / de la douleur radiculaire', pdfLabel: 'Territoire radiculaire', options: opts([
          ['c5', 'C5 (moignon de l\'épaule, face latérale du bras)'], ['c6', 'C6 (face latérale de l\'avant-bras, pouce)'],
          ['c7', 'C7 (face postérieure, majeur)'], ['c8', 'C8 (bord médial, 4e–5e doigts)'], ['t1', 'T1 (face médiale du bras)'],
        ]) },
        { id: 'toux', type: 'bool', label: 'Douleur majorée par la toux, l\'éternuement', pdfLabel: 'Majorée par la toux' },
        { id: 'myelopathie', type: 'bool', label: 'Maladresse des deux mains ou troubles de la marche (myélopathie à éliminer)', pdfLabel: 'Signes de myélopathie' },
        { id: 'circonstances', type: 'radio', label: 'Circonstances du traumatisme', pdfLabel: 'Circonstances', options: opts([
          ['avp', 'Accident de la voie publique'], ['sport', 'Sport'], ['chute', 'Chute'], ['autre', 'Autre'],
        ]) },
        { id: 'apparition', type: 'radio', label: 'Apparition des douleurs après le traumatisme', pdfLabel: 'Apparition', options: opts([
          ['immediate', 'Immédiate'], ['differee', 'Différée (dans les 48 h)'],
        ]) },
        { id: 'collier', type: 'bool', label: 'Collier cervical porté', pdfLabel: 'Collier cervical' },
        { id: 'cephalees_frequence', type: 'radio', label: 'Fréquence des céphalées', pdfLabel: 'Céphalées : fréquence', options: opts([
          ['rares', 'Occasionnelles (< 1 jour / mois)'], ['episodiques', 'Épisodiques (1 à 14 jours / mois)'], ['chroniques', 'Chroniques (≥ 15 jours / mois)'],
        ]) },
        { id: 'cephalees_localisation', type: 'radio', label: 'Localisation des céphalées', pdfLabel: 'Céphalées : localisation', options: opts([
          ['sous_occipitale', 'Sous-occipitale, irradiant vers l\'avant, du même côté'], ['bilaterale', 'Bilatérale « en casque »'],
          ['alternante', 'Unilatérale changeant de côté'], ['variable', 'Variable'],
        ]) },
        { id: 'cephalees_cou', type: 'bool', label: 'Céphalées déclenchées par les mouvements / postures du cou', pdfLabel: 'Céphalées liées au cou' },
        { id: 'signes_migraine', type: 'checkboxes', label: 'Signes associés aux céphalées', pdfLabel: 'Signes associés', options: [
          { value: 'aucun', label: 'Aucun', exclusive: true },
          ...opts([['nausees', 'Nausées / vomissements'], ['photophobie', 'Photo- / phonophobie'], ['aura', 'Aura visuelle'], ['vertiges', 'Vertiges']]),
        ] },
      ],
    },
    {
      id: 'cervical_amplitudes',
      title: 'Rachis cervical — Amplitudes',
      fields: [
        { id: 'sagittal', type: 'rom', label: 'Amplitudes sagittales (actives)', bilateral: false, movements: [
          { id: 'flexion', label: 'Flexion', norm: 50 },
          { id: 'extension', label: 'Extension', norm: 60 },
        ] },
        { id: 'lateral', type: 'rom', label: 'Inclinaisons et rotations (actives)', bilateral: true, movements: [
          { id: 'inclinaison', label: 'Inclinaison', norm: 45 },
          { id: 'rotation', label: 'Rotation', norm: 80 },
        ] },
        { id: 'menton_sternum', type: 'number', label: 'Distance menton-sternum en flexion', unit: 'cm', min: 0, max: 30, step: 0.5, better: 'lower' },
        { id: 'flexion_rotation', type: 'tests', label: 'Test de flexion-rotation (C1-C2)', bilateral: true, tests: [
          { id: 'frt', label: 'Flexion-rotation', help: 'Positif si rotation < 32° ou asymétrie > 10° en flexion cervicale maximale.' },
        ] },
        { id: 'commentaire', type: 'textarea', label: 'Qualité du mouvement, douleurs en fin d\'amplitude', rows: 2 },
      ],
    },
    {
      id: 'cervical_musculaire',
      title: 'Rachis cervical — Bilan musculaire',
      fields: [
        { id: 'testing', type: 'mmt', label: 'Testing musculaire', bilateral: true, muscles: [
          { id: 'trapeze_sup', label: 'Trapèze supérieur (C3-C4)' },
          { id: 'deltoide', label: 'Deltoïde (C5)' },
          { id: 'biceps', label: 'Biceps brachial (C5-C6)' },
          { id: 'ext_poignet', label: 'Extenseurs du poignet (C6)' },
          { id: 'triceps', label: 'Triceps brachial (C7)' },
          { id: 'flech_doigts', label: 'Fléchisseurs des doigts (C8)' },
          { id: 'interosseux', label: 'Interosseux (T1)' },
        ] },
        { id: 'flechisseurs_profonds', type: 'measure', label: 'Endurance des fléchisseurs profonds (craniocervical flexion / chin tuck tenu)', unit: 's', min: 0, max: 300, step: 1, better: 'higher',
          interpret: v => (v < 20 ? 'Endurance diminuée (repère : ≈ 38 s chez l\'adulte asymptomatique)' : v < 30 ? 'Endurance limite' : 'Endurance satisfaisante') },
        { id: 'contractures', type: 'textarea', label: 'Contractures / points gâchettes', rows: 2 },
      ],
    },
    {
      id: 'cervical_tests',
      title: 'Rachis cervical — Tests spécifiques',
      fields: [
        { id: 'tests', type: 'tests', label: 'Tests', bilateral: true, tests: [
          { id: 'spurling', label: 'Spurling', help: 'Compression en extension-inclinaison homolatérale : reproduction de la douleur radiculaire.' },
          { id: 'distraction', label: 'Distraction cervicale', help: 'Positif si la traction soulage la douleur radiculaire.' },
          { id: 'ultt_median', label: 'ULTT1 (nerf médian)', help: 'Test neurodynamique du membre supérieur, biais médian.' },
          { id: 'ultt_radial', label: 'ULTT (nerf radial)' },
          { id: 'ultt_ulnaire', label: 'ULTT (nerf ulnaire)' },
          { id: 'bakody', label: 'Signe de Bakody (abduction de l\'épaule)', help: 'Positif si la main sur la tête soulage la douleur radiculaire.' },
          { id: 'hoffmann', label: 'Signe de Hoffmann', help: 'Signe d\'atteinte centrale (myélopathie) : avis médical.' },
        ] },
        { id: 'tests_axiaux', type: 'tests', label: 'Tests de sécurité', bilateral: false, tests: [
          { id: 'sharp_purser', label: 'Sharp-Purser (instabilité C1-C2)' },
          { id: 'lig_alaires', label: 'Ligaments alaires' },
          { id: 'vbi', label: 'Signes vertébro-basilaires (5D 3N)', help: 'Vertiges, diplopie, dysarthrie, dysphagie, drop attacks, nausées, nystagmus, engourdissement.' },
        ] },
        { id: 'neuro', type: 'textarea', label: 'Examen neurologique (dermatomes, réflexes)', rows: 2 },
      ],
    },
    {
      id: 'cervical_questionnaire',
      title: 'Rachis cervical — Neck Disability Index',
      fields: [
        { id: 'ndi', type: 'questionnaire', label: 'Neck Disability Index', scale: 'ndi' },
        { id: 'whiplash', type: 'select', label: 'Coup du lapin : grade QTF', options: opts([
          ['', 'Non concerné'], ['0', '0 — Aucune plainte'], ['1', 'I — Douleur, raideur, sans signe physique'],
          ['2', 'II — Plaintes cervicales et signes musculo-squelettiques'], ['3', 'III — Plaintes cervicales et signes neurologiques'],
          ['4', 'IV — Fracture ou luxation'],
        ]) },
      ],
    },
  ],
};
