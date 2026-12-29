-- Socle : programmes, prescriptions et réglages, réservés au compte connecté.
-- À exécuter une fois dans l'éditeur SQL du projet Supabase.

create table public.programmes (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'), -- repris dans l'adresse
  ordre smallint not null,
  nom text not null check (nom <> ''),
  effort text,
  repos smallint not null default 60 check (repos in (60, 90)),
  vignette text,
  primary key (user_id, id)
);

create table public.prescriptions (
  user_id uuid not null default auth.uid(),
  programme text not null,
  position smallint not null check (position > 0),
  exercice text not null, -- identifiant dans exercises.json
  series smallint not null check (series > 0),
  repetitions smallint check (repetitions > 0),
  duree smallint check (duree > 0),
  distance smallint check (distance > 0),
  relache smallint check (relache >= 0),
  par_cote boolean not null default false,
  alterne boolean not null default false,
  point_cle text not null check (point_cle <> ''),
  primary key (user_id, programme, position),
  foreign key (user_id, programme) references public.programmes on update cascade on delete cascade,
  constraint une_seule_quantite check (num_nonnulls(repetitions, duree, distance) = 1)
);

create table public.reglages (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  cle text not null,
  valeur jsonb, -- null : réglage effacé
  modifie_le timestamptz not null, -- heure de l'appareil qui a fait la modification
  primary key (user_id, cle)
);

-- Un appareil resté hors ligne ne doit pas écraser une modification plus récente faite ailleurs.
create function public.garder_le_plus_recent() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.modifie_le < old.modifie_le then
    return null;
  end if;
  return new;
end $$;

create trigger garder_le_plus_recent before update on public.reglages
  for each row execute function public.garder_le_plus_recent();

-- Copie les programmes de départ, une seule fois et d'un seul bloc.
create function public.installer_programmes(depart jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0)); -- deux appareils à la fois
  if exists (select 1 from public.programmes where user_id = auth.uid()) then
    return;
  end if;
  insert into public.programmes (id, ordre, nom, effort, repos, vignette)
  select p->>'id', n, p->>'nom', p->>'effort', (p->>'repos')::smallint, p->>'vignette'
  from jsonb_array_elements(depart) with ordinality as t(p, n);
  insert into public.prescriptions (programme, position, exercice, series, repetitions, duree, distance, relache, par_cote, alterne, point_cle)
  select p->>'id', n, e->>'exercice', (e->>'series')::smallint, (e->>'repetitions')::smallint, (e->>'duree')::smallint,
    (e->>'distance')::smallint, (e->>'relache')::smallint, coalesce((e->>'parCote')::boolean, false),
    coalesce((e->>'alterne')::boolean, false), e->>'pointCle'
  from jsonb_array_elements(depart) as p, jsonb_array_elements(p->'exercices') with ordinality as t(e, n);
end $$;

-- Accès : chacun ses lignes, rien sans connexion.
alter table public.programmes enable row level security;
alter table public.prescriptions enable row level security;
alter table public.reglages enable row level security;

create policy "ses lignes" on public.programmes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "ses lignes" on public.prescriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "ses lignes" on public.reglages for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.programmes, public.prescriptions, public.reglages from anon, authenticated;
grant select, insert, update, delete on public.programmes, public.prescriptions, public.reglages to authenticated;
revoke execute on function public.installer_programmes(jsonb), public.garder_le_plus_recent() from public, anon, authenticated;
grant execute on function public.installer_programmes(jsonb) to authenticated;
