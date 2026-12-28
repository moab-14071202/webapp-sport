# Variables et données

Référence des données, réglages et constantes de Muscu 3D. La démarche est décrite dans [METHODOLOGIE.md](METHODOLOGIE.md).

**Unités** : mètres, degrés et secondes, sauf mention contraire.
**Repère** : x vers la gauche du personnage, y vers le haut, z devant lui. Un point s'écrit `[x, y, z]`.
**Côtés** : `G` et `D` désignent la gauche et la droite du personnage.

## 1. `public/exercises.json`

```mermaid
erDiagram
  PROGRAMME ||--|{ PRESCRIPTION : "exercices[]"
  PRESCRIPTION }|--|| EXERCICE : "exercice"
  EXERCICE }|--|| ANIMATION : "animation"
  ANIMATION ||--|{ POSE : "poses"
  ANIMATION ||--|{ PHASE : "phases[]"
  PHASE }|--|{ POSE : "vers, via"
  ANIMATION ||--o{ APPUI : "appuis[]"
  ANIMATION ||--o{ ACCESSOIRE : "accessoires[]"
```

Trois clés à la racine : `programmes` (liste), `exercices` et `animations` (objets rangés par identifiant).

### Programme

| Champ | Type | Sens |
| --- | --- | --- |
| `id` | texte | Identifiant, repris dans l'adresse : `seance-a` |
| `nom` | texte | Nom affiché |
| `vignette` | texte | Exercice montré à l'accueil ; par défaut, le premier |
| `effort` | texte, facultatif | Effort visé : `"5 à 6 sur 10"` |
| `repos` | 60 ou 90 | Repos prévu |
| `exercices` | liste | Prescriptions, dans l'ordre |

### Prescription

| Champ | Type | Sens |
| --- | --- | --- |
| `exercice` | texte | Identifiant dans `exercices` |
| `series` | nombre | Séries, maintiens ou trajets |
| `repetitions` | nombre | Répétitions par série |
| `duree` | nombre | Durée d'un maintien ; remplace `repetitions` |
| `distance` | nombre | Mètres par trajet ; remplace `repetitions` |
| `relache` | nombre, facultatif | Relâche entre deux maintiens ; 5 par défaut |
| `parCote` | booléen, facultatif | À faire de chaque côté |
| `alterne` | booléen, facultatif | Change de côté à chaque maintien, au lieu de finir un côté |
| `pointCle` | texte | Point clé affiché |

Il faut exactement un champ parmi `repetitions`, `duree` et `distance`.

### Exercice

| Champ | Type | Sens |
| --- | --- | --- |
| `nom` | texte | Nom affiché |
| `animation` | texte | Identifiant dans `animations` |
| `erreurs` | 2 textes | Erreurs fréquentes |
| `cotes` | `{G, D}`, facultatif | Noms des côtés, sinon « Gauche » et « Droite » |

### Animation

| Champ | Type | Sens |
| --- | --- | --- |
| `cadrage` | objet | `cible` (point visé), `rayon` (sphère à montrer), `vue` de départ, `vues` (réglages propres : `nom`, `azimut`, `elevation`) |
| `accessoires` | liste | Matériel, voir plus bas |
| `ancre` | objet | Point du corps placé dans la scène, voir plus bas |
| `tetePosee` | objet | Tête sur un support : `surface` (hauteur), `tangage` (angle du visage) |
| `appuis` | liste | Pieds, mains, genoux ou avant-bras tenus en place |
| `poses` | objet | Poses, par nom |
| `phases` | liste | Enchaînement, joué en boucle |
| `continu` | `{foulee}` | Mouvement sans arrêt ; `foulee` : distance par boucle |
| `ajustements` | objet | Corrections par personnage : nom de pose, ou `appuis` par membre |
| `vignette` | nombre | Instant de l'image fixe ; par défaut, la fin de la première phase |
| `alignement` | `{phase, max}` | Contrôle : écart permis entre épaules, hanches et genoux |
| `limites` | objet | Contrôle : bornes propres, `{"genou": [0, 90]}` |
| `dosMax` | nombre | Contrôle : flexion du dos permise hors du maintien |

### Phase

| Champ | Type | Sens |
| --- | --- | --- |
| `nom` | texte | Nom sous la jauge |
| `duree` | nombre | Durée à vitesse 1× |
| `vers` | texte | Pose d'arrivée ; une liste de poses si l'animation est `continu` |
| `via` | texte, facultatif | Pose traversée en chemin |
| `maintien` | booléen, facultatif | Phase tenue par le minuteur |

La première phase part de la pose d'arrivée de la dernière.

### Pose

Un angle absent vaut 0. Au repos, le personnage est debout, bras le long du corps.

| Clé | Angles | Sens positif |
| --- | --- | --- |
| `bassin` | `tangage`, `lacet`, `roulis` | Vers l'avant, tourne à gauche, penche à droite |
| `lombaire`, `thorax`, `tete` | `flexion`, `rotation`, `inclinaison` | Vers l'avant, tourne à gauche, penche à droite |
| `claviculeG/D`, `epauleG/D`, `hancheG/D` | `flexion`, `abduction`, `rotation` | Vers l'avant, s'écarte du corps, tourne vers l'extérieur |
| `coudeG/D`, `genouG/D` | `flexion` | Se plie |
| `poignetG/D` | `flexion`, `abduction`, `rotation` | Comme l'épaule |
| `chevilleG/D`, `orteilsG/D` | `flexion` | La pointe remonte |
| `mainG/D` | `fermeture` | 0 ouverte, environ 0,85 fermée sur une poignée |

Au pluriel (`epaules`, `coudes`, `poignets`, `hanches`, `genoux`, `chevilles`, `mains`), la valeur vaut pour les deux côtés.
Une clé d'un seul côté l'emporte.

| Autre clé | Sens |
| --- | --- |
| `ancre` | Position de l'ancre, ou direction du segment si l'ancre en a un |
| `mobile` | Déplacement ajouté aux appuis `mobile: true` |
| `trajetG`, `trajetD` | Déplacement propre à un pied |
| `bascule` | Par pied : positif, le talon se lève ; négatif, la pointe se lève |
| `leve` | Par membre : 0 posé, 1 libre |
| `charge.hauteur` | Montée des plaques de la machine |
| `tete.levee`, `tete.redressement` | Hauteur et angle ajoutés à une tête posée |
| `parcours` | Calculé, jamais écrit : distance parcourue, pour le sol qui défile |

### Ancre

| Champ | Sens |
| --- | --- |
| `repere` | Point du corps ancré : `hanches`, `epaules`, `avantPieds`, ou une articulation |
| `position` | Sa place, si la pose n'en donne pas |
| `contact` | `parties` (`thorax`, `bassin`, `tete`) posées sur `surface` (hauteur) |
| `segment`, `appui` | Le corps pivote au bout d'un segment (`cuisse`, `bras`) posé sur le point `appui` |

### Appui

| Champ | Pour | Sens |
| --- | --- | --- |
| `membre` | tous | `piedG`, `mainD`, `genouG`, `avantBrasG`… |
| `position` | pied, main, avant-bras | Dessous de la cheville, poignet, coude ; centre de la poignée avec `pouce` |
| `pole` | pied, main | Direction du genou ou du coude |
| `pointe`, `semelle` | pied | Directions de la pointe et de la semelle ; à plat vers l'avant par défaut |
| `libre` | pied | Tient la cheville et laisse l'angle du pied à la pose |
| `doigts`, `paume` | main | Directions des doigts et de la paume |
| `pouce` | main | Axe d'une poignée, côté pouce ; la main se place seule |
| `direction` | avant-bras | Du coude vers la main |
| `hauteur`, `face` | genou | Hauteur du genou posé, direction de sa face avant |
| `mobile` | pied, main | `true` suit `mobile` de la pose ; `"trajetG"` suit ce trajet |
| `oppose` | main | Inverse le déplacement latéral, pour la main droite |
| `suit`, `oriente`, `tourne` | main | Accroche l'appui au corps ; sa position, puis ses directions, tournent avec lui |

### Accessoires

`suit` accroche une pièce à un repère du corps : `epaules`, `hanches`, `genoux`, `mains`, `mainG/D`, `pieds`, `piedG/D`, ou une
articulation.

| `type` | Champs | Matériel |
| --- | --- | --- |
| `tapis` | `position`, `taille` | Tapis de sol |
| `banc` | `position`, `taille` | Banc plat |
| `banc-dossier` | `assise`, `inclinaison` | Banc avec dossier |
| `banc-lombaire` | `hanches`, `inclinaison` | Banc à 45° |
| `box` | `position`, `taille` | Box de step-up |
| `barre` | `suit`, `position`, `oriente`, `protection`, `longueur`, `disques` | Barre chargée |
| `haltere` | `suit`, `rayon`, `tete` | Haltère |
| `rouleau` | `centre` | Rouleau de la fente bulgare |
| `presse` | `assise`, `inclinaison`, `suit`, `decalage` | Presse, à deux jambes ou à une |
| `hack-squat` | `inclinaison`, `depart`, `plateau` | Hack squat |
| `leg-curl`, `leg-extension`, `abducteurs` | `assise`, `inclinaison` | Machines assises |
| `tirage-vertical` | `assise`, `poulie`, `colonne` | Tirage vertical |
| `rowing` | `assise`, `poulie` | Rowing assis |
| `developpe` | `assise`, `inclinaison`, `pivot` | Développé assis |
| `mollets-debout` | `marche`, `colonne` | Mollets debout |
| `poulie` | `position` | Poulie réglable, sur le côté |
| `corde` | `poulie` | Poulie haute et corde |
| `piste` | `foulee`, `longueur` | Sol qui défile |

`assise` est la hauteur du siège, `inclinaison` l'angle du dossier vers l'arrière.

## 2. Données gardées sur l'appareil

Rien n'est envoyé ailleurs. Tout est dans le stockage local du navigateur, sous la clé `webapp-sport.reglages` :

```json
{
  "personnage": "maya",
  "repos-seance-a": 90,
  "seance-seance-a": {
    "index": 2,
    "faites": [3, 3, 1, 0, 0, 0, 0, 0, 0, 0],
    "cotes": {},
    "debut": 1767000000000,
    "vue": 1767000900000
  }
}
```

| Clé | Sens |
| --- | --- |
| `personnage` | Dernier personnage choisi : `nolan`, `maya`, `malo`, `ines` |
| `repos-<programme>` | Repos choisi pour ce programme : 60 ou 90 |
| `seance-<programme>` | Séance en cours ; effacée à la fin |
| `index` | Exercice en cours, à partir de 0 ; égal au nombre d'exercices sur le bilan |
| `faites` | Séries faites par exercice, ou maintiens en comptant chaque côté |
| `cotes` | Premier côté choisi pour un exercice tenu |
| `debut`, `vue` | Début et dernière activité, en millisecondes |

## 3. Adresses

| Adresse | Écran |
| --- | --- |
| `#` | Accueil |
| `#seance-a` | Programme |
| `#seance-a/3` | Troisième exercice |
| `#seance-a/seance` | Mode séance ; renvoie au programme si aucune séance n'est en cours |

## 4. Constantes

| Constante | Fichier | Valeur | Sens |
| --- | --- | --- | --- |
| `REPOS` | `ecrans/commun.js` | 60, 90 | Repos proposés |
| `VITESSES` | `ecrans/exercice.js` | 0,5 ; 1 ; 1,5 | Vitesses de lecture |
| `PREPARATION`, `RELACHE`, `CHANGEMENT` | `services/maintiens.js` | 5, 5, 10 | Avant le premier maintien, entre deux, pour changer de côté |
| `PERIMEE` | `services/seance.js` | 24 h | Durée de vie d'une séance interrompue |
| `SIGNAUX` | `services/bip.js` | `fin`, `debut` | Notes `[retard, hertz]` et vibrations en millisecondes |
| `CLE` | `services/reglages.js` | `webapp-sport.reglages` | Clé du stockage |
| `VUES` | `scene/scene.js` | 0/14, 90/6, 48/22 | Azimut et élévation de face, de profil et de 3/4 |
| `COTE` | `scene/vignettes.js` | 288 pixels | Taille des vignettes |
| `PERSONNAGES` | `mannequin/personnage.js` | 4 noms | Identifiant du fichier et nom affiché |
| `PART_COU` | `mannequin/pose.js` | 0,45 | Part de la flexion de la tête prise par le cou |
| `PRISE` | `mannequin/pose.js` | 0,095 ; 0,026 | Creux de la main fermée, depuis le poignet |
| `TALON` | `mannequin/pose.js` | −0,08 | Point autour duquel la pointe du pied se lève |
| `SENS_FLEXION` | `mannequin/pose.js` | 1 ou −1 | Sens de rotation de chaque articulation |
| `MATIERES` | `accessoires/montage.js` | 7 matières | `tapis`, `mousse`, `acier`, `chrome`, `fonte`, `corde`, `gomme` |

### Limites du contrôle (`outils/verifier.js`)

| Nom | Valeur | Nom | Valeur |
| --- | --- | --- | --- |
| `dos` | ±10° | `ecartGenou` | 3 cm hors de l'axe du pied |
| `genou` | 0 à 140° | `appui` | 2 mm |
| `coude` | 0 à 150° | `glissement` | 2 cm |
| `cheville` | −50 à 35° | `sol` | 4 mm sous le sol |
| `hanche` | −20 à 125° | `mousse`, `dur` | Enfoncement de 35 mm, 12 mm |

### Couleurs (`src/style.css`)

Chaque variable a une valeur claire et une valeur sombre, selon le réglage de l'appareil.

| Variable | Usage | Variable | Usage |
| --- | --- | --- | --- |
| `--fond` | Fond des pages | `--accent` | Boutons, liens, progression |
| `--encre` | Texte principal | `--sur-accent` | Texte sur l'accent |
| `--discret` | Texte secondaire | `--alerte` | Erreurs fréquentes, séries restantes |
| `--trait` | Séparations | `--scene-haut`, `--scene-bas` | Dégradé derrière le personnage |
| `--creux` | Fond des encadrés | `--voile` | Fond des commandes sur la scène |

`--marge-bas` (pixels, sans unité) réserve la place des commandes sous le personnage.

### Installation (`vite.config.js`)

| Réglage | Valeur | Sens |
| --- | --- | --- |
| `base` | `./` | Chemins relatifs |
| `registerType` | `prompt` | L'app choisit quand appliquer une mise à jour |
| `globPatterns` | html, js, css, json, glb, svg, png | Fichiers mis en réserve |
| `maximumFileSizeToCacheInBytes` | 4 Mo | Au-delà, un fichier serait oublié |
| `manifest` | nom, icônes, couleurs | Fiche d'installation |

## 5. Objets en mémoire

| Objet | Champs principaux | Créé par |
| --- | --- | --- |
| Personnage | `id`, `objet`, `os` (articulations par nom), `mesures`, `contacts`, `repos` (orientations de départ), `mobiles` | `monterPersonnage` |
| `mesures` | `cuisse`, `jambe`, `bras`, `avantBras`, `hauteurCheville` | `monterPersonnage` |
| Lecteur | `temps`, `duree`, `vitesse`, `enLecture`, `phases`, `indexPhase`, `progression`, `pose`, `consigne` | `new Lecteur` |
| `consigne` | `tenir`, `part` : le minuteur mène le mouvement ; sinon `null` | `ecrans/exercice.js` |
| Vue | `lecteur`, `choisirVue`, `changerAnimation`, `changerPersonnage`, `detruire` | `monterVue` |
| Maintien | `cote`, `numero`, `change`, `avant` | `planifier` |
| `seance` | `repos`, `faites`, `cote`, `finis`, `apres`, `noter`, `aller`, `avancer` | `main.js` |

## 6. Personnages (`.glb`)

Format glTF binaire, 1,8 à 2,4 Mo, images JPEG ou PNG incluses, 32 000 à 52 000 triangles.

```mermaid
flowchart TB
  bassin --> lombaire --> thorax --> cou --> tete --> queue
  thorax --> clavicule --> epaule --> coude --> poignet --> doigts
  clavicule --> epauleAide
  coude --> torsion
  bassin --> hanche --> genou --> cheville --> orteils
  bassin --> hancheAide
```

- Les articulations des membres existent à gauche et à droite : `epauleG`, `epauleD`.
- `doigt` + numéro du doigt (2 à 5) + phalange (1 à 3) + côté : `doigt21G`.
- `epauleAide`, `hancheAide`, `torsion`, `doigt…` et `queue` sont calculés, jamais pilotés par une pose. `queue` (cheveux
  attachés) n'existe que chez Maya et Inés.
- Maillages : `corps`, `tenue`, `chaussures`, `cheveux`, `cils`, `yeux`, et `sourcils` chez Nolan et Maya.

### Réglages de fabrication (`outils/personnages/fabriquer.py`)

| Clé de `PERSONNAGES` | Sens |
| --- | --- |
| `genre`, `origines`, `muscle`, `minceur`, `taille`, `proportions` | Morphologie ; parts de 0 à 1 |
| `details` | Retouches du visage et du corps, avec leur poids |
| `peau` | Image de la peau et teinte rouge, vert, bleu |
| `portrait` | Axe du visage et repères, en pixels du portrait |
| `cheveux`, `crane`, `meches`, `attache`, `sourcils`, `cils`, `yeux`, `barbe` | Coiffure et visage |
| `tenue`, `couleurs`, `gommer`, `short`, `legging`, `brassiere` | Vêtements |
| `chaussures`, `gris` | Baskets et leur assombrissement |

`LONGUEUR_JAMBE` (0,915 m, de la hanche au sol) met les quatre personnages à la même échelle.

## 7. Outils

| Outil | Paramètres |
| --- | --- |
| `node outils/verifier.js [animation] [--detail]` | Filtre sur le nom ; `--detail` ajoute la hauteur de chaque partie du corps |
| `/outils/planche.html` | `animation`, `personnage`, `temps=0,0.5,2`, `vues=face,profil,trois-quarts`, `cote=D` |
| `/outils/portrait.html` | `qui=malo,ines` |
| `python3 outils/icones.py` | Aucun ; écrit `public/icones/` |
