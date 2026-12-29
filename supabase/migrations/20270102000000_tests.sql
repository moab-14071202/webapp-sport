-- Tests de forme : FTP à vélo, CSS en natation, 10 km en course.

create table public.tests (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null,
  jour date not null,
  type text not null check (type in ('ftp', 'css', '10km')),
  valeur numeric(7, 1) not null check (valeur > 0), -- ftp : W ; css : s/100 m ; 10km : s
  note text,
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

-- Mêmes règles que les autres tables : la modification la plus récente l'emporte, chacun ne voit que ses lignes.
create index tests_nouveautes on public.tests (user_id, recu_le);
create trigger garder_le_plus_recent before update on public.tests for each row execute function public.garder_le_plus_recent();
create trigger recevoir before insert or update on public.tests for each row execute function public.dater_reception();
alter table public.tests enable row level security;
create policy "ses lignes" on public.tests for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.tests from anon, authenticated;
grant select, insert, update, delete on public.tests to authenticated;
