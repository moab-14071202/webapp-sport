import { aujourdhui, estJour, lundi } from '../../socle/dates.js';
import { afficherCalendrier } from './ecrans/calendrier.js';
import { afficherObjectifs } from './ecrans/objectifs.js';

/**
 * Module de planification. `programmes()` donne les programmes de musculation : [{ id, nom, duree }].
 * Adresses : #calendrier (cette semaine), #calendrier/2027-01-04, #calendrier/mois/2027-01, #objectifs.
 */
export function creerPlanification(racine, { montrer, programmes }) {
  return {
    /** Ouvre l'écran de l'adresse, ou renvoie undefined si elle n'est pas au module. */
    ouvrir([id, partie, precision]) {
      if (id === 'objectifs') {
        return montrer({ titre: 'Objectifs', adresse: 'objectifs', onglet: 'objectifs', afficher: () => afficherObjectifs(racine) });
      }
      if (id !== 'calendrier') return undefined;
      const mois = partie === 'mois' ? (estJour(`${precision}-01`) ? precision : aujourdhui().slice(0, 7)) : null;
      const choisi = estJour(partie) ? partie : null;
      return montrer({
        titre: 'Calendrier',
        adresse: mois ? `calendrier/mois/${mois}` : choisi ? `calendrier/${choisi}` : 'calendrier',
        onglet: 'calendrier',
        afficher: () => afficherCalendrier(racine, { mois, debut: mois ? null : lundi(choisi ?? aujourdhui()), programmes: programmes() }),
      });
    },
  };
}
