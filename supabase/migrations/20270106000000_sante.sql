-- Santé : mesures de la montre, et ce que la personne note elle-même (douleur, poids).

-- Une ligne par jour relu chez Garmin, même sans mesure : l'import sait ainsi jusqu'où il est remonté.
create table public.mesures (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  jour date not null, -- le sommeil et la VFC d'une nuit comptent pour le jour du réveil
  sommeil smallint, -- min, siestes non comprises
  score_sommeil smallint, -- sur 100
  vfc smallint, -- ms, moyenne de la nuit
  vfc_semaine smallint, -- ms, moyenne des 7 dernières nuits
  vfc_basse smallint, -- ms, zone habituelle calculée par Garmin
  vfc_haute smallint,
  fc_repos smallint, -- battements/min
  poids numeric(4, 1), -- kg
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, jour)
);

-- À part des mesures : un nouvel import n'efface jamais ce qui a été saisi.
create table public.ressentis (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  jour date not null,
  douleur smallint check (douleur between 0 and 10), -- null : pas de réponse ; 0 : rien à signaler
  zone text,
  cote text check (cote in ('gauche', 'droit')),
  poids numeric(4, 1) check (poids between 20 and 300), -- kg
  note text,
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, jour)
);

-- Mêmes règles que les autres tables : la modification la plus récente l'emporte, chacun ne voit que ses lignes.
do $$
declare t text;
begin
  foreach t in array array['mesures', 'ressentis'] loop
    execute format('create index %I on public.%I (user_id, recu_le)', t || '_nouveautes', t);
    execute format('create trigger garder_le_plus_recent before update on public.%I for each row execute function public.garder_le_plus_recent()', t);
    execute format('create trigger recevoir before insert or update on public.%I for each row execute function public.dater_reception()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "ses lignes" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
