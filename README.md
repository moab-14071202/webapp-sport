# Muscu 3D

Exercices de musculation animés par deux personnages 3D, Nolan et Maya.

```bash
npm install
npm run dev        # application locale : http://localhost:5173
npm run verifier   # contrôle de exercises.json et des postures
npm run build      # version à publier, dans dist/
```

Les programmes, les textes et les animations se modifient dans `public/exercises.json`.

## Contrôle visuel

Avec le serveur local lancé :

- `/outils/planche.html?animation=pont-fessier&personnage=maya` : captures sous plusieurs angles ;
- `/outils/portrait.html` : personnages debout et visages.

## Personnages

Nolan et Maya sont des personnages originaux, fabriqués à partir des modèles
[MakeHuman](https://static.makehumancommunity.org/) placés dans le domaine public (CC0).
Morphologie, visage, coiffure et couleurs se règlent dans `outils/personnages/fabriquer.py`,
dont l'en-tête indique les fichiers sources nécessaires.
