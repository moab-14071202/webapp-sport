-- Assistants autorisés par la personne : leur session porte un `client_id`, celle de l'app n'en a pas.
-- Ils lisent les lignes de la personne et n'écrivent que des séances prévues, même en passant à côté des outils proposés.

create function public.est_un_assistant() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'client_id', '') <> '';
$$;

do $$
declare
  t text;
  ecriture boolean;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    ecriture := t = 'seances_prevues';
    if not ecriture then
      execute format('create policy "assistants : pas d''ajout" on public.%I as restrictive for insert to authenticated with check (not (select public.est_un_assistant()))', t);
      execute format('create policy "assistants : pas de changement" on public.%I as restrictive for update to authenticated using (not (select public.est_un_assistant()))', t);
    end if;
    execute format('create policy "assistants : pas d''effacement" on public.%I as restrictive for delete to authenticated using (not (select public.est_un_assistant()))', t);
  end loop;
end $$;
