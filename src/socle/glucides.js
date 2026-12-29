// Repères de glucides pendant l'effort, en grammes par heure. Ils se règlent dans la page Nutrition.
import { lireReglages } from './reglages.js';

const DEBUT = 60; // min, en dessous rien n'est obligatoire
const LONG = 150; // min, au-delà le corps a besoin d'apports plus élevés
export const REPERES = { moyen: [30, 60], long: [60, 90] };
const SPORTS_RAVITAILLES = ['velo', 'course']; // on ne mange pas en nageant

export const lireReperes = () => ({ ...REPERES, ...lireReglages().glucides });

/** Vrai si l'on peut se ravitailler pendant cette séance et qu'elle est assez longue. `duree` en minutes. */
export const aRavitailler = ({ sport, duree }) => SPORTS_RAVITAILLES.includes(sport) && duree >= DEBUT;

/** Objectif d'une séance : { bas, haut } en g/h, `total` en g arrondi à 5, `long` ; null si rien n'est nécessaire. `duree` en minutes. */
export function objectifGlucides({ sport, duree }, reperes = lireReperes()) {
  if (!aRavitailler({ sport, duree })) return null;
  const long = duree > LONG;
  const [bas, haut] = long ? reperes.long : reperes.moyen;
  return { bas, haut, long, total: [bas, haut].map((g) => Math.round(g * duree / 60 / 5) * 5) };
}

/** « 60 à 90 g par heure, soit 180 à 270 g ». */
export const ecrireObjectif = ({ bas, haut, total: [mini, maxi] }) => (bas === haut
  ? `${bas}\u00a0g par heure, soit ${mini}\u00a0g`
  : `${bas} à ${haut}\u00a0g par heure, soit ${mini} à ${maxi}\u00a0g`);

/** Place d'une valeur par rapport à l'objectif : 'sous', 'dans' ou 'dessus'. */
export function situer(valeur, { bas, haut }) {
  if (valeur < bas) return 'sous';
  return valeur > haut ? 'dessus' : 'dans';
}
