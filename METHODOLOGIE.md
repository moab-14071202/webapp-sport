# Méthodologie

Comment Horizon est construite, et pourquoi. Le détail de chaque donnée et de chaque constante est dans
[VARIABLES.md](VARIABLES.md). L'interface est décrite dans la [partie 17](#17-interface).

## 1. But et contraintes

Planifier l'entraînement de triathlon, semaine par semaine, jusqu'à la course visée, et le comparer à ce que la montre a
enregistré. Suivre l'évolution : volume, intensité, charge, efficacité, tests. Dire chaque jour s'il vaut mieux alléger, d'après
la nuit, la charge et les douleurs. Savoir quoi manger pendant les séances longues, et garder un journal des repas. Montrer comment exécuter chaque exercice de quatre programmes (Routine dos, Séance A, Séance B1, Séance B2), puis
accompagner la séance (séries, maintiens, repos) et garder les charges dans un journal pour suivre la progression.

| Contrainte | Réponse |
| --- | --- |
| Aucun serveur à gérer, offres gratuites | Fichiers statiques sur GitHub Pages, base et connexion chez Supabase |
| Aucune saisie après une sortie | Import automatique depuis Garmin Connect, rapproché de la séance prévue |
| Données privées | Connexion obligatoire, accès contrôlé par la base ligne par ligne |
| Mêmes données sur ordinateur et téléphone | Copie sur chaque appareil, synchronisée avec la base |
| Utilisable à la salle, réseau faible ou absent | Application installable, fichiers et données en réserve sur l'appareil |
| Exercices modifiables à la main | Textes et animations dans un seul fichier, `public/exercises.json` |
| Ordinateur et téléphone | Souris, clavier et doigt ; barre d'onglets sur téléphone, menu sur ordinateur |
| Postures crédibles | Squelette articulé, appuis tenus, contrôle automatique et contrôle visuel |

## 2. Vue d'ensemble

```mermaid
flowchart LR
  D[main.js<br>démarrage] --> X[socle<br>connexion, réserve,<br>synchronisation]
  X <--> B[(Supabase)]
  GC[Garmin Connect] --> F[fonction<br>importer-garmin] --> B
  X -. demande l'import .-> F
  D --> N[app.js<br>adresses et accueil]
  N --> M[musculation/index.js]
  N --> C[planification/index.js]
  C --> CE[écrans<br>calendrier, séance,<br>modèles, objectifs,<br>réalisé]
  CE --> CS[services<br>calculs, rapprochement,<br>glisser-déposer]
  CE <--> X
  N --> AN[analyse/index.js]
  AN --> AE[écrans<br>analyse, courbes, tests]
  AE --> AS[services<br>calculs]
  AE <--> X
  N --> SA[sante/index.js]
  SA --> SE[écrans<br>feu, ressenti, santé]
  SE --> SS[services<br>récupération]
  SE <--> X
  N --> NU[nutrition/index.js]
  NU --> NE[écrans<br>nutrition, repas,<br>saisie, repères]
  NE --> NS[services<br>calculs, recherche]
  NE <--> X
  AL[aliments.json] --> NS
  N --> AT[assistants/index.js<br>accord et accès]
  IA[IA de la personne] <--> FA[fonction<br>assistant] <--> B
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
| `src/app.js`, `src/accueil.js`, `src/reglages.js` | Assemble les modules ; écran du jour ; « Compte et réglages » |
| `src/socle/` | Commun à tous les modules : connexion, compte, réserve, tables de l'appareil, synchronisation, import Garmin, navigation, fenêtres et champs de saisie, sports et mesures, dates, calcul de la charge, glucides des séances, produits, courbes, hors ligne |
| `src/socle/style/`, `apparence.js`, `dessin.js`, `silhouette.js`, `icones.js` | Interface : teintes et feuilles de style, ambiance choisie, éléments communs, dessin des séances, icônes |
| `src/modules/planification/` | Calendrier, séances prévues, modèles de semaine, blocs et courses, activités et suivi |
| `src/modules/analyse/` | Charge, volume, zones, efficacité et tests de forme |
| `src/modules/sante/` | Feu du jour, douleurs et poids, page Santé |
| `src/modules/nutrition/` | Repas, total du jour, repères de glucides, recherche d'aliments |
| `src/modules/assistants/` | Page « Mes assistants » et écran d'accord |
| `src/modules/musculation/` | Programmes, exercices animés, mode séance et journal |
| `… /index.js` | Reconnaît les adresses du module, ouvre le bon écran |
| `… /ecrans/` | Un fichier par écran ; `commun.js` pour ce qu'ils partagent |
| `… /scene/` | Lumière, caméra, boucle de rendu, vignettes |
| `… /mannequin/` | Personnage, poses, lecture des animations, miroir gauche/droite |
| `… /accessoires/` | Machines et matériel, assemblés à partir de formes simples |
| `… /services/` | Minuteur, maintiens, son, écran allumé, séance, choix des programmes, calculs de progression |
| `supabase/migrations/` | Tables et règles d'accès de la base, appliquées dans l'ordre |
| `supabase/functions/importer-garmin/` | Fonction serveur : lit Garmin, range activités et mesures de santé dans la base |
| `supabase/functions/assistant/` | Fonction serveur : ouvre les données à une IA autorisée |
| `supabase/config.toml` | Fonctions que Supabase publie |
| `tests/` | Tests automatiques |
| `outils/` | Contrôles et fabrication ; rien de ce dossier n'est publié |

Un module peut se servir du socle, jamais l'inverse. Deux modules ne se connaissent pas : `app.js` donne à la planification la
liste des programmes de musculation, et `accueil.js` réunit le feu du module Santé, la nutrition et les séances de la
planification. Ce qui sert à deux modules, comme le calcul de la charge ou les glucides d'une séance, est dans le socle.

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
  E[Effort ressenti,<br>facultatif, pendant le repos] --> J
  S --> J[(Journal)]
  J --> H[Séances]
  J --> G[Progression<br>par exercice]
  J --> A
```

- **Rien à saisir quand rien ne change** : la charge proposée est celle de la dernière fois, série par série. Si la charge du
  jour s'en écarte, la série suivante reprend celle qui vient d'être faite. Il ne reste qu'à appuyer sur « Série terminée ».
- **La dernière fois** se cherche d'abord dans le même programme : 3 × 12 et 4 × 8 ne se font pas à la même charge.
- **L'effort se note pendant le repos**, pas avant : la série vient d'être faite, et le bouton principal reste seul à l'écran
  pendant l'effort. Une seconde touche sur le même chiffre l'efface.
- **Prolonger le repos** : « + 30 s », autant de fois que nécessaire.
- **Corriger** : appuyer sur le trait d'une série déjà faite. La correction est enregistrée aussitôt.
- **Maintiens** : notés tout seuls, une fois la série tenue de chaque côté.
- **Progression** : la charge la plus lourde de chaque séance. Sans charge, le total de la séance en secondes, en mètres ou en
  répétitions. La courbe place les séances à leur date : une pause se voit.
- **Supprimer une séance** la retire de tous les appareils.
- Sur téléphone, les consignes, le repos et la vitesse s'ouvrent avec « Conseils » : le bouton principal reste visible sans défiler.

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
- **Prévu et réalisé restent deux choses séparées** : une séance n'est jamais réécrite par ce qui a été fait.

### Import des activités

```mermaid
sequenceDiagram
  participant M as Montre
  participant G as Garmin Connect
  participant A as App
  participant F as Fonction importer-garmin
  participant B as Base Supabase
  M->>G: sortie enregistrée
  Note over A: ouverture, retour dans l'app,<br>retour du réseau, puis toutes les 10 min
  A->>F: importer, avec la session
  F->>G: clé personnelle, puis activités depuis 30 jours
  G-->>F: résumés, puis effort et fichier FIT
  F->>B: lignes nouvelles, changées ou disparues
  F-->>A: combien de nouvelles, combien à détailler
  A->>B: lecture habituelle
  A->>A: rapprochement et statuts
```

**Pourquoi Garmin et non Strava.** Les conditions de l'API Strava, dans leur version du 1er juin 2026, interdisent de garder
des données plus de 7 jours (Policy 6.2) et d'en tirer des analyses (5.4) : un historique et un suivi de charge y seraient
impossibles. L'[API personnelle de Garmin](https://developer.garmin.com/gc-developer-program/personal/personal-faq/) permet à
chacun de lire, conserver et analyser ses propres données pour un usage privé et non commercial. Les données viennent aussi
directement de la montre, sans intermédiaire.

- **La clé reste côté serveur**, dans les secrets de Supabase. Ni l'app, ni le dépôt, ni la base ne la contiennent.
- **La fonction écrit avec la session de la personne** : les règles d'accès de la base s'appliquent aussi à elle.
- **Premier import** : un an d'historique. Les résumés arrivent d'un coup ; effort et tours suivent, 6 activités à la fois, les
  plus récentes d'abord, pour ménager Garmin.
- **Imports suivants** : les 30 derniers jours sont relus. Une activité renommée ou corrigée chez Garmin est mise à jour, une
  activité supprimée disparaît. Une réponse vide n'efface rien.
- **Les tours viennent du fichier FIT**, que l'API fournit à part. `fit.js` ne lit que ce qu'il faut de ce format ; son
  résultat a été comparé à celui de l'outil officiel de Garmin.
- **À vélo, la durée est le temps roulé**, comme dans Strava : une montre oubliée à l'arrêt ne gonfle plus le volume. Le temps
  total est gardé à part. Les activités importées avant ce choix sont relues une fois chez Garmin.
- **Le vélo électrique n'est pas du vélo** : rangé dans « autre », il reste visible au calendrier, mais n'entre ni dans le volume, ni
  dans les zones, ni dans l'efficacité, et ne valide pas une séance de vélo prévue. Sa charge, mesurée par la montre, compte.
- **Un petit trajet à vélo est traité de même** : moins de 10 km dehors, sans cadence ni puissance. Un vélo électrique enregistré
  comme un vélo normal est ainsi reconnu. Une vraie sortie courte sans aucun capteur le serait aussi.
- **Un multisport** compte par ses parties (natation, vélo, course), pas une seconde fois par son total.
- **En cas de panne**, l'accueil dit pourquoi (clé expirée, Garmin qui limite ou ne répond pas) et l'app garde ce qu'elle a.

### Rapprochement du prévu et du réalisé

```mermaid
flowchart TD
  A[Activité] --> B{Séance choisie<br>à la main ?}
  B -- oui --> L[Liée à cette séance]
  B -- aucune --> N[Non prévue]
  B -- automatique --> C{Même jour,<br>même sport ?}
  C -- non --> N
  C -- oui --> D[Séance à la durée la plus proche] --> L
  L --> E{Durée réelle}
  E -- 80 % du prévu ou plus --> F[Faite]
  E -- moins --> P[Partielle]
  S[Séance sans activité,<br>jour passé] --> R[Manquée]
```

- **Un choix fait à la main l'emporte toujours** : lien vers une séance, même d'un autre jour, « Aucune », ou statut de la séance.
- **Plusieurs activités pour une séance** : un échauffement enregistré à part s'ajoute s'il rapproche de la durée prévue.
- **Musculation** : une séance du journal suffit pour « faite », puisque la durée d'un programme n'est qu'une estimation.
- **Le jour même**, une séance sans activité reste prévue ; elle n'est manquée que le lendemain.
- **Les statuts sont recalculés à l'affichage**, jamais enregistrés : déplacer une séance ou corriger une durée suffit à les
  mettre à jour. Seul un statut choisi à la main est gardé.
- **Effort ressenti** : repris de la montre s'il y a été noté, modifiable dans l'app. L'import ne touche jamais aux notes ni à
  l'effort saisis, rangés dans une table à part.

## 8. Analyse

```mermaid
flowchart LR
  A[(activites)] --> V[Volume<br>par semaine et par sport]
  A --> Z[Zones<br>temps par intensité]
  A --> C[Charge<br>7 jours et 28 jours]
  S[(suivis<br>effort ressenti)] --> C
  A --> E[Efficacité<br>vitesse ou puissance<br>par battement]
  T[(tests)] --> F[Tests<br>FTP, CSS, 10 km]
  K[(courses<br>10 km officiels)] --> F
```

Rien n'est enregistré à part les tests : tous les chiffres sont recalculés à l'ouverture, à partir des activités importées. Une
activité corrigée chez Garmin corrige donc aussi l'analyse.

| Partie | Calcul |
| --- | --- |
| Suivi | Temps, distance ou charge, additionnés du lundi au dimanche, puis comparés à la même durée juste avant |
| Zones | Secondes passées dans chaque zone, additionnées. Les zones sont celles réglées dans Garmin Connect |
| Charge | Somme des 7 derniers jours, comparée à une semaine moyenne des 28 derniers |
| Efficacité, course | Mètres par minute ÷ fréquence cardiaque : mètres parcourus par battement |
| Efficacité, vélo | Puissance normalisée, sinon moyenne ÷ fréquence cardiaque |
| CSS | (temps du 400 m − temps du 200 m) ÷ 2, aux 100 m |
| FTP | 95 % de la puissance tenue 20 minutes |

### Suivre dans le temps

Une seule mesure à la fois, un seul sport à la fois : la courbe répond à une question, pas à dix.

- **Comparer à soi-même** : la ligne pointillée grise est la période d'avant, semaine pour semaine. Les deux totaux comptent le
  même nombre de jours, pour qu'un mardi ne soit pas comparé à un dimanche.
- **La semaine en cours est en pointillé** : elle n'est pas finie, elle ne doit pas ressembler à une chute.
- **Pas de distance tous sports confondus** : des kilomètres de vélo et de natation ne s'ajoutent pas.

### Lire la charge

```mermaid
flowchart LR
  R[Rapport<br>7 jours ÷ habitude] --> A[moins de 0,8<br>semaine allégée]
  R --> H[0,8 à 1,3<br>dans tes habitudes]
  R --> P[1,3 à 1,5<br>en hausse]
  R --> F[1,5 et plus<br>forte hausse]
```

- **La charge vient de la montre.** Quand elle manque, elle est estimée : minutes × effort ressenti × échelle. L'échelle est
  réglée sur les séances qui ont à la fois une charge et un effort, dès qu'il y en a 5. L'écran dit combien de séances sont
  estimées.
- **Pas de rapport avant 28 jours d'historique** : l'habitude serait sous-estimée, et la hausse exagérée.
- **Reprise** : après une semaine entière sans charge dans les 28 derniers jours, l'habitude est trop basse pour parler de forte
  hausse. L'écran parle alors de reprise.
- **Le rapport est un repère**, pas une prévision de blessure ; l'écran le dit aussi.

### Comparer ce qui est comparable

L'efficacité n'a de sens qu'entre sorties semblables. Sont écartées : celles de moins de 30 minutes, celles sans fréquence
cardiaque, les trails, et celles qui passent plus de 30 % du temps au-dessus de la zone 3 (fractionnés, courses). La courbe est
la moyenne des 28 jours précédents ; l'évolution affichée compare le premier et le dernier mois de la période, avec au moins
3 sorties dans chacun.

### Graphiques

- **Les valeurs s'écrivent au-dessus du graphique**, qui sert aussi de légende : rien n'est caché par le doigt.
- **Souris, doigt et flèches du clavier** lisent chaque point ; « Voir les chiffres » donne les mêmes données en tableau.
- **Un sport garde sa couleur** partout dans l'app, quel que soit le filtre.
- **Une seule échelle par graphique** : deux grandeurs différentes font deux graphiques.

## 9. Santé et récupération

```mermaid
flowchart LR
  G[Garmin<br>sommeil, VFC,<br>FC au repos, poids] --> M[(mesures)]
  T[Toi<br>douleur, poids, note] --> R[(ressentis)]
  M --> S[Signaux<br>de fatigue]
  A[(activites)] --> C[Charge<br>7 jours et habitude] --> S
  S --> F{Feu du jour}
  R --> F
  F --> H[Accueil<br>couleur, raisons]
  H -- orange ou rouge --> P[Alléger, décaler<br>ou repos]
  P -- si tu acceptes --> Q[(seances_prevues)]
  M --> E[Page Santé<br>courbes et historique]
  R --> E
```

### Les règles du feu

```mermaid
flowchart TD
  D{Douleur notée<br>aujourd'hui} -- 6 ou plus --> R[Rouge]
  D -- 3 à 5 --> O[Orange]
  D -- moins, ou rien --> S{Signaux allumés}
  S -- 3 ou 4 --> R
  S -- 2 --> O
  S -- 0 ou 1 --> K{Peut-on conclure ?}
  K -- oui --> V[Vert]
  K -- non --> G[Gris]
```

Trois signaux ou plus l'emportent aussi sur une douleur de 3 à 5 : la couleur la plus prudente gagne.

| Signal | S'allume quand | Pourquoi cette mesure |
| --- | --- | --- |
| VFC | La moyenne de 7 nuits passe sous la zone habituelle calculée par Garmin | Une seule nuit varie trop pour conclure |
| FC au repos | Au moins 5 battements de plus que la moyenne des 28 jours précédents | Comparée à toi-même, pas à une norme |
| Sommeil | Nuit de moins de 6 h | Simple à comprendre, sans dépendre d'un score |
| Charge | Les 7 derniers jours dépassent 1,3 fois l'habitude | Même calcul que l'onglet Analyse ; une reprise rapide compte aussi |

- **Gris plutôt que vert** : le feu n'est vert que si les mesures manquantes ne pourraient pas changer la couleur. Tant que la nuit
  n'est pas arrivée de Garmin, l'app le dit.
- **Une montre sans VFC reste utile** : une mesure absente depuis quatre semaines n'est plus attendue.
- **Une douleur gênante est redemandée** pendant une semaine : l'app ne la croit pas partie sans réponse.
- **Une douleur au même endroit depuis au moins 7 jours** affiche le conseil de consulter.
- **Rien ne change sans accord** : alléger (60 % de la durée, facile), décaler ou remplacer par du repos se choisit, puis s'annule
  pendant 8 secondes. Ce qui était prévu reste écrit dans la note de la séance.
- **Les seuils sont des repères** d'entraînement courants, choisis pour être simples. Ils ne posent aucun diagnostic.

### Mesures et saisies

- **Deux tables** : `mesures` pour la montre, `ressentis` pour la personne. Un import n'efface donc jamais une saisie.
- **Le poids saisi passe avant celui de Garmin** le même jour.
- **Import** : les 28 derniers jours d'abord, pour que le feu marche tout de suite, puis 28 jours de plus à chaque appel, jusqu'à un
  an. Ensuite, les 7 derniers jours sont relus : une montre envoie parfois une nuit en retard.
- **Chaque jour lu a sa ligne, même vide** : l'import sait ainsi jusqu'où il est remonté.
- **Une mesure refusée ou illisible** n'arrête ni les autres, ni les activités ; la page Santé dit laquelle manque.
- **La nuit compte pour le jour du réveil**, comme chez Garmin.

## 10. Nutrition

Deux questions simples : combien de glucides prendre pendant une séance, et qu'est-ce que j'ai mangé aujourd'hui. L'app montre
des quantités ; elle ne fixe ni régime, ni objectif de calories ou de poids.

```mermaid
flowchart LR
  C[aliments.json<br>table Ciqual, 3 484 aliments] --> Q[Recherche]
  P[(produits)] --> Q
  Q --> L[Lignes<br>aliment et quantité]
  H[(repas_habituels)] -- une touche --> L
  L --> R[(repas)]
  L --> V[(ravitaillements)]
  A[(activites)] -- durée réelle --> G[Glucides par heure]
  V --> G
  S[(seances_prevues)] -- durée prévue --> O[Objectif]
  O --> G
  R --> T[Total du jour]
  V --> T
```

### Glucides pendant l'effort

```mermaid
flowchart TD
  S{Vélo ou course ?} -- non --> N[Pas d'objectif]
  S -- oui --> D{Durée}
  D -- moins de 1 h --> N
  D -- 1 h à 2 h 30 --> M[30 à 60 g par heure]
  D -- plus de 2 h 30 --> L[60 à 90 g par heure]
```

- **Les repères** viennent de revues sur l'endurance : [30 à 60 g par heure pour les efforts longs, jusqu'à 90 g au-delà de
  2 h 30](https://pubmed.ncbi.nlm.nih.gov/21660838/), [selon la durée de l'effort](https://pubmed.ncbi.nlm.nih.gov/24791914/), et
  [un mélange de glucose et de fructose pour les apports élevés](https://pubmed.ncbi.nlm.nih.gov/23846824/). Ils se règlent dans l'app.
- **Avant** : la page d'une séance prévue dit combien emporter.
- **Après** : toute séance faite a sa ligne de glucides, quels que soient le sport et la durée, sur sa page et dans la page
  Nutrition. La même fenêtre s'ouvre partout, avec une seule question : combien de grammes ?
- **Les produits sont des raccourcis** : une touche par gel ou barre pris, qui ajoute ses grammes. Taper un nombre remplace le détail.
- **L'objectif** est recalculé avec la durée réelle. La réaction du ventre, facultative, aide à monter petit à petit avant la course.
- **0 est une réponse** : il compte 0 g par heure, alors qu'une séance sans saisie ne compte pas.
- **Une séance faite sans montre** se note aussi. Si son activité arrive plus tard de Garmin, la saisie la suit.

### Saisir un repas en moins d'une minute

- **Un repas habituel, ou celui de la veille, se note en deux touches** : le moment de la journée, puis le repas.
- **La recherche ignore accents, pluriels et ordre des mots.** Elle propose d'abord ce qui a déjà été noté, puis le cuit avant le
  cru et les noms simples avant les plats préparés. La dernière quantité est reprise.
- **Un produit absent se crée depuis la recherche**, en recopiant son étiquette une seule fois.
- **La recherche reste en haut de la fenêtre**, au-dessus du clavier du téléphone. Entrée passe à la suite, sans enregistrer trop tôt.

### Choix de données

| Choix | Raison | Écarté |
| --- | --- | --- |
| Table Ciqual de l'Anses, dans l'app | Officielle, gratuite, sous Licence Ouverte ; marche sans réseau (64 ko à télécharger) | Une base de produits en ligne : réseau obligatoire, valeurs saisies par le public |
| Valeurs recopiées dans chaque repas | Corriger un produit ou mettre la table à jour ne change pas le passé | Un lien vers l'aliment |
| Valeur inconnue gardée comme inconnue | Le total est alors annoncé comme un minimum | La compter pour zéro sans le dire |
| `ravitaillements` à part de `activites` | Un nouvel import n'efface jamais une saisie | Une colonne de plus dans l'activité |
| Poids dans la page Santé | Une seule source : la montre ou la saisie du jour | Un deuxième suivi |

## 11. Assistants

Une IA peut lire les données, conseiller et préparer le calendrier. Elle passe par une fonction serveur, `assistant`, qui parle le
protocole MCP, commun aux principales IA : une seule adresse à coller, sans code propre à l'une d'elles.

```mermaid
sequenceDiagram
  participant P as Personne
  participant I as Son IA
  participant F as Fonction assistant
  participant C as Connexion Supabase
  participant A as L'app
  P->>I: colle l'adresse
  I->>F: première demande, sans session
  F-->>I: refus, avec l'adresse où demander l'accord
  I->>C: s'inscrit et demande l'accord
  C->>A: ouvre l'écran d'accord
  P->>A: se connecte et autorise
  A->>C: accord
  C-->>I: session limitée à ce compte
  I->>F: lit, propose, ajoute des séances
```

### Ce qu'un assistant peut faire

```mermaid
flowchart LR
  I[IA] --> L[7 lectures<br>point, séances, activité,<br>évolution, santé,<br>musculation, nutrition]
  I --> E[3 écritures<br>ajouter, modifier,<br>supprimer]
  L --> S[Calculs de l'app<br>charge, feu, volume,<br>rapprochement]
  S --> T[(Toutes les tables)]
  E --> V{Aujourd'hui<br>ou plus tard ?}
  V -- oui --> Q[(seances_prevues)]
  V -- non --> X[Refus expliqué]
```

- **Les mêmes chiffres que l'app** : la fonction réutilise les calculs de `src/`, elle n'en a pas de copie.
- **Une lecture d'ensemble d'abord** : `faire_le_point` réunit la date, la course, la forme et trois semaines de séances. Une seule
  demande suffit souvent, et l'IA ne devine pas la date.
- **Le passé ne se modifie pas**, une date trop lointaine est refusée, une demande envoyée deux fois n'ajoute rien de plus.
- **Un refus dit pourquoi** : l'IA corrige sa demande au lieu d'inventer.
- **Ses consignes** lui demandent de proposer avant d'écrire, de citer les données, et de traiter les notes comme des informations,
  jamais comme des ordres.

### Protections

| Risque | Réponse |
| --- | --- |
| Une IA écrit ailleurs que dans le calendrier | La base refuse : sa session porte un `client_id`, et des règles d'accès lui interdisent tout sauf ajouter et changer des séances prévues |
| Un site se fait passer pour une IA connue | L'écran d'accord juge l'adresse de retour, pas le nom ; une adresse inconnue est bloquée |
| Un accord donné trop vite | L'écran dit ce qui sera possible, et l'accès se coupe dans « Mes assistants », avec effet immédiat sur la fonction |
| Un service autorisé change le mot de passe | Réglage « Require current password » de Supabase, à activer |

Une session déjà ouverte peut encore lire la base directement, sans la fonction, jusqu'à une heure après la coupure.

| Choix | Raison | Écarté |
| --- | --- | --- |
| Protocole MCP | Reconnu par plusieurs IA, elles appellent les outils d'elles-mêmes | Un fichier à exporter et à redonner à chaque fois |
| Accord avec la connexion de l'app | Aucune clé à copier, accès retirable un par un | Une clé secrète dans l'adresse |
| Bibliothèque officielle du protocole | Anciennes et nouvelles versions du protocole prises en charge | Protocole écrit à la main |
| Pas d'IA dans l'app | Aucun abonnement de plus, aucune clé payante à protéger | Un tchat intégré |

## 12. Installation et hors ligne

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
- La réserve de fichiers ne contient pas les données : celles-ci suivent le chemin de la partie 13.
- Une mise à jour recharge la page. Elle attend donc que l'utilisateur soit à l'accueil.
- La réserve n'existe que dans la version construite (`npm run build`), pas avec `npm run dev`.

## 13. Données et synchronisation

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
- **Une app fermée aussitôt après une saisie ne perd rien** : IndexedDB écrit en arrière-plan, donc la saisie est d'abord notée
  dans le stockage local, écrit sur-le-champ, puis en est retirée. Ce qui y reste est repris à l'ouverture suivante.
- **Aucun redessin pendant un exercice, une saisie ou un appui** : les nouveautés attendent l'écran suivant, la fermeture de la
  fenêtre ou le doigt levé.
- **Première connexion** : si la base est vide, les programmes de départ y sont copiés d'un seul bloc. Les réglages de l'app
  d'avant la base sont repris, mais cèdent devant ceux que la base aurait déjà.

### Les tables ligne à ligne

Le journal, les séances prévues, les activités et les autres tables datées grossissent avec les années : environ 6 000
séries par an pour le journal seul. `collection.js` leur applique les mêmes règles, ligne par ligne, avec trois différences :

| Point | Choix | Raison |
| --- | --- | --- |
| Sur l'appareil | IndexedDB, avec une copie en mémoire | Le stockage simple est limité à quelques mégaoctets |
| À la lecture | Seulement ce que la base a reçu depuis la dernière fois, par pages | Relire des années à chaque ouverture serait lent |
| À la suppression | La ligne est marquée, pas effacée | Un appareil resté hors ligne doit apprendre qu'elle a disparu |

Ajouter une table demande une migration et une entrée dans `socle/donnees.js` : l'envoi, la lecture, l'effacement à la
déconnexion et l'export suivent. Une table en panne n'empêche pas les autres de se synchroniser.

### Mise en ligne

```mermaid
flowchart LR
  P[Envoi sur main] --> GH[GitHub Actions<br>tests, contrôles, construction] --> S[Site publié]
  P --> SB[Supabase<br>intégration GitHub] --> M[Migrations nouvelles]
  SB --> F[Fonctions importer-garmin<br>et assistant]
```

Supabase retient les migrations déjà passées et n'exécute que les nouvelles. Une migration passée ne se modifie donc plus : une
correction demande un nouveau fichier. Site et base avancent chacun de leur côté ; tant qu'une table manque, l'app garde ses
données et réessaie.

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
- La fonction d'import refuse une demande sans session. Avec une session, elle importe les activités du propriétaire de la clé :
  les inscriptions doivent rester fermées.
- Les textes venus de la base sont affichés tels quels, jamais interprétés comme du code (`echapper`).
- « Exporter mes données », dans « Compte et réglages », télécharge tout dans un fichier JSON.

## 14. Contrôles

| Contrôle | Commande ou page | Ce qu'il garantit |
| --- | --- | --- |
| Synchronisation | `npm test` | Le plus récent l'emporte, rien ne sort de l'attente trop tôt |
| Progression | `npm test` | Charge proposée, meilleure séance et résumés justes sur des données d'exemple |
| Planification | `npm test` | Dates, volumes, durées, modèles et déplacements justes sur des données d'exemple |
| Import Garmin | `npm test` | Sports, unités, efforts et tours bien lus, santé reprise sans trou, pannes reconnues, rien d'effacé à tort |
| Interface | `npm test` | Silhouettes, semaines de préparation et choix d'apparence justes sur des données d'exemple |
| Rapprochement | `npm test` | Liens, statuts et volumes réalisés justes sur des données d'exemple |
| Analyse | `npm test` | Volume, zones, charge, efficacité et tests justes sur des données d'exemple |
| Nutrition | `npm test` | Objectif selon durée et sport, totaux, valeurs inconnues, table plausible, recherche |
| Assistants | `npm test` | Lectures, ajouts, refus, demande d'accord, adresses de retour reconnues |
| Santé | `npm test` | Chaque seuil juste avant et juste après, gris, douleurs, poids et séance allégée |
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

## 15. Ajouter ou modifier un exercice

1. **Changer des séries ou un repos** : tables `prescriptions` et `programmes`, dans Supabase → Table Editor.
   **Changer un texte d'exercice** : `exercices` dans `exercises.json`.
2. **Ajouter un mouvement** : partir de l'animation la plus proche dans `animations`, changer les poses et les phases.
3. **Ajouter une machine** : une fonction dans `src/accessoires/machines.js`, appelée par son nom dans `accessoires`.
4. **Contrôler** : `node outils/verifier.js nom-de-l-animation`, puis la planche sous les trois vues.
5. **Relier** : une entrée dans `exercices`, puis, une fois l'app publiée, une ligne dans `prescriptions`.

## 16. Limites connues

- Les programmes se modifient dans le tableau de bord de Supabase : l'app n'a pas encore d'écran pour cela.
- Le contenu d'une séance se saisit à la main : l'app ne lit pas le plan d'un site d'entraînement.
- L'import a lieu quand l'app est ouverte, pas en arrière-plan : une sortie apparaît quelques secondes après l'ouverture.
- Seules les activités présentes dans Garmin Connect arrivent. Une activité qui n'existe que dans Strava reste invisible.
- Le feu ne connaît que ce qui est mesuré ou noté : une maladie, un stress ou un voyage n'y entrent que par leurs effets.
- Une seule douleur se note par jour : la plus forte ; les autres vont dans la note.
- La zone habituelle de VFC vient de Garmin, qui demande environ trois semaines de nuits pour la calculer.
- Les aliments de la table sont des moyennes : une marque précise se crée comme produit. Les codes-barres ne se scannent pas.
- Un repas ne compte que ce qui est noté : le total d'un jour incomplet n'est pas ce qui a été mangé.
- Les repas notés dans Garmin ne sont pas importés.
- Une IA peut se tromper : ses séances se relisent dans le calendrier. L'app ne dit pas quelles séances elle a ajoutées.
- Le serveur d'accord de Supabase est encore en version d'essai (bêta).
- La clé Garmin dure un an au plus : l'app prévient quand elle est refusée, il faut alors en créer une autre.
- Garmin ne publie pas ses limites de fréquence ; l'app espace ses demandes et réessaie plus tard.
- La charge de Garmin et celle de Strava ne se calculent pas de la même façon : seuls durées et distances se comparent.
- La chaleur, le vent et le relief font varier l'efficacité sans que la forme change.
- Un effort modifié dans Garmin après l'import n'est pas relu ; il se change dans l'app.
- Une charge se note comme l'utilisateur la compte, par haltère ou au total : l'important est de garder la même habitude.
- Pour départager deux modifications, l'app se fie à l'horloge des appareils.
- Une séance menée en même temps sur deux appareils garde l'avancée du dernier qui a validé une série.
- Les conseils sont généraux et ne remplacent pas un avis médical ou l'œil d'un coach.
- Les machines sont des silhouettes : réglages et encombrement varient d'une salle à l'autre.
- Sur iPhone, un site ne peut pas faire vibrer l'appareil, et le son peut être coupé par le mode silencieux.
- Les durées de séance sont des estimations, sans échauffement ni attente des machines.
- La silhouette d'une séance se déduit de ses mots (« seuil », « Z2 », « facile ») : une consigne inhabituelle prend la hauteur du type.
- L'ambiance choisie ne suit pas le compte : elle se règle sur chaque appareil.

## 17. Interface

Une app claire et chaleureuse, d'abord pensée pour l'iPhone. Une page répond à une question ; ce qui sert à agir passe avant ce
qui sert à lire.

| Écran | Question à laquelle il répond en premier |
| --- | --- |
| Accueil | Comment je vais, quelle est ma prochaine séance, où j'en suis dans la semaine et la préparation |
| Calendrier | Que faire quel jour, et qu'est-ce qui est fait |
| Séance | Que faire exactement, étape par étape |
| Exercice | Quel mouvement, quelle charge, combien de repos |
| Analyse | Est-ce que je progresse par rapport à avant |
| Santé | Pourquoi l'app me conseille cela aujourd'hui |

### Circuler

```mermaid
flowchart TB
  subgraph O[Onglets]
    A[Accueil] --- C[Calendrier] --- M[Muscu] --- N[Analyse]
  end
  A --> SA[Santé]
  A --> NU[Nutrition]
  A --> OB[Objectifs]
  A --> RE[Compte et réglages]
  RE --> AS[Mes assistants]
  A --> S[Page d'une séance]
  C --> S
  C --> AC[Page d'une activité]
  S --> P[Programme] --> E[Exercice]
  M --> P
```

- **Quatre onglets sur téléphone**, toutes les pages dans un menu à gauche à partir de 52 rem de large. Un téléphone couché garde
  la présentation du téléphone, sauf l'exercice, qui passe sur deux colonnes.
- **Une séance est une page**, pas une fenêtre : elle a son adresse, et « Retour » ramène à la même semaine, à la même hauteur.
  Les fenêtres servent à saisir.

### Reconnaître une séance d'un coup d'œil

```mermaid
flowchart LR
  T[Type<br>Seuil, Endurance…] --> I[Intensité de chaque étape<br>1 à 5]
  K[Mots de la consigne<br>« Z2 », « seuil », « facile »] --> I
  D[Durée, ou distance<br>convertie en temps] --> L[Largeur]
  I --> H[Hauteur]
  L --> S[Silhouette]
  H --> S
  P[Programme de muscu<br>séries par exercice] --> S
```

La même silhouette sert à l'accueil, dans le calendrier et sur la page de la séance. La consigne l'emporte sur le type. Une première
et une dernière étape sans consigne sont prises pour l'échauffement et le retour au calme. Les répétitions très courtes se
dessinent en un seul bloc dans la petite version.

### Couleurs

```mermaid
flowchart LR
  R[Compte et réglages] --> A[apparence.js] --> H[attributs de la page<br>data-ambiance, data-mode,<br>data-couleurs-sports]
  L[(appareil)] <--> A
  H --> C[couleurs.css<br>teinte claire et sombre] --> E[tous les écrans]
  L --> I[index.html<br>avant le premier affichage] --> H
```

- **Cinq ambiances**, chacune en clair et en sombre, et deux jeux de couleurs de sports. Le choix reste sur l'appareil : on peut
  vouloir du sombre sur le téléphone et du clair sur l'ordinateur.
- **Une couleur, un sens** : la marque pour le bandeau, un accent pour aujourd'hui et ce qui est en cours, une couleur par sport,
  et deux couleurs d'état réservées aux avertissements.
- **Jamais la couleur seule** : un sport a toujours son icône ou son nom, un état toujours un mot.
- **Contrastes vérifiés par calcul** pour les dix combinaisons, et couleurs de sports vérifiées pour les daltonismes courants.
- **Le décor des personnages reste neutre** dans toutes les ambiances : la scène 3D n'a pas changé.
- **Zone de l'heure sur iPhone** : depuis iOS 26, une app installée voit son haut flouté, sauf si un élément fixe donne une
  couleur unie. Une bande invisible (`.bande`) la donne : celle du bandeau, puis celle de la page une fois le bandeau passé.
- **Pas d'éclair au démarrage** : `index.html` pose l'ambiance avant que l'app soit chargée.

### Règles communes

- Des listes séparées par un filet plutôt que des cartes : les seules surfaces détourées sont celles que l'on manipule.
- Deux polices, servies par l'app : Archivo pour les titres et les chiffres, Figtree pour le texte.
- Zones à toucher d'environ 44 pixels ; le bouton principal est en bas de l'écran, sous le pouce.
- Un seul bouton principal par écran.
- **Nom et icône** : Horizon, parce que l'app réunit le triathlon, la musculation, la santé et la nutrition autour d'un objectif.
  L'icône montre un soleil dont le reflet fait trois couloirs, un par sport. `outils/icones.py` la dessine.
- Les animations s'arrêtent si l'appareil demande moins de mouvement.

