# Refonte du design : variables

## 1. Fichiers

```mermaid
flowchart LR
  I[icones.js] --> O[outils.js]
  D[donnees.js] --> O --> E[ecrans.js] --> A[app.js]
  O --> M[muscu.js] --> A
  E --> C[couleurs.js] --> A
  S[style.css] --> H[index.html]
  A --> H
```

| Fichier | Rôle |
| --- | --- |
| `icones.js` | `TRACES` et `icone(nom, taille)` : icônes Tabler, licence MIT |
| `donnees.js` | Données d'exemple |
| `outils.js` | Écriture des valeurs, silhouettes, courbes, fenêtres |
| `ecrans.js` | Accueil, calendrier, séance, analyse, direction artistique |
| `muscu.js` | Choix de la séance et exécution |
| `couleurs.js` | Ambiances à comparer : `AMBIANCES`, `SPORTS_COULEURS`, `apercu(id, mode)`, `colorer()` |
| `app.js` | Menu, adresses et gestes |
| `images/` | Rendus 3D de l'app, photographiés sans changement |

## 2. Couleurs (`style.css`, clair puis sombre)

| Variable | Valeurs | Rôle |
| --- | --- | --- |
| `--fond`, `--carte`, `--creux` | `#f8f7f3` / `#0e1312`, `#ffffff` / `#171e1c`, `#eeede6` / `#1e2725` | Page, surface, zone calme |
| `--encre`, `--doux`, `--trait` | `#14201c` / `#eef2ef`, `#59655f` / `#a0aea8`, `#e2e1d9` / `#29332f` | Texte, texte secondaire, filets |
| `--marque`, `--doux-marque` | `#0d4a3d` / `#113f35`, `#a9cdc2` | Bandeau et repos ; texte posé dessus |
| `--lien`, `--bouton` | `#0b5f4d` / `#7fd3bd`, `#0d4a3d` / `#8fdcc7` | Ce qui se touche |
| `--present`, `--present-texte` | `#ff9467`, `#b0451a` / `#ffab86` | Aujourd'hui, en cours |
| `--natation`, `--velo`, `--course` | `#1f7fd1` / `#3f8fe0`, `#c98500` / `#c48c00`, `#d6407a` / `#d95585` | Sports |
| `--muscu`, `--repos` | `#4b5a55` / `#8b9a95`, `#9aa5a0` / `#5f6d68` | Neutres |
| `--scene-haut`, `--scene-bas` | `#e9ecea` / `#1d2624`, `#d3dad7` / `#2c3835` | Fond derrière la 3D |
| `--titre`, `--texte` | Archivo, Figtree | Polices |

Ces valeurs sont celles de l'ambiance « Vert machine ». Les quatre autres redéfinissent les mêmes noms sous `[data-ambiance]`, et les sports sous `[data-couleurs-sports]`.

| Variable | Rôle |
| --- | --- |
| `--sur-marque`, `--sur-bouton`, `--sur-present` | Texte posé sur le bandeau, un bouton, le présent |
| `--voile` | Règles et boutons discrets dans le bandeau |

Variables locales : `--s` sport, `--h` hauteur d'un dessin, `--m` durée, `--n` intensité, `--t` hauteur d'une barre, `--l` longueur, `--f` part faite, `--c` force d'une zone.

## 3. Données d'exemple (`donnees.js`)

| Nom | Contenu |
| --- | --- |
| `SPORTS`, `AUJOURDHUI`, `COURSE` | Noms des sports, date figée, course visée |
| `BLOCS`, `SEMAINE_PREPA`, `VOLUMES_PREPA` | Blocs, semaine en cours, minutes des semaines passées |
| `SEANCES` | `sport`, `type`, `jour`, `duree` (min), `cible`, `contenu`, `lieu`, `train`, `note`, `glucides`, `programme` |
| `contenu` | `repetitions`, `valeur`, `unite`, `consigne`, `niveau` (1 à 5), `recup`, `uniteRecup` |
| `fait`, `apres`, `simple` | Réalisé complet, réalisé montré après « Marquer comme faite », réalisé court |
| `EXERCICES` | `series`, `reps`, `charge` (kg), `avant`, `cle`, `erreurs`, `tempo` (s) |
| `SIGNAUX` | `valeur`, `place` et `zone` sur la règle, de 0 à 1 |
| `PROGRAMMES`, `CHARGES`, `TESTS` | Programmes, progression des charges, tests de forme |
| `HISTORIQUE` | 104 semaines : `lundi`, minutes par sport |
| `VITESSE`, `DURETE` | km/h et charge par minute, pour l'exemple seulement |

## 4. État à l'écran

| Nom | Contenu |
| --- | --- |
| `etat.douleur` | `null` non répondu, puis 0 à 10 |
| `etat.faites` | Séances faites |
| `etat.decalage`, `etat.mois`, `etat.vue` | Semaine, mois et vue du calendrier |
| `etat.sport`, `etat.mesure`, `etat.periode` | Choix de l'analyse |
| `etat.cote`, `etat.effort`, `etat.theme` | Prévu ou réalisé, effort de la série, apparence |
| `etat.ambiance`, `etat.sports`, `etat.essai` | Ambiance, couleurs des sports, panneau ouvert |
| `DOULEUR_GENANTE`, `DOULEUR_FORTE` | Seuils du bandeau, repris de l'app |
| `salle` | `exercice`, `serie`, `charges`, `reps`, `repos` (s), `minuteur`, `lecture` |

Rien n'est enregistré : recharger la page remet tout à zéro.
