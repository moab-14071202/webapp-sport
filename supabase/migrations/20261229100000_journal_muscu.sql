-- Journal de musculation : une ligne par série réalisée.
-- À exécuter une fois dans l'éditeur SQL du projet Supabase, après 20261229000000_socle.sql.

create table public.journal_muscu (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  debut timestamptz not null, -- début de la séance, qui l'identifie
  position smallint not null check (position > 0), -- rang de l'exercice dans le programme
  serie smallint not null check (serie > 0),
  programme text not null check (programme <> ''),
  exercice text not null check (exercice <> ''),
  repetitions smallint check (repetitions between 0 and 999),
  charge numeric(5, 2) check (charge >= 0), -- kg ; null : sans charge
  effort smallint check (effort between 1 and 10),
  duree smallint check (duree > 0), -- s, pour un maintien
  distance smallint check (distance > 0), -- m, pour un trajet
  supprime boolean not null default false, -- gardée pour prévenir les autres appareils
  modifie_le timestamptz not null, -- heure de l'appareil qui a fait la modification
  recu_le timestamptz not null default clock_timestamp(), -- heure de la base : un appareil ne demande que les nouveautés
  primary key (user_id, debut, position, serie)
);

create index journal_muscu_nouveautes on public.journal_muscu (user_id, recu_le);

create function public.dater_reception() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.recu_le := clock_timestamp();
  return new;
end $$;

create trigger garder_le_plus_recent before update on public.journal_muscu
  for each row execute function public.garder_le_plus_recent();
create trigger recevoir before insert or update on public.journal_muscu
  for each row execute function public.dater_reception();

alter table public.journal_muscu enable row level security;
create policy "ses lignes" on public.journal_muscu for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.journal_muscu from anon, authenticated;
grant select, insert, update, delete on public.journal_muscu to authenticated;
revoke execute on function public.dater_reception() from public, anon, authenticated;
