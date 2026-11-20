# Application-exercices-
Choix exercices adaptés en fonction âge et pathologie du patient 

## Tests

Sans dépendance (Node ≥ 20) :

```sh
node tests/run.mjs
```

Couvre les fonctions pures : calcul des 12 échelles (vide, partiel, complet, valeurs de référence), indicateurs
d'évolution (champ masqué exclu), `nextBdkDue`, règle `showIf` unique, drapeaux rouges, suggestion d'exercices,
`formatDosage`, construction des PDF bilan et programme (bilan vide et bilan riche), cohérence du schéma et de la
bibliothèque d'exercices, chiffrement de la sauvegarde, et vérifie que `sw.js` est à jour.

Avant une publication : `node tools/gen-precache.mjs` (met à jour la liste de précache et `CACHE_VERSION`), puis
les tests. Le parcours complet dans le navigateur (saisie, PDF réel, hors-ligne, mise à jour) se vérifie avec
Playwright en émulation mobile, puis sur de vrais iPhone et Android.
