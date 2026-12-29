-- Le vélo électrique ne compte plus comme du vélo : même règle que l'import, pour les activités déjà en place.
update public.activites set sport = 'autre', modifie_le = now()
where sport = 'velo' and type ~ '(^|_)e_?(bik|enduro)';
