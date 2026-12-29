-- Nutrition : produits ajoutés à la main, repas du jour, repas habituels, et ce qui est pris pendant une séance.

-- Produits absents de la table des aliments : gels, barres, boissons… Valeurs pour 100 g, 100 ml ou une unité.
create table public.produits (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null,
  nom text not null check (length(nom) between 1 and 80),
  unite text not null check (unite in ('g', 'ml', 'unite')),
  kcal numeric(6, 1) check (kcal between 0 and 5000),
  glucides numeric(5, 1) not null check (glucides between 0 and 1000), -- g
  proteines numeric(5, 1) check (proteines between 0 and 1000), -- g
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

-- `lignes` : [{ aliment, nom, unite, quantite, kcal, glucides, proteines }]. Les valeurs y sont recopiées :
-- corriger un produit ne change pas les repas déjà notés.
create table public.repas (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  jour date not null,
  moment text not null check (moment in ('petit-dejeuner', 'dejeuner', 'collation', 'diner')),
  lignes jsonb not null default '[]' check (jsonb_typeof(lignes) = 'array'),
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, jour, moment)
);

create table public.repas_habituels (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null,
  nom text not null check (length(nom) between 1 and 80),
  lignes jsonb not null default '[]' check (jsonb_typeof(lignes) = 'array'),
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

-- Ce qui a été pris pendant une activité, comme `suivis` : un nouvel import de l'activité n'y touche pas.
create table public.ravitaillements (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  activite text not null,
  lignes jsonb not null default '[]' check (jsonb_typeof(lignes) = 'array'), -- vide : rien pris
  ventre text check (ventre in ('bien', 'moyen', 'mal')),
  supprime boolean not null default false,
  modifie_le timestamptz not null,
  recu_le timestamptz not null default clock_timestamp(),
  primary key (user_id, activite)
);

-- Mêmes règles que les autres tables : la modification la plus récente l'emporte, chacun ne voit que ses lignes.
do $$
declare t text;
begin
  foreach t in array array['produits', 'repas', 'repas_habituels', 'ravitaillements'] loop
    execute format('create index %I on public.%I (user_id, recu_le)', t || '_nouveautes', t);
    execute format('create trigger garder_le_plus_recent before update on public.%I for each row execute function public.garder_le_plus_recent()', t);
    execute format('create trigger recevoir before insert or update on public.%I for each row execute function public.dater_reception()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "ses lignes" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
