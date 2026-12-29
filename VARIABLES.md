# Variables et données

Référence des données, réglages et constantes de Muscu 3D. La démarche est décrite dans [METHODOLOGIE.md](METHODOLOGIE.md).

**Unités** : mètres, degrés et secondes, sauf mention contraire.
**Repère** : x vers la gauche du personnage, y vers le haut, z devant lui. Un point s'écrit `[x, y, z]`.
**Côtés** : `G` et `D` désignent la gauche et la droite du personnage.

## 1. Programmes et exercices

Les programmes viennent de la base (partie 2), les exercices et les animations de `public/exercises.json`.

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

`exercises.json` a deux clés à la racine : `exercices` et `animations`, objets rangés par identifiant.
`src/socle/programmes-depart.json` est la liste des programmes copiés dans une base vide ; ensuite, il ne sert plus.

### Programme (dans l'app)

| Champ | Type | Sens |
| --- | --- | --- |
| `id` | texte | Identifiant, repris dans l'adresse : `seance-a` |
| `nom` | texte | Nom affiché |
| `vignette` | texte | Exercice montré dans la liste ; par défaut, le premier |
| `effort` | texte, facultatif | Effort visé : `"5 à 6 sur 10"` |
| `repos` | 60 ou 90 | Repos prévu |
| `exercices` | liste | Prescriptions, dans l'ordre |

### Prescription (dans l'app)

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

## 2. Base de données

Tables créées par les fichiers de `supabase/migrations/` : `…_socle.sql`, `…_journal_muscu.sql`,
`…_planification.sql`, `…_realise.sql`, `…_tests.sql`,
`…_temps_total.sql`, `…_velo_electrique.sql`, `…_trajets.sql`, `…_sante.sql`, `…_nutrition.sql`, puis `…_assistants.sql`.

```mermaid
erDiagram
  COMPTE ||--o{ programmes : "user_id"
  COMPTE ||--o{ reglages : "user_id"
  COMPTE ||--o{ journal_muscu : "user_id"
  programmes ||--o{ prescriptions : "user_id, programme"
  programmes {
    uuid user_id PK
    text id PK
    smallint ordre
    text nom
    text effort
    smallint repos
    text vignette
  }
  prescriptions {
    uuid user_id PK
    text programme PK
    smallint position PK
    text exercice
    smallint series
    smallint repetitions
    smallint duree
    smallint distance
    smallint relache
    boolean par_cote
    boolean alterne
    text point_cle
  }
  reglages {
    uuid user_id PK
    text cle PK
    jsonb valeur
    timestamptz modifie_le
  }
  journal_muscu {
    uuid user_id PK
    timestamptz debut PK
    smallint position PK
    smallint serie PK
    text programme
    text exercice
    smallint repetitions
    numeric charge
    smallint effort
    smallint duree
    smallint distance
    boolean supprime
    timestamptz modifie_le
    timestamptz recu_le
  }
```

| Colonne | Sens, quand elle diffère de la partie 1 |
| --- | --- |
| `user_id` | Compte propriétaire, rempli par la base |
| `ordre`, `position` | Rang dans la liste, rang dans le programme, à partir de 1 |
| `par_cote`, `point_cle` | `parCote`, `pointCle` dans l'app |
| `valeur` | Valeur du réglage ; `null` : effacé |
| `modifie_le` | Heure de la modification, donnée par l'appareil |

### Journal de musculation

Une ligne par série réalisée. `programme` et `exercice` sont des identifiants gardés tels quels : l'historique survit à un
programme modifié ou supprimé.

| Colonne | Sens |
| --- | --- |
| `debut` | Début de la séance, qui l'identifie |
| `position` | Rang de l'exercice dans le programme ce jour-là |
| `serie` | Numéro de la série, à partir de 1 |
| `repetitions` | Répétitions faites, par côté s'il y a lieu ; `null` pour un maintien ou un trajet |
| `charge` | Kilogrammes, à 0,01 près ; `null` : sans charge |
| `effort` | Effort ressenti, de 1 à 10 ; `null` : non noté |
| `duree`, `distance` | Secondes tenues par maintien ; mètres par trajet |
| `supprime` | `true` : séance supprimée, invisible dans l'app |
| `recu_le` | Heure de réception, donnée par la base ; sert à ne lire que les nouveautés |

### Planification

```mermaid
erDiagram
  COMPTE ||--o{ seances_prevues : "user_id"
  COMPTE ||--o{ jours : "user_id"
  COMPTE ||--o{ blocs : "user_id"
  COMPTE ||--o{ courses : "user_id"
  COMPTE ||--o{ modeles : "user_id"
  blocs ||--o{ seances_prevues : "par les dates"
  blocs ||--o{ courses : "par les dates"
  jours ||--o{ seances_prevues : "par le jour"
  seances_prevues {
    uuid id PK
    date jour
    smallint ordre
    text sport
    text type
    text programme
    smallint duree
    text cible
    jsonb contenu
    text lieu
    text note
    text statut
  }
  jours {
    date jour PK
    text lieu
    boolean train
    text note
  }
  blocs {
    uuid id PK
    text nom
    date debut
    date fin
    text objectif
  }
  courses {
    uuid id PK
    date jour
    text nom
    text format
    text lieu
    integer objectif
    integer resultat
    text note
  }
  modeles {
    uuid id PK
    text nom
    jsonb seances
    jsonb jours
  }
```

Les cinq tables ont aussi `user_id` (dans la clé), `supprime`, `modifie_le` et `recu_le`, comme le journal.

| Colonne | Sens |
| --- | --- |
| `id` | Identifiant tiré au hasard par l'appareil : une ligne peut naître sans réseau |
| `ordre` | Rang dans la journée, à partir de 0 |
| `sport` | `natation`, `velo`, `course`, `muscu` ou `repos` |
| `type` | Endurance, Seuil, Brique… ; vide pour la musculation et le repos |
| `programme` | Programme de musculation : `seance-a` |
| `duree` | Minutes prévues |
| `cible` | Allure, puissance ou fréquence cardiaque, en texte libre |
| `statut` | `prevue` : déduit du réalisé ; `faite`, `partielle` ou `manquee` : choisi à la main |
| `lieu` | Séance : où elle doit se faire, vide si peu importe. Jour : où l'on est |
| `objectif`, `resultat` | Course : temps en secondes. Bloc : `objectif` est un texte |

| Champ d'une étape de `contenu` | Sens |
| --- | --- |
| `repetitions` | Nombre de fois, 1 par défaut |
| `valeur`, `unite` | Durée ou distance : `min`, `s`, `m` ou `km` |
| `consigne` | Texte libre : « à 4:10/km » |
| `recup`, `uniteRecup` | Récupération entre deux répétitions : `s`, `min` ou `m` ; `null` sans récupération |

Dans un modèle, `seances` et `jours` reprennent ces champs, avec `rang` (0 pour lundi, 6 pour dimanche) à la place de `jour`, et
sans `id` ni `statut`.

### Réalisé

```mermaid
erDiagram
  COMPTE ||--o{ activites : "user_id"
  COMPTE ||--o{ suivis : "user_id"
  activites ||--o| suivis : "activite"
  seances_prevues |o--o{ suivis : "seance, si choisie"
  seances_prevues ||--o{ activites : "même jour, même sport"
  activites {
    text id PK
    text source
    text parent
    date jour
    timestamptz debut
    text sport
    text type
    text nom
    integer duree
    integer temps_total
    integer distance
    numeric vitesse
    integer denivele
    smallint fc_moyenne
    smallint fc_max
    smallint puissance_moyenne
    smallint puissance_normalisee
    integer calories
    smallint charge
    jsonb zones_fc
    jsonb zones_puissance
    smallint effort
    jsonb tours
  }
  suivis {
    text activite PK
    uuid seance
    boolean hors_plan
    smallint effort
    text note
  }
```

Les deux tables ont aussi `user_id` (dans la clé), `supprime`, `modifie_le` et `recu_le`. `activites` est écrite par la fonction
serveur, `suivis` par l'app.

| Colonne de `activites` | Sens |
| --- | --- |
| `id`, `source` | Identifiant chez la source ; `garmin` ou `saisie` |
| `parent` | Triathlon ou enchaînement qui contient l'activité ; `null` sinon |
| `jour`, `debut` | Jour à l'heure locale de la sortie ; instant exact |
| `sport`, `type` | `natation`, `velo`, `course`, `muscu` ou `autre` (marche, vélo électrique, trajet…) ; type précis de Garmin : `trail_running` |
| `duree`, `distance`, `denivele` | Secondes, pauses déduites (à vélo, temps roulé) ; mètres ; mètres montés |
| `temps_total` | Secondes entre le début et la fin, arrêts compris ; `null` : pas encore relu chez Garmin |
| `vitesse` | Mètres par seconde ; l'allure affichée est calculée avec `distance` et `duree` |
| `fc_moyenne`, `fc_max` | Battements par minute |
| `puissance_moyenne`, `puissance_normalisee` | Watts |
| `calories`, `charge` | Kilocalories ; charge d'entraînement calculée par la montre, `null` si elle ne la donne pas |
| `zones_fc`, `zones_puissance` | Secondes passées dans chaque zone : 5 et 7 valeurs |
| `effort` | Effort de 1 à 10 donné sur la montre ; `null` : non noté |
| `tours` | Liste des tours ; `null` : pas encore lus ; vide : aucun |

| Champ d'un tour | Sens |
| --- | --- |
| `duree`, `distance` | Secondes, mètres |
| `fc`, `fcMax`, `puissance` | Battements par minute, watts ; `null` si non mesuré |
| `type` | `effort`, `echauffement`, `repos`, `recuperation` ou `retour` ; `null` si la montre ne le dit pas |

| Colonne de `suivis` | Sens |
| --- | --- |
| `seance` | Séance prévue choisie à la main ; `null` : rapprochement automatique |
| `hors_plan` | `true` : à ne lier à aucune séance |
| `effort` | Effort de 1 à 10 ; `null` : celui de la montre |
| `note` | Texte libre |

### Tests de forme

```mermaid
erDiagram
  COMPTE ||--o{ tests : "user_id"
  tests {
    uuid user_id PK
    uuid id PK
    date jour
    text type
    numeric valeur
    text note
    boolean supprime
    timestamptz modifie_le
    timestamptz recu_le
  }
```

| `type` | `valeur` | Sens |
| --- | --- | --- |
| `ftp` | Watts | Puissance tenable environ une heure à vélo |
| `css` | Secondes aux 100 m | Allure critique en natation |
| `10km` | Secondes | Temps sur 10 km ; les courses au format « 10 km » avec un résultat s'y ajoutent à l'affichage |

### Santé

```mermaid
erDiagram
  COMPTE ||--o{ mesures : "user_id"
  COMPTE ||--o{ ressentis : "user_id"
  mesures {
    uuid user_id PK
    date jour PK
    smallint sommeil
    smallint score_sommeil
    smallint vfc
    smallint vfc_semaine
    smallint vfc_basse
    smallint vfc_haute
    smallint fc_repos
    numeric poids
    boolean supprime
    timestamptz modifie_le
    timestamptz recu_le
  }
  ressentis {
    uuid user_id PK
    date jour PK
    smallint douleur
    text zone
    text cote
    numeric poids
    text note
    boolean supprime
    timestamptz modifie_le
    timestamptz recu_le
  }
```

`mesures` est écrite par l'import, `ressentis` par la personne. Dans `mesures`, `null` veut dire « pas mesuré » ; une ligne vide
marque un jour déjà lu chez Garmin.

| Colonne de `mesures` | Sens | Donnée Garmin |
| --- | --- | --- |
| `jour` | Jour du réveil pour la nuit, jour civil pour le reste | `calendarDate`, `summaryDate` |
| `sommeil` | Minutes dormies, siestes non comprises | `sleepTimeSeconds` |
| `score_sommeil` | Score sur 100 | `sleepScores.overall.value` |
| `vfc`, `vfc_semaine` | Variabilité de la fréquence cardiaque, en millisecondes : cette nuit, moyenne de 7 nuits | `lastNightAvg`, `weeklyAvg` |
| `vfc_basse`, `vfc_haute` | Zone habituelle, en millisecondes | `baseline.balancedLow`, `balancedUpper` |
| `fc_repos` | Battements par minute | `heartRate.restingValue` |
| `poids` | Kilogrammes, dernière pesée du jour | `latestWeight.weight` |

| Colonne de `ressentis` | Sens |
| --- | --- |
| `douleur` | De 0 (rien à signaler) à 10 ; `null` : pas de réponse |
| `zone`, `cote` | Endroit, choisi dans une liste ; `gauche`, `droit` ou `null` |
| `poids` | Kilogrammes ; passe avant celui de Garmin |
| `note` | Texte libre |

### Nutrition

```mermaid
erDiagram
  COMPTE ||--o{ produits : "user_id"
  COMPTE ||--o{ repas : "user_id"
  COMPTE ||--o{ repas_habituels : "user_id"
  COMPTE ||--o{ ravitaillements : "user_id"
  activites |o--o| ravitaillements : "activite"
  produits {
    uuid user_id PK
    uuid id PK
    text nom
    text unite
    numeric kcal
    numeric glucides
    numeric proteines
    boolean supprime
    timestamptz modifie_le
    timestamptz recu_le
  }
  repas {
    uuid user_id PK
    date jour PK
    text moment PK
    jsonb lignes
    boolean supprime
    timestamptz modifie_le
    timestamptz recu_le
  }
  repas_habituels {
    uuid user_id PK
    uuid id PK
    text nom
    jsonb lignes
    boolean supprime
    timestamptz modifie_le
    timestamptz recu_le
  }
  ravitaillements {
    uuid user_id PK
    text activite PK
    jsonb lignes
    text ventre
    boolean supprime
    timestamptz modifie_le
    timestamptz recu_le
  }
```

| Colonne | Sens |
| --- | --- |
| `unite` | `g` ou `ml` : valeurs pour 100 ; `unite` : valeurs pour une unité, par exemple un gel |
| `kcal`, `glucides`, `proteines` | Kilocalories, grammes, grammes ; `null` : inconnu, jamais compté comme zéro sans le dire |
| `moment` | `petit-dejeuner`, `dejeuner`, `collation`, `diner` |
| `activite` | Identifiant de l'activité, comme dans `suivis` ; `seance:<id>` pour une séance prévue faite sans activité |
| `ventre` | `bien`, `moyen`, `mal` ou `null` |
| `lignes` | Liste d'aliments ; dans `ravitaillements`, une liste vide veut dire « rien pris » |

| Champ d'une ligne | Sens |
| --- | --- |
| `aliment` | `ciqual-<code>` pour la table, identifiant du produit, ou `glucides` pour des grammes notés directement |
| `nom`, `unite`, `kcal`, `glucides`, `proteines` | Recopiés au moment de la saisie |
| `quantite` | Grammes, millilitres ou nombre d'unités |

Fichier `public/aliments.json`, fabriqué par `outils/aliments.py` : `source` (à afficher, demandé par la licence) et `aliments`,
une liste de `[code, nom, kcal, glucides, protéines]` pour 100 g. Les traces et les valeurs sous le seuil de mesure y valent 0, une valeur
non mesurée `null`. Colonnes lues : énergie du règlement UE 1169/2011, glucides, protéines N × 6,25.

### Fonctions

| Fonction | Rôle |
| --- | --- |
| `est_un_assistant()` | Vrai si la session vient d'un assistant autorisé : elle porte un `client_id` |
| `installer_programmes(depart)` | Copie les programmes de départ si le compte n'en a aucun |
| `garder_le_plus_recent()` | Ignore la mise à jour d'une ligne plus ancienne que celle en place |
| `dater_reception()` | Remplit `recu_le` à chaque écriture |

L'app envoie `{ "jour": "AAAA-MM-JJ" }`, le jour de l'appareil ; la fonction l'accepte à un jour près. Elle répond :

| Champ | Sens |
| --- | --- |
| `nouvelles` | Lignes écrites ; 0 : inutile de relire la base |
| `reste` | Activités dont l'effort et les tours restent à lire |
| `jours` | Jours de santé restant à reprendre |
| `muettes` | Mesures que Garmin a refusées ou rendues illisibles : `sommeil`, `vfc`, `fc_repos`, `poids` |
| `arret` | Raison d'un arrêt : `cle_absente`, `cle_refusee`, `limite`, `garmin_injoignable`, `session` ou `erreur` ; `null` si tout va bien |

### Fonction `assistant`

Adresse : `<projet>/functions/v1/assistant`. Protocole MCP, réponses en JSON. `…/oauth-protected-resource` dit où demander l'accord.

| Outil | Reçoit | Renvoie |
| --- | --- | --- |
| `faire_le_point` | Rien | `aujourdhui`, `prochaines_courses`, `bloc_en_cours`, `recuperation`, `charge`, `volume_4_semaines`, `derniers_tests`, `journees` (7 jours avant, 14 après) |
| `lire_seances` | `debut`, `fin` | `journees` : contraintes du jour, `seances` (statut, `fait`), `hors_plan` |
| `lire_activite` | `id` | Mesures, minutes par zone, tours |
| `lire_evolution` | `semaines` (12) | Volume et charge par semaine, tests, résultats, poids |
| `lire_sante` | `debut`, `fin` | `mesures`, `ressentis` |
| `lire_musculation` | `debut`, `fin` | `programmes`, `seances` avec leurs séries |
| `lire_nutrition` | `debut`, `fin` | `repas`, `pendant_l_effort` |
| `ajouter_seances` | `seances` : `jour`, `sport`, puis au choix `type`, `programme`, `duree`, `cible`, `contenu`, `lieu`, `note` | `ajoutees`, `deja_presentes` |
| `modifier_seance` | `id`, puis les champs à changer ; `null` efface | `avant`, `apres` |
| `supprimer_seances` | `ids` | `supprimees` |

L'unité est dans le nom des champs : `duree_min`, `distance_m`, `glucides_g_par_h`. Un champ vide n'est pas envoyé.

### Configuration

| Variable d'environnement | Sens |
| --- | --- |
| `VITE_SUPABASE_URL` | Adresse du projet Supabase |
| `VITE_SUPABASE_CLE_PUBLIQUE` | Clé publishable ; jamais la clé secrète |

Sur l'ordinateur, dans `.env.local`, ignoré par Git. Sur GitHub, dans les variables d'Actions.

| Secret de la fonction serveur | Sens |
| --- | --- |
| `GARMIN_CLE` | Clé personnelle Garmin, à créer et à remplacer à la main ; seulement dans Supabase, Edge Functions → Secrets |
| `SUPABASE_URL` | Adresse du projet, fournie par Supabase |

### Copie sur l'appareil

Dans le stockage local du navigateur :

| Clé du stockage | Contenu |
| --- | --- |
| `webapp-sport.donnees` | `compte`, `reglages`, `programmes`, `garmin` : la réserve |
| `webapp-sport.session` | Session, gérée par la librairie Supabase |
| `webapp-sport.reglages` | Ancien format, repris puis effacé |
| `<base>.brouillon` | Saisies pas encore écrites dans la base IndexedDB de ce nom ; vide presque toujours |

```json
{
  "compte": { "id": "3f0c…", "email": "…" },
  "reglages": {
    "personnage": { "valeur": "maya", "date": 1767000000000 },
    "repos-seance-a": { "valeur": 90, "date": 1767000500000, "attente": true }
  },
  "programmes": [],
  "garmin": { "date": 1767000600000, "arret": null, "reste": 0, "jours": 0, "muettes": [] }
}
```

| Champ | Sens |
| --- | --- |
| `valeur` | Valeur du réglage ; `null` : effacé |
| `date` | Dernière modification, en millisecondes ; 0 pour un réglage d'avant la base |
| `attente` | `true` tant que la base ne l'a pas reçu |
| `programmes` | Programmes au format de la partie 1 ; `null` avant le premier chargement |
| `garmin` | Dernier import : heure, puis `arret`, `reste`, `jours` et `muettes` donnés par la fonction ; `arret` vaut `reseau` si elle n'a pas répondu |

Les autres tables ont chacune une base IndexedDB dans le navigateur : `webapp-sport` pour le journal,
`webapp-sport.<table>` pour `seances_prevues`, `jours`, `blocs`, `courses`, `modeles`, `activites`, `suivis`, `tests`, `mesures`, `ressentis`,
`produits`, `repas`, `repas_habituels` et `ravitaillements`.

| Rangement | Clé | Contenu |
| --- | --- | --- |
| `lignes` | `debut/position/serie` pour le journal, `jour` pour `jours`, `mesures` et `ressentis`, `jour/moment` pour `repas`, `activite` pour `suivis` et `ravitaillements`, `id` ailleurs | Colonnes de la table, avec `date` (et `debut`) en millisecondes, et `attente` |
| `etat` | `recuJusque` | `recu_le` de la dernière ligne reçue |

### Apparence

Clé `webapp-sport.apparence` du stockage de l'appareil, en JSON. Elle n'est jamais envoyée à la base.

| Champ | Valeurs | Sens |
| --- | --- | --- |
| `ambiance` | `machine`, `encre`, `nuit`, `prune`, `ciel` | Couleurs de l'app ; `machine` au départ |
| `sports` | `rose`, `vert` | Couleurs des sports ; celles conseillées par l'ambiance au départ |
| `mode` | `auto`, `clair`, `sombre` | `auto` suit l'appareil |

```mermaid
flowchart LR
  K["webapp-sport.apparence"] --> A["data-ambiance"] & S["data-couleurs-sports"] & M["data-mode"]
  A --> V["--fond, --marque, --bouton…"]
  S --> W["--natation, --velo, --course"]
  M --> L["color-scheme : light-dark(claire, sombre)"]
```

### Réglages

| Clé | Valeur |
| --- | --- |
| `personnage` | Dernier personnage choisi : `nolan`, `maya`, `malo`, `ines` |
| `glucides` | Objectifs choisis, en grammes par heure : `{ moyen: [bas, haut], long: [bas, haut] }` ; absent : `REPERES` |
| `repos-<programme>` | Repos choisi pour ce programme : 60 ou 90 |
| `seance-<programme>` | Séance en cours, effacée à la fin : `{ index, faites, cotes, debut, vue }` |

| Champ de la séance | Sens |
| --- | --- |
| `index` | Exercice en cours, à partir de 0 ; égal au nombre d'exercices sur le bilan |
| `faites` | Séries faites par exercice, ou maintiens en comptant chaque côté |
| `cotes` | Premier côté choisi pour un exercice tenu |
| `debut`, `vue` | Début et dernière activité, en millisecondes |

### Fichier exporté

`muscu-3d-AAAA-MM-JJ.json` : `exporteLe` (date), `compte` (adresse), `programmes`, `reglages` (valeurs seules),
`journal` (une entrée par série ; `seance` : début de la séance),
`seances_prevues`, `jours`, `blocs`, `courses`, `modeles`, `activites`, `suivis`, `tests`, `mesures`, `ressentis`,
`produits`, `repas`, `repas_habituels`, `ravitaillements`.

## 3. Adresses

| Adresse | Écran |
| --- | --- |
| `#` | Accueil ; la connexion s'affiche à toute adresse si aucune session n'est gardée |
| `#calendrier` | Semaine en cours |
| `#calendrier/2027-01-04` | Semaine de ce jour |
| `#calendrier/mois/2027-01` | Mois |
| `#seance/<id>` | Séance prévue, avec ce qui a été fait |
| `#activite/<id>` | Activité importée : chiffres, tours, zones |
| `#analyse` | Suivi, charge, zones, efficacité et tests |
| `#reglages` | Couleurs, compte, import Garmin, export ; mène à Santé, Nutrition, Objectifs et assistants |
| `#sante` | Feu du jour, signaux, courbes et douleurs |
| `#assistants` | Adresse à donner à une IA, accès en cours |
| `?authorization_id=…` | Écran d'accord, ouvert par `oauth/consent.html` avant l'app |
| `#nutrition` | Repas et glucides du jour |
| `#nutrition/2027-01-04` | Même page, un autre jour |
| `#objectifs` | Courses et blocs |
| `#muscu` | Programmes de musculation |
| `#seance-a` | Programme |
| `#seance-a/3` | Troisième exercice |
| `#seance-a/seance` | Mode séance ; renvoie au programme si aucune séance n'est en cours |
| `#journal` | Journal des séances |
| `#journal/presse` | Progression d'un exercice |

`calendrier`, `seance`, `activite`, `reglages`, `analyse`, `sante`, `nutrition`, `assistants`, `objectifs`, `muscu` et `journal` sont donc réservés : un programme ne peut pas porter ces identifiants.

## 4. Constantes

Chemins depuis `src/modules/musculation/`, depuis `src/` pour `socle/` et `modules/`, ou depuis la racine pour `supabase/`.

| Constante | Fichier | Valeur | Sens |
| --- | --- | --- | --- |
| `REPOS` | `ecrans/commun.js` | 60, 90 | Repos proposés |
| `VITESSES` | `ecrans/exercice.js` | 0,5 ; 1 ; 1,5 | Vitesses de lecture |
| `PROLONGATION` | `ecrans/exercice.js` | 30 s | Ajoutées au repos |
| `EFFORTS` | `ecrans/commun.js` | 5 à 10 | Efforts proposés pour une série ; 5 se lit « 5 ou moins » |
| `LONGUE` | `ecrans/fin.js` | 240 min | Au-delà, la séance a été interrompue : sa durée n'est pas affichée |
| `HORIZON`, `SUIVIS` | `ecrans/programmes.js` | 14 jours, 6 exercices | Où chercher la prochaine séance ; progrès montrés |
| `PREPARATION`, `RELACHE`, `CHANGEMENT` | `services/maintiens.js` | 5, 5, 10 | Avant le premier maintien, entre deux, pour changer de côté |
| `PERIMEE` | `services/seance.js` | 24 h | Durée de vie d'une séance interrompue |
| `SIGNAUX` | `services/bip.js` | `fin`, `debut` | Notes `[retard, hertz]` et vibrations en millisecondes |
| `CLE`, `ANCIENNE` | `socle/reserve.js` | `webapp-sport.donnees`, `webapp-sport.reglages` | Clés du stockage |
| `SESSION` | `socle/connexion.js` | `webapp-sport.session` | Clé de la session |
| `DELAI` | `socle/synchro.js` | 1500 ms | Attente après une modification, avant l'envoi |
| `PAGE` | `socle/synchro.js` | 500 lignes | Taille d'un échange |
| `RECOUVREMENT` | `socle/synchro.js` | 60 s | Relu à chaque fois, au cas où deux appareils ont écrit ensemble |
| `PAS`, `CHARGE_MAX`, `REPETITIONS_MAX` | `ecrans/saisie.js` | 2,5 et 999 kg ; 999 | Pas des boutons, valeurs les plus hautes |
| `PAGE`, `SERRES` | `ecrans/journal.js` | 20 et 24 séances | Montrées à la fois ; au-delà, la courbe n'a plus un rond par séance |
| `MESURES` | `services/progression.js` | `charge`, `duree`, `distance`, `repetitions` | Ce que suit la courbe, dans cet ordre de préférence |
| `PAUSE`, `SUITE` | `socle/garmin.js` | 10 min, 4 s | Entre deux imports automatiques ; entre deux morceaux d'un long import |
| `HISTORIQUE`, `FENETRE` | `supabase/functions/importer-garmin/importer.js` | 365 et 30 jours | Historique repris ; activités relues ensuite |
| `TRANCHE`, `RELUS` | `supabase/functions/importer-garmin/importer.js` | 28 et 6 jours | Santé : jours par demande ; jours relus avant aujourd'hui |
| `SOURCES` | `supabase/functions/importer-garmin/sante.js` | 4 mesures | Adresse Garmin, colonnes et lecture de chacune |
| `PAGE`, `DETAILS` | `supabase/functions/importer-garmin/importer.js` | 100 et 6 activités | Par demande à Garmin ; complétées (effort, tours) par appel |
| `TRAJET` | `supabase/functions/importer-garmin/activite.js` | 10 000 m | Distance sous laquelle une sortie à vélo sans capteur est un trajet |
| `PART_FAITE` | `modules/planification/services/rapprochement.js` | 0,8 | Part de la durée prévue à partir de laquelle une séance est faite |
| `PROCHES` | `modules/planification/ecrans/realise.js` | 3 jours | Autour d'une activité, séances proposées pour la lier |
| `PERIODE_MAX`, `AVANCE_MAX`, `LOT` | `supabase/functions/assistant/outils.js` | 100 et 500 jours, 40 séances | Période lue ; jour le plus lointain ; séances par demande |
| `SUIVI`, `MARGE` | `supabase/functions/assistant/outils.js` | 56 et 7 jours | Santé lue pour le feu ; jours lus autour d'une période |
| `LEGERES` | `supabase/functions/assistant/outils.js` | 17 colonnes | Colonnes d'une activité, sans les tours |
| `PAGE`, `FUSEAU` | `supabase/functions/assistant/donnees.js` | 1 000 lignes, `Europe/Paris` | Lignes par demande ; fuseau qui donne le jour |
| `ORDRES` | `supabase/functions/assistant/donnees.js` | 15 tables | Ordre de lecture de chaque table |
| `CONSIGNES` | `supabase/functions/assistant/assistant.js` | 1 texte | Règles données à l'IA |
| `CONNUES`, `ORDINATEUR` | `modules/assistants/services/adresses.js` | 4 et 3 adresses | Où l'accord peut être renvoyé |
| `COLLECTIONS` | `socle/donnees.js` | 15 tables | Tables gardées sur l'appareil et synchronisées |
| `ONGLETS`, `SUITE` | `socle/navigation.js` | 4 et 4 écrans | Adresse, nom et icône des onglets ; pages de second rang, dans le menu sur ordinateur |
| `AMBIANCES`, `COULEURS_SPORTS`, `MODES` | `socle/apparence.js` | 5, 2 et 3 choix | Nom et description de chaque choix ; couleurs de sports conseillées |
| `CLE` | `socle/apparence.js` | `webapp-sport.apparence` | Clé du stockage |
| `PAR_TYPE`, `HABITUELLE`, `MUSCU` | `socle/silhouette.js` | 1 à 5 ; 2 ; 3 | Intensité d'un type de séance, d'un type inconnu, d'un exercice de musculation |
| `MOTS` | `socle/silhouette.js` | Liste ordonnée | Mots d'une consigne et leur intensité ; le premier trouvé décide |
| `RYTHMES` | `socle/silhouette.js` | 20, 2 et 5 min/km | Natation, vélo, course : largeur d'une étape en distance |
| `COURTE` | `socle/silhouette.js` | 0,05 | Part de la séance sous laquelle les répétitions se dessinent en un bloc |
| `HORIZON`, `HAUTE` | `accueil.js` | 14 jours, 90 min | Où chercher la prochaine séance ; hauteur minimale de l'échelle de la semaine |
| `GRANDE` | `modules/planification/ecrans/calendrier.js` | 180 min | Barre la plus haute du mois |
| `EXEMPLE`, `REGLES`, `SEMAINE`, `PAGES` | `reglages.js` | 1, 3, 7 et 4 entrées | Aperçu fictif des couleurs ; pages liées |
| `SPORTS` | `socle/sports.js` | 5 sports | Nom affiché et types de séance proposés |
| `PAS`, `DUREE_MAX` | `modules/planification/ecrans/seance.js` | 15 et 1440 min | Pas des boutons de durée, durée la plus longue |
| `FORMATS` | `modules/planification/ecrans/objectifs.js` | 11 formats | Formats de course suggérés |
| `ENTRAINEMENT` | `socle/sports.js` | 4 sports | Sports comptés dans le volume ; les autres activités n'y entrent pas |
| `AIGUE`, `CHRONIQUE` | `socle/charge.js` | 7 et 28 jours | Charge récente ; habitude, tendance et évolution |
| `ECHELLE`, `EFFORT`, `ASSEZ` | `socle/charge.js` | 0,3 ; 4 ; 5 séances | Charge estimée : par minute et par point d'effort ; effort supposé ; séances pour régler l'échelle |
| `DUREE_MIN`, `PART_REGULIERE` | `modules/analyse/services/calculs.js` | 1800 s, 0,7 | Sorties retenues pour l'efficacité : durée, part du temps en zones 1 à 3 |
| `PERIODES`, `FILTRES`, `MESURES` | `modules/analyse/ecrans/analyse.js` | 12, 26, 52 semaines ; 5 choix ; 3 mesures | Périodes, sports et mesures proposés (temps, distance, charge) |
| `BAS`, `HAUT` | `modules/analyse/ecrans/analyse.js` | 0,8 et 1,3 | Bande de la charge habituelle |
| `ZONES_FC`, `ZONES_PUISSANCE` | `socle/dessin.js` | 5 et 7 noms | Noms des zones |
| `SITUATIONS`, `EFFICACITE` | `modules/analyse/ecrans/analyse.js` | 5 et 2 entrées | Textes de la charge ; titre et unité de l'efficacité |
| `TYPES` | `modules/analyse/ecrans/tests.js` | 3 tests | Nom, sport et écriture de chaque test |
| `HAUTEUR`, `MARGE`, `ESPACE_MOIS` | `socle/courbes.js` | 220 ; 10, 50, 26, 8 ; 44 pixels | Taille des graphiques, place des graduations, place d'un nom de mois |
| `DOULEUR_FORTE`, `DOULEUR_GENANTE` | `modules/sante/services/recuperation.js` | 6 et 3 sur 10 | Feu rouge, feu orange à elle seule |
| `NUIT_COURTE`, `HAUSSE_FC`, `RATIO_HAUT` | `modules/sante/services/recuperation.js` | 360 min, 5 battements/min, 1,3 | Seuils des signaux ; celui de la VFC vient de Garmin |
| `HABITUDE`, `ASSEZ` | `modules/sante/services/recuperation.js` | 28 et 7 jours | Référence, et mesures nécessaires pour la connaître |
| `RAPPEL`, `DURABLE` | `modules/sante/services/recuperation.js` | 7 et 7 jours | Une douleur est redemandée ; elle mérite un avis |
| `FEUX`, `RAISONS`, `SIGNAUX`, `VERT_PRUDENT` | `modules/sante/ecrans/feu.js` | 4, 3 et 4 entrées ; 1 phrase | Textes et icônes ; feu vert avec un signal allumé |
| `ZONES`, `COTES` | `modules/sante/ecrans/ressenti.js` | 17 et 2 choix | Endroits d'une douleur |
| `PERIODES`, `POINTS`, `RUPTURE`, `LISSAGE`, `DOULEURS` | `modules/sante/ecrans/sante.js` | 28, 91, 364 jours ; 62 points ; 10 et 7 jours ; 5 | Périodes ; au-delà, la ligne seule ; trou qui coupe la ligne ; moyenne ; douleurs montrées |
| `PART_ALLEGEE`, `COURTE`, `RECHERCHE` | `modules/planification/services/planning.js` | 0,6 ; 15 min ; 6 jours | Séance allégée : durée gardée, durée la plus basse ; recherche d'un jour libre |
| `DEBUT`, `LONG` | `socle/glucides.js` | 60 et 150 min | Durée à partir de laquelle on se ravitaille ; au-delà de laquelle il faut davantage |
| `REPERES` | `socle/glucides.js` | 30 à 60, 60 à 90 g/h | Objectifs de départ, `moyen` et `long` |
| `SPORTS_RAVITAILLES` | `socle/glucides.js` | `velo`, `course` | Sports où l'on peut manger |
| `PREFIXE` | `socle/ravitaillement.js` | `seance:` | Début du repère d'une séance faite sans activité |
| `VENTRES`, `PLACES` | `socle/ravitaillement.js` | 3 et 3 textes | Réactions du ventre ; place dans l'objectif |
| `PAS`, `MAXIMUM`, `PORTION`, `PROPOSES` | `socle/ravitaillement.js` | 5 g ; 1 000 g ; 30 g, 500 ml, 1 ; 6 | Pas des boutons, garde-fou, première portion d'un produit, touches proposées |
| `DIRECT` | `socle/ravitaillement.js` | 1 aliment | Grammes notés directement |
| `NUTRIMENTS` | `modules/nutrition/services/calculs.js` | 3 noms | Valeurs suivies |
| `MOYEN`, `VIDES`, `BRUTS` | `modules/nutrition/services/recherche.js` | Listes de mots | Moyenne de plusieurs variétés ; mots ignorés ; aliments proposés après les autres |
| `MOMENTS` | `modules/nutrition/ecrans/repas.js` | 4 noms | Repas de la journée |
| `QUANTITE_MAX`, `PAS`, `DEPART`, `PROPOSES` | `modules/nutrition/ecrans/saisie.js` | 5 000 ; 10 g, 50 ml, 1 ; 100 g, 250 ml, 1 ; 8 | Quantité la plus haute, pas des boutons, première quantité, aliments proposés |
| `UNITES`, `VALEURS` | `socle/produit.js` | 3 et 3 entrées | Unités d'un produit ; champs et plus grande valeur |
| `MAXIMUM` | `modules/nutrition/ecrans/reperes.js` | 150 g/h | Objectif le plus haut |
| `DERNIERES`, `LARGEUR` | `modules/nutrition/ecrans/nutrition.js` | 8 séances, 14 pixels | Séances listées, largeur d'un objectif sur le graphique |
| `SEUIL`, `APPUI`, `BORD` | `modules/planification/services/glisser.js` | 6 pixels, 350 ms, 80 pixels | Début d'un glisser, durée de l'appui long, zone qui fait défiler |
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

### Styles (`src/socle/style/`)

| Feuille | Contenu |
| --- | --- |
| `couleurs.css` | Toutes les teintes : états, sports, cinq ambiances |
| `base.css` | Polices, boutons, listes, titres, navigation, mise en page |
| `ecrans.css` | Accueil, calendrier, séance, analyse, santé, nutrition, objectifs, réglages |
| `fenetres.css` | Fenêtres de saisie et champs |
| `muscu.css` | Programmes, exercice, repos, fin de séance, journal |

Chaque teinte s'écrit `light-dark(claire, sombre)`.

| Variable | Usage | Variable | Usage |
| --- | --- | --- | --- |
| `--fond`, `--carte`, `--creux` | Fond des pages, surface détourée, champ ou zone en retrait | `--marque` | Bandeau de l'accueil, repos |
| `--encre`, `--doux` | Texte principal, texte secondaire | `--sur-marque`, `--doux-marque`, `--voile` | Textes et boutons posés sur la marque |
| `--trait` | Filets | `--bouton`, `--sur-bouton` | Bouton principal et son texte |
| `--lien` | Liens, tracés, ce qui est fait | `--present`, `--sur-present`, `--present-texte` | Aujourd'hui et ce qui est en cours |
| `--prudence`, `--arret` | Attention, erreur ou suppression | `--scene-haut`, `--scene-bas` | Dégradé derrière le personnage, le même partout |

`--natation`, `--velo`, `--course`, `--muscu`, `--repos` et `--autre` sont les couleurs des sports. `--s` prend celle du
`data-sport` le plus proche (`tous` : `--lien`). `--titre` et `--texte` sont les deux polices.

`--l` et `--h` portent la largeur et la hauteur d'une barre, `--m` ses minutes et `--f` sa part faite. `--marge-bas` (pixels, sans unité) réserve la place des commandes
sous le personnage.

`.bande` mesure 12 pixels de haut : iOS ne lit pas la couleur d'un élément de 10 pixels ou moins.

La présentation d'ordinateur commence à 52 rem de large et 30 rem de haut.

### Installation (`vite.config.js`)

| Réglage | Valeur | Sens |
| --- | --- | --- |
| `base` | `./` | Chemins relatifs |
| `registerType` | `prompt` | L'app choisit quand appliquer une mise à jour |
| `globPatterns` | html, js, css, json, glb, svg, png, woff2 | Fichiers mis en réserve |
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
| Réserve | `compte`, `reglages`, `programmes` | `lireReserve` |
| Navigation | `montrer(écran)`, `actualiser()` : redessine hors exercice et saisie, `auRepos(f)` : exécute `f` à l'accueil | `creerNavigation` |
| Écran | `titre`, `adresse`, `onglet`, `afficher`, `attente`, `fixe` (jamais redessiné) | modules, pour `montrer` |
| Module | `ouvrir(parties)` : ouvre l'adresse, ou `undefined` si elle n'est pas à lui | `creerMusculation`, `creerPlanification`, `creerAnalyse`, `creerSante`, `creerNutrition`, `creerAssistants` |
| Collection | `lire`, `trouver`, `noter`, `supprimer` (les deux derniers renvoient de quoi annuler), `surModification`, et l'échange avec la base | `creerCollection` |
| Résumé de programme | `id`, `nom`, `duree` (minutes) | `resumes` |
| Rapprochement | `seances` (par `id` : `statut`, `activites`, `duree` en minutes), `horsPlan` (activités sans séance) | `rapprocher` |
| État de l'import | `date`, `arret`, `reste`, `jours`, `muettes`, `enCours` | `etatGarmin` |
| Volume | `total`, `sports` (`sport`, `minutes`) | `volume` |
| Semaine de volume | `lundi`, `minutes`, `sports` (par sport : `minutes`, `metres`, `seances`) | `volumes` |
| Temps par zone | `temps` (secondes par zone), `total`, `seances` | `tempsParZone` |
| Charges | `jours` (jour → charge), `estimees` (activités sans charge) | `chargesParJour` |
| Jour de charge | `jour`, `aigue`, `chronique`, `ratio` | `suivreCharge` |
| Point d'efficacité | `jour`, `nom`, `valeur`, `tendance` | `efficacites` |
| Résultat de test | `id` (absent pour une course), `jour`, `valeur`, `note` | `resultats` |
| Signal | `id`, `etat` (`bon`, `alerte`, `inconnu` : manque aujourd'hui, `absent` : jamais mesuré), `valeur` et ses repères | `lireSignaux` |
| Douleur en cours | `douleur`, `zone`, `cote`, `jour`, `aConfirmer`, `durable` | `lireDouleur` |
| Feu | `couleur`, `raison` (gris seulement : `douleur`, `nuit`, `mesures`), `signaux`, `douleur`, `jour` | `lireFeu` |
| Point d'une courbe de santé | `jour`, `valeur`, `tendance` (moyenne de 7 jours), `mesure` | `lisser` |
| Aliment | `aliment`, `nom`, `unite`, `kcal`, `glucides`, `proteines` ; une ligne ajoute `quantite` | `lireTable`, `mesProduits` |
| Données d'un assistant | `jour`, `lire(table, filtres, colonnes)`, `noter(table, lignes)` | `ouvrirDonnees` |
| Outil | `nom`, `titre`, `description`, `saisie`, `lecture`, `efface`, `executer` | `OUTILS` |
| Objectif de glucides | `bas`, `haut` (g/h), `total` (g, les deux bornes), `long` ; `null` si rien n'est nécessaire | `objectifGlucides` |
| Total | `glucides`, `proteines`, `kcal`, `inconnus` (nutriments incomplets) | `totaliser` |
| Séance faite | `cle` (activité, ou `seance:<id>`), `jour`, `sport`, `nom`, `duree` (secondes ou `null`) | `decrireSeance`, `seancesFaites` |
| Glucides d'une séance | `note` (absente : rien de noté), `total` (g), `parHeure`, `objectif`, `place` (`sous`, `dans`, `dessus`) | `lireGlucides` |
| Barre d'une silhouette | `m` (minutes), `n` (intensité 1 à 5), `pas` (rang de l'étape) ; `{ pause: true }` entre deux exercices | `barresDe` |
| Semaine de préparation | `lundi`, `minutes`, `etat` (`fait`, `ici`, `reste`), `bloc` (rang ou `null`), `debut` | `semainesPreparation` |
| Bilan d'une période | `prevu`, `fait`, `sports` (en minutes) | `faireBilan` |
| Effort récent | `valeur`, `noter(effort)` ; `null` sans série juste faite | `effortRecent` |
| Choix de l'analyse | `semaines`, `sport`, `mesure`, `ouverts` (tableaux dépliés) ; oublié à la fermeture | `ecrans/analyse.js` |
| Bloc en cours | `bloc`, `semaine`, `sur` | `blocDuJour` |
| `seance` | `repos`, `faites`, `cote`, `finis`, `apres`, `noter`, `derniere`, `relire`, `proposer`, `consigner`, `aller`, `avancer` | `index.js` |
| Progression | `nom`, `unite`, `points` (`debut`, `valeur`), `meilleur` | `progression` |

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
| `python3 outils/aliments.py <table.xlsx>` | Table Ciqual au format Excel, téléchargée sur ciqual.anses.fr ; écrit `public/aliments.json` |
