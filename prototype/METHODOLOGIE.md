# Refonte du design : démarche

Prototype visuel, séparé de l'app. Il ne touche ni aux personnages 3D, ni aux calculs, ni aux données, ni aux connexions.
Rien n'est publié dans l'app tant que le prototype n'est pas validé.

## 1. Constat sur l'interface actuelle

| Écran | Ce qui gêne | Réponse |
| --- | --- | --- |
| Accueil | Blocs gris-vert tous semblables ; la séance du jour arrive après la santé et la nutrition | Un bandeau pour la forme, puis la séance en vedette |
| Calendrier | Sur téléphone, le volume occupe le haut de l'écran ; toutes les séances se ressemblent | Volume sur une barre, une ligne par jour, une silhouette par séance |
| Séance | S'ouvre sur un formulaire | Une page à lire ; la modification passe derrière un crayon |
| Analyse | Deux courbes proches, beaucoup d'explications | Une mesure, un grand chiffre, la période d'avant en pointillés |
| Musculation | « Série terminée » sort de l'écran | Charge, répétitions et bouton toujours visibles sous la démonstration |
| Partout | Le même vert sert à la marque, à la course et aux statuts | Un rôle par couleur |

## 2. Références

| Référence | Ce qui est retenu | Ce qui ne l'est pas |
| --- | --- | --- |
| Campus Coach | Profil d'intensité, étapes lisibles, répétitions sur le côté, prochaine séance et préparation sur l'accueil | Halos colorés, photos, capsules, anneaux, couleurs vives |
| Strava | Choix du sport, grand chiffre, comparaison avec la période d'avant, lecture au doigt | Fil social, orange dominant |
| Apple Santé | Une phrase avant la courbe, repères par rapport à l'habitude, calme général | Grille de cartes |

## 3. Idée directrice : la séance est une silhouette

```mermaid
flowchart LR
  C[Contenu de la séance] --> L[Largeur<br>durée de l'étape]
  C --> H[Hauteur<br>intensité, de 1 à 5]
  S[Sport] --> T[Teinte]
  L & H & T --> P[Silhouette]
  P --> A[Accueil<br>grande]
  P --> K[Calendrier<br>réduite]
  P --> D[Séance<br>grande, à toucher]
```

En petit, les répétitions très courtes se regroupent en un bloc : la forme reste lisible.

## 4. Navigation

```mermaid
flowchart TD
  M[Menu] --> A[Accueil] & K[Calendrier] & U[Muscu] & N[Analyse]
  A --> F[Forme et santé] & S[Séance] & O[Objectifs] & R[Nutrition] & C[Compte et assistants]
  K --> S
  U --> S --> X[Exécution<br>série, repos, série]
```

Quatre onglets au lieu de cinq : Objectifs s'ouvre depuis la préparation, sur l'accueil. Sur ordinateur, tout est dans la colonne de gauche.

## 5. Couleurs et lettres

- Le vert profond et l'orange viennent des machines et des tenues des personnages 3D : l'interface et la 3D vont ensemble.
- Vert : la marque et ce qui se touche. Orange : le présent, et lui seul (aujourd'hui, semaine en cours, série en cours).
- Trois sports, trois couleurs, contrôlées pour les principales formes de daltonisme. La musculation reste en encre.
- Une couleur ne porte jamais seule une information : icône, nom ou position l'accompagnent.
- Le bandeau de l'accueil suit les seuils de douleur de l'app : vert, orange, rouge.
- Archivo large pour les titres et les chiffres, Figtree pour les textes. Deux polices libres, à héberger dans l'app pour garder le hors ligne.

### Ambiances à comparer

La mise en page ne change pas : seules les teintes changent. Chaque ambiance existe en clair et en sombre.

| Ambiance | Marque | Présent | Caractère |
| --- | --- | --- | --- |
| Vert machine | Vert profond | Orange | Proche des personnages 3D |
| Encre | Noir | Vermillon | La plus sobre |
| Bleu nuit | Bleu profond | Menthe | Calme, sportive |
| Prune | Aubergine | Miel | La plus chaleureuse |
| Ciel | Bleu clair | Jaune | La plus lumineuse |

Deux jeux pour les sports : ocre et rose, ou orange et vert (proche de l'app actuelle). Textes, boutons et couleurs de sport ont été contrôlés en contraste dans les dix combinaisons.

## 6. À prévoir pour l'intégration

- **Intensité d'une étape** : l'app ne l'enregistre pas. Elle peut se déduire du type de séance et du rang de l'étape, sans toucher aux données. Une consigne inhabituelle donnera une hauteur approximative.
- **Séance sans contenu** : un seul bloc, de la hauteur du type.
- **Démonstration 3D** : le prototype montre une boucle filmée de l'app. L'app garde sa vraie scène, ses vues, ses vitesses et ses personnages.
- **Écrans restants** : Santé, Nutrition, Objectifs, Journal, Assistants et connexion prendront les mêmes composants.

## 7. Contrôles

Chaque écran ouvert en 393 et 1360 px, clair et sombre, puis les principaux en 375 et 820 px : aucune erreur, aucun débordement. Parcours rejoués : douleur, séance faite, lecture d'une étape, changement de sport et de période, série, repos, fin d'exercice.

Voir : ouvrir `index.html` dans un navigateur.
