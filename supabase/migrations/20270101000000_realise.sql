-- Réalisé : activités importées de Garmin, et ce qu'on en dit (séance liée, effort, note).

create table public.activites (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (id <> ''), -- identifiant chez la source
  source text not null default 'garmin' check (source in ('garmin', 'saisie')),
  parent text, -- triathlon ou enchaînement qui la contient
  jour date not null, -- à l'heure locale de l'activité
  debut timestamptz not null,
  sport text not null check (sport in ('natation', 'velo', 'course', 'muscu', 'autre')),
  type text, -- type précis de la source : trail_running, lap_swimming…
  nom text,
  duree integer not null check (duree >= 0), -- s, pauses déduites
  distance integer, -- m
  vitesse numeric(6, 3), -- m/s
  denivele integer, -- m, montée
  fc_moyenne smallint, -- battements/min
  fc_max smallint,
  puissance_moyenne smallint, -- W
  puissance_normalisee smallint, -- W
  calories integer, -- kcal
  charge smallint, -- charge d'entraînement calculée par la montre
  zones_fc jsonb, -- s passées dans les zones 1 à 5
  zones_puissance jsonb, -- s passées dans les zones 1 à 7
  effort smallint check (effort between 1 and 10), -- donné sur la montre
  tours jsonb check (jsonb_typeof(tours) = 'array'), -- null : pas encore lus
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

create index activites_jours on public.activites (user_id, jour);

-- À part des activités : un nouvel import n'efface jamais ce qui a été saisi.
create table public.suivis (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  activite text not null check (activite <> ''),
  seance uuid, -- séance prévue choisie à la main ; null : rapprochement automatique
  hors_plan boolean not null default false, -- à ne lier à aucune séance
  effort smallint check (effort between 1 and 10),
  note text,
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, activite)
);

do $$
declare t text;
begin
  foreach t in array array['activites', 'suivis'] loop
    execute format('create index %I on public.%I (user_id, recu_le)', t || '_nouveautes', t);
    execute format('create trigger garder_le_plus_recent before update on public.%I for each row execute function public.garder_le_plus_recent()', t);
    execute format('create trigger recevoir before insert or update on public.%I for each row execute function public.dater_reception()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "ses lignes" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
