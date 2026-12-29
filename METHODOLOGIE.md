# Méthodologie

Comment Muscu 3D est construite, et pourquoi. Le détail de chaque donnée et de chaque constante est dans
[VARIABLES.md](VARIABLES.md).

## 1. But et contraintes

Planifier l'entraînement de triathlon, semaine par semaine, jusqu'à la course visée. Montrer comment exécuter chaque exercice de quatre programmes (Routine dos, Séance A, Séance B1, Séance B2), puis
accompagner la séance (séries, maintiens, repos) et garder les charges dans un journal pour suivre la progression.

| Contrainte | Réponse |
| --- | --- |
| Aucun serveur à gérer, offres gratuites | Fichiers statiques sur GitHub Pages, base et connexion chez Supabase |
| Données privées | Connexion obligatoire, accès contrôlé par la base ligne par ligne |
| Mêmes données sur ordinateur et téléphone | Copie sur chaque appareil, synchronisée avec la base |
| Utilisable à la salle, réseau faible ou absent | Application installable, fichiers et données en réserve sur l'appareil |
| Exercices modifiables à la main | Textes et animations dans un seul fichier, `public/exercises.json` |
| Ordinateur et téléphone | Souris, clavier et doigt ; quatre mises en page |
| Postures crédibles | Squelette articulé, appuis tenus, contrôle automatique et contrôle visuel |

## 2. Vue d'ensemble

```mermaid
flowchart LR
  D[main.js<br>démarrage] --> X[socle<br>connexion, réserve,<br>synchronisation]
  X <--> B[(Supabase)]
  D --> N[app.js<br>adresses et accueil]
  N --> M[musculation/index.js]
  N --> C[planification/index.js]
  C --> CE[écrans<br>calendrier, séance,<br>modèles, objectifs]
  CE --> CS[services<br>calculs, glisser-déposer]
  CE <--> X
  X -- programmes et réglages --> M
  J[exercises.json] --> M
  G[personnages .glb] --> P[personnage.js]
  M --> E[écrans<br>programmes, journal,<br>exercice, bilan]
  E --> S[scene.js<br>rendu et caméra]
  E --> V[vignettes.js<br>images fixes]
  V --> S
  S --> L[lecteur.js<br>temps et phases]
  L --> O[pose.js<br>angles, ancrage, appuis]
  P --> O
  S --> A[accessoires<br>machines, haltères]
  O -. position du corps .-> A
  E --> R[services<br>minuteur, maintiens,<br>son, séance]
  R --> X
```

| Dossier | Rôle |
| --- | --- |
| `src/main.js` | Démarrage : connexion, premier chargement, ouverture de l'app |
| `src/app.js`, `src/accueil.js` | Assemble les modules ; écran du jour |
| `src/socle/` | Commun à tous les modules : connexion, compte, réserve, tables de l'appareil, synchronisation, navigation, fenêtres de saisie, dates, hors ligne, style |
| `src/modules/planification/` | Calendrier, séances prévues, modèles de semaine, blocs et courses |
| `src/modules/musculation/` | Programmes, exercices animés, mode séance et journal |
| `… /index.js` | Reconnaît les adresses du module, ouvre le bon écran |
| `… /ecrans/` | Un fichier par écran ; `commun.js` pour ce qu'ils partagent |
| `… /scene/` | Lumière, caméra, boucle de rendu, vignettes |
| `… /mannequin/` | Personnage, poses, lecture des animations, miroir gauche/droite |
| `… /accessoires/` | Machines et matériel, assemblés à partir de formes simples |
| `… /services/` | Minuteur, maintiens, son, écran allumé, séance, choix des programmes, calculs de progression |
| `supabase/migrations/` | Tables et règles d'accès de la base, à exécuter dans l'ordre |
| `tests/` | Tests automatiques |
| `outils/` | Contrôles et fabrication ; rien de ce dossier n'est publié |

Un module peut se servir du socle, jamais l'inverse. Deux modules ne se connaissent pas : `app.js` donne à la planification la
liste des programmes de musculation.

## 3. Choix techniques

| Choix | Raison | Écarté |
| --- | --- | --- |
| JavaScript sans framework | Une dizaine d'écrans simples, peu d'état partagé | React, Vue : plus lourds, sans bénéfice ici |
| Three.js | 3D temps réel dans le navigateur, caméra libre | Vidéos : angle fixe, lourdes, impossibles à retoucher |
| Vite | Serveur local immédiat, un seul fichier JavaScript optimisé | Aucun outil : trop de fichiers à charger |
| Animations en angles, dans le JSON | Lisibles et modifiables sans logiciel 3D | Captures de mouvement : difficiles à corriger |
| Machines en formes simples | Quelques lignes par machine, rien à télécharger | Modèles 3D tout faits |
| Un seul moteur de rendu pour toute l'app | Textures préparées une fois ; les téléphones limitent le nombre de moteurs | Un moteur par écran |
| Supabase | Base, connexion et règles d'accès dans une seule offre gratuite | Firebase : base sans tables reliées |
| Compte créé à la main, avec mot de passe | Un seul utilisateur ; un lien reçu par e-mail s'ouvrirait dans Safari, pas dans l'app installée | Inscription, lien par e-mail |
| Exercices et animations dans le dépôt, pas en base | Le contrôle des postures bloque une erreur avant la mise en ligne ; en base, elle passerait | Tout le contenu en base |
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
  Accueil --> Programme : séance du jour
  Accueil --> Programmes : onglet Muscu
  Programmes --> Programme : choisir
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
- Chaque série validée est enregistrée. Une séance interrompue reprend au même endroit pendant 24 h, sur cet appareil ou sur
  un autre.
- Le minuteur se fonde sur l'heure réelle, pas sur un décompte : il reste juste si l'onglet passe en arrière-plan.
- La fin du repos est signalée par un son, un signal visuel et, sur Android, une vibration.
- L'écran reste allumé pendant la séance, si le navigateur le permet.
- L'adresse contient l'écran ouvert (`#seance-a/3`) : le bouton retour et le rechargement fonctionnent.

### Journal

```mermaid
flowchart LR
  A[Dernière séance<br>du même exercice] --> B[Charge proposée]
  P[Programme] --> C[Répétitions proposées]
  B --> S[Série terminée]
  C --> S
  E[Effort ressenti,<br>facultatif] --> S
  S --> J[(Journal)]
  J --> H[Séances]
  J --> G[Progression<br>par exercice]
  J --> A
```

- **Rien à saisir quand rien ne change** : la charge proposée est celle de la dernière fois, série par série. Si la charge du
  jour s'en écarte, la série suivante reprend celle qui vient d'être faite. Il ne reste qu'à appuyer sur « Série terminée ».
- **La dernière fois** se cherche d'abord dans le même programme : 3 × 12 et 4 × 8 ne se font pas à la même charge.
- **Corriger** : appuyer sur le numéro d'une série déjà faite. La correction est enregistrée aussitôt.
- **Maintiens** : notés tout seuls, une fois la série tenue de chaque côté.
- **Progression** : la charge la plus lourde de chaque séance. Sans charge, le total de la séance en secondes, en mètres ou en
  répétitions. La courbe place les séances à leur date : une pause se voit.
- **Supprimer une séance** la retire de tous les appareils.
- Sur téléphone, la vitesse de lecture est masquée pendant la saisie, pour que le bouton reste visible sans défiler.

## 7. Planification

```mermaid
flowchart LR
  A[Semaine remplie<br>une première fois] -- enregistrer --> M[(Modèle)]
  M -- poser --> S[Nouvelle semaine]
  P[Semaine précédente] -- poser --> S
  S --> G[Ajuster : glisser,<br>modifier, ajouter]
  J[Lieu et train<br>du jour] --> G
  B[Blocs et courses] --> C[Calendrier]
  G --> C
  C --> H[Accueil : aujourd'hui,<br>demain, prochaine course]
```

- **Un modèle est une copie** de la semaine : séances, lieux et trains. Le changer ensuite ne touche pas les semaines déjà posées.
- **Une semaine vide propose les modèles** et la semaine précédente. S'il y a déjà des séances, l'app demande s'il faut les
  garder ou les remplacer.
- **Glisser-déposer** : à la souris, ou après un appui long au doigt, pour que la page continue de défiler normalement. Au
  clavier, ou pour une autre semaine, la date se change dans la fiche de la séance.
- **Tout peut s'annuler** pendant 8 secondes : pose d'un modèle, déplacement, suppression.
- **Durée calculée** quand elle n'est pas saisie : d'après le programme de musculation, ou d'après les étapes si toutes sont en
  temps. La dernière répétition d'une série n'a pas de récupération.
- **Lieux** : une séance liée à un lieu affiche une alerte si l'on est ailleurs ce jour-là. Sans lieu, elle se fait n'importe où.
- **Sports** : une couleur chacun, choisie pour rester distincte en cas de daltonisme, et toujours avec le nom ou l'initiale.
- Prévu et réalisé restent deux choses séparées : la colonne `statut` attend l'import des activités.

## 8. Installation et hors ligne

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
- La réserve de fichiers ne contient pas les données : celles-ci suivent le chemin de la partie 8.
- Une mise à jour recharge la page. Elle attend donc que l'utilisateur soit à l'accueil.
- La réserve n'existe que dans la version construite (`npm run build`), pas avec `npm run dev`.

## 9. Données et synchronisation

L'app lit et écrit toujours sur l'appareil. La base suit, en arrière-plan : aucun écran n'attend le réseau, sauf la première
connexion.

```mermaid
sequenceDiagram
  participant E as Écrans
  participant R as Réserve (appareil)
  participant B as Base Supabase
  E->>R: modification, datée et mise en attente
  R-->>E: disponible aussitôt
  Note over R,B: 1,5 s après la dernière modification,<br>au retour du réseau, à l'ouverture de l'app
  R->>B: modifications en attente
  B-->>B: refuse une date plus ancienne que la sienne
  B->>R: programmes et réglages
  R-->>E: écran redessiné si quelque chose a changé
```

- **Le plus récent l'emporte**, réglage par réglage. Un téléphone resté hors ligne n'écrase pas ce qui a été fait depuis sur
  l'ordinateur. La règle est appliquée sur l'appareil (`fusion.js`) et dans la base (`garder_le_plus_recent`).
- **Une modification sort de l'attente quand la base l'a reçue**, pas avant. Refaite pendant l'envoi, elle y reste.
- **Aucun redessin pendant un exercice ou une saisie** : les nouveautés attendent l'écran suivant ou la fermeture de la fenêtre.
- **Première connexion** : si la base est vide, les programmes de départ y sont copiés d'un seul bloc. Les réglages de l'app
  d'avant la base sont repris, mais cèdent devant ceux que la base aurait déjà.

### Les tables ligne à ligne

Le journal, les séances prévues, les jours, les blocs, les courses et les modèles grossissent avec les années : environ 6 000
séries par an pour le journal seul. `collection.js` leur applique les mêmes règles, ligne par ligne, avec trois différences :

| Point | Choix | Raison |
| --- | --- | --- |
| Sur l'appareil | IndexedDB, avec une copie en mémoire | Le stockage simple est limité à quelques mégaoctets |
| À la lecture | Seulement ce que la base a reçu depuis la dernière fois, par pages | Relire des années à chaque ouverture serait lent |
| À la suppression | La ligne est marquée, pas effacée | Un appareil resté hors ligne doit apprendre qu'elle a disparu |

Ajouter une table demande une migration et une entrée dans `socle/donnees.js` : l'envoi, la lecture, l'effacement à la
déconnexion et l'export suivent. Une table en panne n'empêche pas les autres de se synchroniser.

### Connexion

```mermaid
stateDiagram-v2
  [*] --> Connexion : aucune session sur l'appareil
  [*] --> App : session gardée, même sans réseau
  Connexion --> App : adresse et mot de passe
  App --> Connexion : session fermée par la base, au passage à l'accueil
  App --> Connexion : se déconnecter, l'appareil est vidé
```

- Une session fermée par la base ne coupe jamais une séance : la connexion est redemandée à l'accueil, sans perte.
- Se déconnecter envoie ce qui attend, efface l'appareil, puis ferme la session. S'il reste des modifications, l'app demande confirmation.
- Se connecter avec un autre compte efface d'abord les données du précédent.

### Protection

- Chaque table a une règle d'accès : un compte ne voit et ne modifie que ses lignes. Sans connexion, tout est refusé.
- La clé publique est visible dans l'app publiée, c'est son rôle : elle ne donne aucun droit sans connexion. La construction
  s'arrête si on lui donne une clé secrète à la place (`outils/configuration.js`).
- Les textes venus de la base sont affichés tels quels, jamais interprétés comme du code (`echapper`).
- « Exporter mes données », à l'accueil, télécharge tout dans un fichier JSON.

## 10. Contrôles

| Contrôle | Commande ou page | Ce qu'il garantit |
| --- | --- | --- |
| Synchronisation | `npm test` | Le plus récent l'emporte, rien ne sort de l'attente trop tôt |
| Progression | `npm test` | Charge proposée, meilleure séance et résumés justes sur des données d'exemple |
| Planification | `npm test` | Dates, volumes, durées, modèles et déplacements justes sur des données d'exemple |
| Configuration | `npm test`, `npm run build` | Adresse et clé présentes, clé secrète refusée |
| Données | `npm run verifier` | Références valides, séries et répétitions présentes, deux erreurs par exercice |
| Postures | `npm run verifier` | Dos neutre, angles possibles, genoux dans l'axe des pieds, appuis immobiles |
| Contacts | `npm run verifier` | Le corps ne traverse ni le sol ni les machines |
| Image | `/outils/planche.html` | Le mouvement paraît juste, sous plusieurs angles |

Le contrôle des postures place chaque animation à 80 instants, sur les quatre personnages et des deux côtés quand l'exercice
se fait par côté. Il ne remplace pas l'œil : chaque animation a aussi été relue sur des planches d'images.
Pour aller plus vite, on peut n'en contrôler qu'une : `node outils/verifier.js presse`.

Tests et contrôles tournent aussi à chaque publication (`.github/workflows/publier.yml`) : une erreur bloque la mise en ligne,
et la version précédente reste en place.

Un programme modifié dans la base échappe à `npm run verifier`. La base refuse donc elle-même les valeurs impossibles (séries à
zéro, répétitions et durée à la fois), et l'app écarte un exercice absent de `exercises.json`.

## 11. Ajouter ou modifier un exercice

1. **Changer des séries ou un repos** : tables `prescriptions` et `programmes`, dans Supabase → Table Editor.
   **Changer un texte d'exercice** : `exercices` dans `exercises.json`.
2. **Ajouter un mouvement** : partir de l'animation la plus proche dans `animations`, changer les poses et les phases.
3. **Ajouter une machine** : une fonction dans `src/accessoires/machines.js`, appelée par son nom dans `accessoires`.
4. **Contrôler** : `node outils/verifier.js nom-de-l-animation`, puis la planche sous les trois vues.
5. **Relier** : une entrée dans `exercices`, puis, une fois l'app publiée, une ligne dans `prescriptions`.

## 12. Limites connues

- Les programmes se modifient dans le tableau de bord de Supabase : l'app n'a pas encore d'écran pour cela.
- Le contenu d'une séance se saisit à la main : l'app ne lit pas le plan d'un site d'entraînement.
- Une charge se note comme l'utilisateur la compte, par haltère ou au total : l'important est de garder la même habitude.
- Pour départager deux modifications, l'app se fie à l'horloge des appareils.
- Une séance menée en même temps sur deux appareils garde l'avancée du dernier qui a validé une série.
- Les conseils sont généraux et ne remplacent pas un avis médical ou l'œil d'un coach.
- Les machines sont des silhouettes : réglages et encombrement varient d'une salle à l'autre.
- Sur iPhone, un site ne peut pas faire vibrer l'appareil, et le son peut être coupé par le mode silencieux.
- Les durées de séance sont des estimations, sans échauffement ni attente des machines.
