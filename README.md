# Muscu 3D

Exercices de musculation animés par quatre personnages 3D : Nolan, Maya, Malo et Inés.

```bash
npm install
npm run dev        # application locale : http://localhost:5173
npm run verifier   # contrôle de exercises.json et des postures
npm run build      # version à publier, dans dist/
npm run preview    # essai de la version construite, avec le hors-ligne
```

Les programmes, les textes et les animations se modifient dans `public/exercises.json`.

- [METHODOLOGIE.md](METHODOLOGIE.md) : démarche, architecture et choix techniques.
- [VARIABLES.md](VARIABLES.md) : données, réglages et constantes.

## Publication

Chaque envoi sur `main` lance `.github/workflows/publier.yml` : contrôle, construction, puis mise en ligne sur
GitHub Pages. Si le contrôle échoue, la version en ligne ne change pas. À régler une fois dans le dépôt :
Settings → Pages → Source → GitHub Actions.

## Contrôle visuel

Avec le serveur local lancé :

- `/outils/planche.html?animation=pont-fessier&personnage=maya` : captures sous plusieurs angles ;
- `/outils/portrait.html` : personnages debout et visages.

## Personnages

Les personnages sont originaux, fabriqués à partir des modèles
[MakeHuman](https://static.makehumancommunity.org/) placés dans le domaine public (CC0).
Morphologie, visage, coiffure et couleurs se règlent dans `outils/personnages/fabriquer.py`,
dont l'en-tête indique les fichiers sources nécessaires.

Malo et Inés suivent en plus un portrait de face (`outils/personnages/portraits/`, images originales sous
licence CC0) : `portrait.py` ajuste la tête aux repères du visage, puis reporte la peau sur le modèle.
