-- Planification : séances prévues, contraintes des jours, blocs, courses et modèles de semaine.
-- À exécuter une fois dans l'éditeur SQL du projet Supabase, après 20261229100000_journal_muscu.sql.

create table public.seances_prevues (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null,
  jour date not null,
  ordre smallint not null default 0, -- rang dans la journée
  sport text not null check (sport in ('natation', 'velo', 'course', 'muscu', 'repos')),
  type text, -- endurance, seuil, brique…
  programme text, -- programme de musculation
  duree smallint check (duree > 0), -- min
  cible text, -- allure, puissance ou fréquence cardiaque
  contenu jsonb not null default '[]' check (jsonb_typeof(contenu) = 'array'), -- étapes
  lieu text,
  note text,
  statut text not null default 'prevue' check (statut in ('prevue', 'faite', 'partielle', 'manquee')),
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

create table public.jours (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  jour date not null,
  lieu text, -- où l'on est ce jour-là
  train boolean not null default false,
  note text,
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, jour)
);

create table public.blocs (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null,
  nom text not null check (nom <> ''),
  debut date not null,
  fin date not null,
  objectif text,
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, id),
  check (fin >= debut)
);

create table public.courses (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null,
  jour date not null,
  nom text not null check (nom <> ''),
  format text, -- distance ou format
  lieu text,
  objectif integer check (objectif > 0), -- s
  resultat integer check (resultat > 0), -- s
  note text,
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

create table public.modeles (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null,
  nom text not null check (nom <> ''),
  seances jsonb not null default '[]' check (jsonb_typeof(seances) = 'array'),
  jours jsonb not null default '[]' check (jsonb_typeof(jours) = 'array'),
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

-- Mêmes règles pour les cinq tables : la modification la plus récente l'emporte, chacun ne voit que ses lignes.
do $$
declare t text;
begin
  foreach t in array array['seances_prevues', 'jours', 'blocs', 'courses', 'modeles'] loop
    execute format('create index %I on public.%I (user_id, recu_le)', t || '_nouveautes', t);
    execute format('create trigger garder_le_plus_recent before update on public.%I for each row execute function public.garder_le_plus_recent()', t);
    execute format('create trigger recevoir before insert or update on public.%I for each row execute function public.dater_reception()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "ses lignes" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
