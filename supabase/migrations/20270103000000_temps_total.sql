-- Temps écoulé entre le début et la fin, arrêts compris. `duree` devient le temps roulé pour le vélo.
-- Vide pour les activités déjà importées : l'import suivant les relit chez Garmin et le remplit.
alter table public.activites add column temps_total integer check (temps_total >= 0);
