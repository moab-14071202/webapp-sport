# Muscu 3D

App d'entraînement personnelle : calendrier des séances, courses et blocs, activités et mesures de santé importées de Garmin, feu du jour, nutrition, analyse, journal de musculation, et exercices animés par quatre
personnages 3D : Nolan, Maya, Malo et Inés.

```bash
npm install
npm run dev        # application locale : http://localhost:5173
npm test           # synchronisation, configuration, dates, planification, import, rapprochement, progression, analyse, santé, nutrition et assistants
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
| Séance liée à une activité, effort, note, statut | Dans l'app, en ouvrant l'activité ou la séance |
| Tests de forme : FTP, CSS, 10 km | Dans l'app, onglet Analyse |
| Douleur, poids | Dans l'app, à l'accueil et dans Santé |
| Couleurs, clair ou sombre | Dans l'app, « Compte et réglages » ; les teintes sont dans `src/socle/style/couleurs.css` |
| Repas, produits, repères de glucides | Dans l'app, page Nutrition |
| Glucides d'une séance | Dans l'app, page de chaque séance faite |
| Table des aliments | `python3 outils/aliments.py`, avec le fichier Excel de l'Anses |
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

### Mises à jour automatiques de la base

Pour que Supabase applique seul les nouvelles migrations et publie la fonction d'import à chaque envoi sur `main` :

1. Une seule fois, noter les migrations déjà exécutées à la main, sinon elles seraient rejouées. **SQL Editor** :

   ```sql
   create schema if not exists supabase_migrations;
   create table if not exists supabase_migrations.schema_migrations (version text not null primary key);
   alter table supabase_migrations.schema_migrations add column if not exists statements text[];
   alter table supabase_migrations.schema_migrations add column if not exists name text;
   insert into supabase_migrations.schema_migrations (version, name) values
     ('20261229000000', 'socle'),
     ('20261229100000', 'journal_muscu'),
     ('20261230000000', 'planification')
   on conflict (version) do nothing;
   ```

2. **Project Settings → Integrations → GitHub** : autoriser GitHub, choisir ce dépôt, dossier de travail `.`, activer
   « Deploy to production » sur `main`.

Sans cette intégration : exécuter chaque nouveau fichier de `supabase/migrations/` dans SQL Editor **avant** de publier la
version, et publier la fonction depuis l'ordinateur :
`npx supabase functions deploy importer-garmin --project-ref <référence du projet>`.

### Import Garmin

1. Créer une clé personnelle sur [Garmin Connect](https://connect.garmin.com/app/settings/personalApiToken), valable un an.
   Elle ne s'affiche qu'une fois.
2. La coller dans Supabase, **Edge Functions → Secrets**, sous le nom `GARMIN_CLE`. Nulle part ailleurs : ni dans ce dépôt, ni
   dans les variables de GitHub.

La même clé donne les activités et les mesures de santé.

Quand la clé expire, l'accueil de l'app le dit : en créer une autre et remplacer la valeur du secret.

### Relier une IA

À régler une fois dans Supabase :

1. **Authentication → URL Configuration** : Site URL, l'adresse de l'app publiée, sans barre à la fin.
2. **Authentication → OAuth Server** : activer le serveur et « Dynamic client registration », Authorization Path `/oauth/consent`.
3. **Authentication → Sign In / Providers → Email** : activer la demande du mot de passe actuel pour en changer.

Puis, dans l'app : « Compte et réglages », « Mes assistants », copier l'adresse, et la coller dans l'IA comme connecteur personnalisé. Sans
l'intégration GitHub, publier la fonction : `npx supabase functions deploy assistant --project-ref <référence du projet>`.

Pour accepter une autre IA, ajouter l'adresse de son site dans `src/modules/assistants/services/adresses.js`.

### À savoir

À la première connexion, l'app copie les quatre programmes dans la base et y envoie les réglages déjà présents sur l'appareil.
Mot de passe oublié : le changer dans Authentication → Users.

Un projet gratuit laissé sans activité peut être mis en pause par Supabase ; il se relance depuis son tableau de bord. En
attendant, l'app continue avec les données de l'appareil.

## Publication

Chaque envoi sur `main` lance `.github/workflows/publier.yml` : tests, contrôle, construction, puis mise en
ligne sur GitHub Pages. Si une étape échoue, ou si les deux variables de la base manquent, la version en ligne ne change pas. À régler une fois dans le dépôt :
Settings → Pages → Source → GitHub Actions.

## Aliments

Les valeurs nutritionnelles viennent de : Anses. 2025. Table de composition nutritionnelle des aliments Ciqual
([ciqual.anses.fr](https://ciqual.anses.fr)), réutilisée sous Licence Ouverte. Pour une nouvelle version : télécharger la table
au format Excel, lancer `outils/aliments.py`, qui écrit `public/aliments.json`, et changer l'année dans `SOURCE`.

## Contrôle visuel

Avec le serveur local lancé :

- `/outils/planche.html?animation=pont-fessier&personnage=maya` : captures sous plusieurs angles ;
- `/outils/portrait.html` : personnages debout et visages.

## Polices et icônes

Les titres sont en Archivo et les textes en Figtree, deux polices libres (licence SIL OFL, `src/socle/polices/LICENCES.txt`)
servies par l'app elle-même : aucune demande ne part vers un autre site. Les icônes viennent de Tabler Icons (licence MIT,
`src/socle/icones-licence.txt`).

## Personnages

Les personnages sont originaux, fabriqués à partir des modèles
[MakeHuman](https://static.makehumancommunity.org/) placés dans le domaine public (CC0).
Morphologie, visage, coiffure et couleurs se règlent dans `outils/personnages/fabriquer.py`,
dont l'en-tête indique les fichiers sources nécessaires.

Malo et Inés suivent en plus un portrait de face (`outils/personnages/portraits/`, images originales sous
licence CC0) : `portrait.py` ajuste la tête aux repères du visage, puis reporte la peau sur le modèle.
