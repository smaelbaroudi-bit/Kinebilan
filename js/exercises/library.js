// Bibliothèque d'exercices d'auto-rééducation à domicile (texte seul).
// Contrat : docs/ARCHITECTURE.md, section « V1 — Programme d'exercices ».
//
// - Textes `title`, `objective`, `position`, `instructions`, `precautions`, `variants` : destinés au patient
//   (imprimés sur le PDF patient). `contraindications` : pour le praticien, non imprimées.
// - La règle générale de douleur est imprimée une seule fois dans l'encadré de sécurité du PDF :
//   les précautions des exercices restent spécifiques et sans seuil chiffré de douleur.
// - `targets.movements` / `targets.muscles` reprennent exactement les ids des champs rom / mmt du schéma
//   clinique de chaque module listé dans `modules` (vérifié par script).
// - Les exercices des modules sont volontairement distincts (ids différents) même s'ils se ressemblent
//   d'un module à l'autre (ex. assis-debout), car les ids de muscles diffèrent entre modules.

import { RACHIS_EXERCISES } from './library/rachis.js';
import { MEMBRE_SUPERIEUR_EXERCISES } from './library/membre_superieur.js';
import { MEMBRE_INFERIEUR_EXERCISES } from './library/membre_inferieur.js';
import { SPECIALITES_EXERCISES } from './library/specialites.js';
import { RESPI_PELVI_GENERAL_EXERCISES } from './library/respi_pelvi_general.js';

export const EXERCISE_CATEGORIES = {
  mobilite: 'Mobilité',
  etirement: 'Étirement',
  renforcement: 'Renforcement',
  equilibre: 'Équilibre',
  proprioception: 'Proprioception',
  fonctionnel: 'Fonctionnel',
  respiratoire: 'Respiratoire',
  perineal: 'Périnéal',
  endurance: 'Endurance',
};

export const EXERCISE_LEVELS = {
  1: 'Débutant',
  2: 'Intermédiaire',
  3: 'Avancé',
};

// Valeurs autorisées pour targets.functions.
export const EXERCISE_FUNCTIONS = {
  douleur: 'Douleur',
  equilibre: 'Équilibre',
  marche: 'Marche',
  transferts: 'Transferts',
  endurance: 'Endurance',
  respiration: 'Respiration',
  desencombrement: 'Désencombrement',
  continence: 'Continence',
  posture: 'Posture',
  mastication: 'Mastication',
};

export const EXERCISES = [
  ...RACHIS_EXERCISES,
  ...MEMBRE_SUPERIEUR_EXERCISES,
  ...MEMBRE_INFERIEUR_EXERCISES,
  ...SPECIALITES_EXERCISES,
  ...RESPI_PELVI_GENERAL_EXERCISES,
];

const BY_ID = new Map(EXERCISES.map(ex => [ex.id, ex]));

export function getExercise(id) {
  return BY_ID.get(id) || null;
}

// Exercices d'un module (ou 'general'), triés par niveau puis catégorie.
export function getExercisesForModule(moduleId) {
  return EXERCISES
    .filter(ex => ex.modules.includes(moduleId))
    .sort((a, b) => a.level - b.level || a.category.localeCompare(b.category));
}
