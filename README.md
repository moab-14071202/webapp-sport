# Muscu 3D

App d'entraînement personnelle : calendrier des séances, courses et blocs, journal de musculation, et exercices animés par quatre
personnages 3D : Nolan, Maya, Malo et Inés.

```bash
npm install
npm run dev        # application locale : http://localhost:5173
npm test           # synchronisation, configuration, dates, planification et progression
npm run verifier   # contrôle des programmes de départ, de exercises.json et des postures
npm run build      # version à publier, dans dist/
npm run preview    # essai de la version construite, avec le hors-ligne
```

L'app demande une base Supabase : voir « Base de données ».

| Quoi modifier | Où |
| --- | --- |
| Textes et animations des exercices | `public/exercises.json` |
| Tes programmes (séries, répétitions, repos) | Tables `programmes` et `prescriptions`, dans Supabase → Table Editor |
| Séances prévues, modèles de semaine, courses, blocs | Dans l'app, onglets Calendrier et Objectifs |
| Programmes copiés dans une base vide | `src/socle/programmes-depart.json` |

- [METHODOLOGIE.md](METHODOLOGIE.md) : démarche, architecture et choix techniques.
- [VARIABLES.md](VARIABLES.md) : données, réglages et constantes.

## Base de données

À faire une fois, avant la première publication de cette version :

1. Créer un projet sur [supabase.com](https://supabase.com), dans une région européenne.
2. **SQL Editor** : coller et exécuter chaque fichier de `supabase/migrations/`, un par un, dans l'ordre des noms.
3. **Authentication → Sign In / Providers** : désactiver « Allow new users to sign up ».
4. **Authentication → Users → Add user** : créer ton compte, adresse et mot de passe, en cochant « Auto Confirm User ».
5. **Project Settings → API Keys** : copier l'adresse du projet et la clé **publishable** (`sb_publishable_…`).
   La clé secrète (`sb_secret_…`) ne sert pas ici et ne doit être copiée nulle part.
6. Sur l'ordinateur : copier `.env.example` en `.env.local` et y mettre ces deux valeurs.
7. Sur GitHub : Settings → Secrets and variables → Actions → **Variables**, créer `VITE_SUPABASE_URL` et
   `VITE_SUPABASE_CLE_PUBLIQUE`.

Quand une nouvelle version ajoute un fichier dans `supabase/migrations/`, l'exécuter **avant** de publier cette version.

À la première connexion, l'app copie les quatre programmes dans la base et y envoie les réglages déjà présents sur l'appareil.
Mot de passe oublié : le changer dans Authentication → Users.

Un projet gratuit laissé sans activité peut être mis en pause par Supabase ; il se relance depuis son tableau de bord. En
attendant, l'app continue avec les données de l'appareil.

## Publication

Chaque envoi sur `main` lance `.github/workflows/publier.yml` : tests, contrôle, construction, puis mise en
ligne sur GitHub Pages. Si une étape échoue, ou si les deux variables de la base manquent, la version en ligne ne change pas. À régler une fois dans le dépôt :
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
