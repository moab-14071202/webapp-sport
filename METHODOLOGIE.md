# Méthodologie

Comment Muscu 3D est construite, et pourquoi. Le détail de chaque donnée et de chaque constante est dans
[VARIABLES.md](VARIABLES.md).

## 1. But et contraintes

Montrer comment exécuter chaque exercice de quatre programmes (Routine dos, Séance A, Séance B1, Séance B2), puis
accompagner la séance : séries, maintiens, repos.

| Contrainte | Réponse |
| --- | --- |
| Aucun serveur, hébergement sur GitHub Pages | Fichiers statiques, chemins relatifs |
| Contenu modifiable à la main | Programmes, textes et animations dans un seul fichier, `public/exercises.json` |
| Utilisable à la salle, réseau faible ou absent | Application installable, tous les fichiers en réserve sur l'appareil |
| Ordinateur et téléphone | Souris, clavier et doigt ; quatre mises en page |
| Postures crédibles | Squelette articulé, appuis tenus, contrôle automatique et contrôle visuel |

## 2. Vue d'ensemble

```mermaid
flowchart LR
  J[exercises.json] --> M[main.js<br>adresses et navigation]
  G[personnages .glb] --> P[personnage.js]
  M --> E[écrans<br>accueil, programme,<br>exercice, bilan]
  E --> S[scene.js<br>rendu et caméra]
  E --> V[vignettes.js<br>images fixes]
  V --> S
  S --> L[lecteur.js<br>temps et phases]
  L --> O[pose.js<br>angles, ancrage, appuis]
  P --> O
  S --> A[accessoires<br>machines, haltères]
  O -. position du corps .-> A
  E --> R[services<br>minuteur, son, réglages,<br>séance, hors ligne]
```

| Dossier | Rôle |
| --- | --- |
| `src/main.js` | Charge les données, lit l'adresse, ouvre le bon écran |
| `src/ecrans/` | Un fichier par écran ; `commun.js` pour ce qu'ils partagent |
| `src/scene/` | Lumière, caméra, boucle de rendu, vignettes |
| `src/mannequin/` | Personnage, poses, lecture des animations, miroir gauche/droite |
| `src/accessoires/` | Machines et matériel, assemblés à partir de formes simples |
| `src/services/` | Minuteur, maintiens, son, écran allumé, réglages, séance, hors ligne |
| `outils/` | Contrôles et fabrication ; rien de ce dossier n'est publié |

## 3. Choix techniques

| Choix | Raison | Écarté |
| --- | --- | --- |
| JavaScript sans framework | Quatre écrans, peu d'état partagé | React, Vue : plus lourds, sans bénéfice ici |
| Three.js | 3D temps réel dans le navigateur, caméra libre | Vidéos : angle fixe, lourdes, impossibles à retoucher |
| Vite | Serveur local immédiat, un seul fichier JavaScript optimisé | — |
| Animations en angles, dans le JSON | Lisibles et modifiables sans logiciel 3D | Captures de mouvement : difficiles à corriger |
| Machines en formes simples | Quelques lignes par machine, rien à télécharger | Modèles 3D tout faits |
| Un seul moteur de rendu pour toute l'app | Textures préparées une fois ; les téléphones limitent le nombre de moteurs | Un moteur par écran |
| `vite-plugin-pwa` | Génère la liste des fichiers à garder et leur mise à jour | Service worker écrit à la main |

## 4. Du fichier de données au mouvement

Une animation est une suite de **poses** (des angles, en degrés) reliées par des **phases** (un nom et une durée).

```mermaid
flowchart TB
  T[Temps qui passe] --> F[Phase en cours et progression, de 0 à 1]
  F --> D[Départ et arrivée adoucis]
  D --> I[Mélange des deux poses]
  I --> A1[1. Angles appliqués aux articulations]
  A1 --> A2[2. Corps ancré : hanches sur le siège, dos sur le tapis]
  A2 --> A3[3. Tête posée, si le personnage est allongé]
  A3 --> A4[4. Appuis tenus : pieds et mains à leur place exacte]
  A4 --> A5[5. Finitions : doigts, torsion des avant-bras, cheveux]
  A5 --> A6[6. Machines ajustées sur le corps]
```

1. **Angles** (cinématique directe). Chaque segment entraîne les suivants : plier la hanche déplace la jambe et le pied.
2. **Ancrage.** Un point du corps est placé dans la scène. Avec `contact`, le corps descend jusqu'à toucher la surface,
   ce qui convient à des morphologies différentes.
3. **Appuis** (cinématique inverse). Le pied ou la main a une place imposée ; le programme calcule l'angle du genou et de la
   hanche, ou du coude et de l'épaule, à partir de la longueur des deux segments.
4. **Machines.** Leurs parties mobiles suivent les mains, les pieds ou les genoux. Le corps commande, la machine suit :
   il n'y a qu'un mouvement à régler.

Cas particuliers :

- **Côté droit** : `miroir.js` inverse l'animation du côté gauche, machines comprises. Un exercice se décrit une seule fois.
- **Farmer walk** : la marche passe par huit poses sans marquer d'arrêt, et c'est le sol qui défile.
- **Exercices tenus** : pendant le minuteur, le personnage tient la position aussi longtemps que l'utilisateur.
- **Écarts de morphologie** : `ajustements` corrige quelques degrés pour un personnage donné.

## 5. Personnages

Nolan, Maya, Malo et Inés partent des modèles MakeHuman, placés dans le domaine public (CC0).
`outils/personnages/fabriquer.py` règle la morphologie, le visage, la peau, la coiffure et la tenue, puis écrit un fichier
`.glb` d'environ 2 Mo. Les quatre ont le même squelette et la même longueur de jambe : une animation convient à tous. Malo et
Inés suivent en plus un portrait de face, traité par `portrait.py`.

## 6. Parcours et mode séance

```mermaid
stateDiagram-v2
  [*] --> Accueil
  Accueil --> Programme : choisir
  Programme --> Exercice : consulter un exercice
  Exercice --> Programme : retour
  Programme --> Serie : démarrer ou reprendre
  state "Série ou maintien" as Serie
  Serie --> Repos : série terminée
  Repos --> Serie : fin du repos, même exercice ou suivant
  Serie --> Programme : quitter, la séance est gardée
  Serie --> Bilan : dernier exercice
  Bilan --> Serie : finir ce qui reste
  Bilan --> Accueil : terminer
```

- La dernière série d'un exercice ouvre aussitôt le suivant : le mouvement est visible pendant le repos.
- Chaque série validée est enregistrée. Une séance interrompue reprend au même endroit pendant 24 h.
- Le minuteur se fonde sur l'heure réelle, pas sur un décompte : il reste juste si l'onglet passe en arrière-plan.
- La fin du repos est signalée par un son, un signal visuel et, sur Android, une vibration.
- L'écran reste allumé pendant la séance, si le navigateur le permet.
- L'adresse contient l'écran ouvert (`#seance-a/3`) : le bouton retour et le rechargement fonctionnent.

## 7. Installation et hors ligne

```mermaid
sequenceDiagram
  participant U as Appareil
  participant R as Réserve locale
  participant H as Hébergement
  U->>H: première visite
  H-->>U: application affichée
  H-->>R: tous les fichiers (environ 9 Mo)
  Note over U,H: ensuite, tout se lit depuis la réserve, même sans réseau
  U->>H: y a-t-il une nouvelle version ?
  H-->>R: nouveaux fichiers, préparés à part
  Note over U,H: appliqués à l'accueil, jamais en pleine séance
```

- Les quatre personnages sont mis en réserve dès la première visite : on peut en changer sans réseau.
- L'accueil l'annonce quand tout est enregistré.
- Une mise à jour recharge la page. Elle attend donc que l'utilisateur soit à l'accueil.
- La réserve n'existe que dans la version construite (`npm run build`), pas avec `npm run dev`.

## 8. Contrôles

| Contrôle | Commande ou page | Ce qu'il garantit |
| --- | --- | --- |
| Données | `npm run verifier` | Références valides, séries et répétitions présentes, deux erreurs par exercice |
| Postures | `npm run verifier` | Dos neutre, angles possibles, genoux dans l'axe des pieds, appuis immobiles |
| Contacts | `npm run verifier` | Le corps ne traverse ni le sol ni les machines |
| Image | `/outils/planche.html` | Le mouvement paraît juste, sous plusieurs angles |

Le contrôle des postures place chaque animation à 80 instants, sur les quatre personnages et des deux côtés quand l'exercice
se fait par côté. Il ne remplace pas l'œil : chaque animation a aussi été relue sur des planches d'images.
Pour aller plus vite, on peut n'en contrôler qu'une : `node outils/verifier.js presse`.

Ce contrôle tourne aussi à chaque publication (`.github/workflows/publier.yml`) : une erreur dans `exercises.json` bloque la
mise en ligne, et la version précédente reste en place.

## 9. Ajouter ou modifier un exercice

1. **Changer un texte, des séries ou un repos** : modifier `programmes` ou `exercices` dans `exercises.json`.
2. **Ajouter un mouvement** : partir de l'animation la plus proche dans `animations`, changer les poses et les phases.
3. **Ajouter une machine** : une fonction dans `src/accessoires/machines.js`, appelée par son nom dans `accessoires`.
4. **Contrôler** : `node outils/verifier.js nom-de-l-animation`, puis la planche sous les trois vues.
5. **Relier** : une entrée dans `exercices`, puis une prescription dans un programme.

## 10. Limites connues

- Les conseils sont généraux et ne remplacent pas un avis médical ou l'œil d'un coach.
- Les machines sont des silhouettes : réglages et encombrement varient d'une salle à l'autre.
- Sur iPhone, un site ne peut pas faire vibrer l'appareil, et le son peut être coupé par le mode silencieux.
- Les durées de séance sont des estimations, sans échauffement ni attente des machines.
