import { journal } from './donnees.js';

/** Séries réalisées, de la plus ancienne à la plus récente. */
export const lireJournal = () => journal.lire()
  .sort((a, b) => a.debut - b.debut || a.position - b.position || a.serie - b.serie);

export const lireSerie = journal.trouver;

export const noterSerie = (serie) => journal.noter([serie]);

export const supprimerSeance = (debut) => journal.supprimer(lireJournal().filter((l) => l.debut === debut));
