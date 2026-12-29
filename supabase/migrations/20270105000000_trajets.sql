-- Les petits trajets à vélo sans capteur ne comptent plus comme du vélo. La base ne garde pas la cadence :
-- vider `temps_total` fait relire ces sorties chez Garmin, et l'import applique la règle avec toutes les mesures.
update public.activites set temps_total = null
where source = 'garmin' and sport = 'velo' and parent is null and distance < 10000;
