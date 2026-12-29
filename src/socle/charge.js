// Charge d'entraînement : calculs sans effet, sur des activités déjà lues. Sert à l'analyse et à la récupération.
import { ajouterJours, ecart, joursDepuis } from './dates.js';
import { mediane, somme } from './nombres.js';
import { ENTRAINEMENT } from './sports.js';

/** Effort d'une activité : celui saisi dans l'app, sinon celui de la montre, sinon null. */
export function lireEfforts(suivis) {
  const saisis = new Map(suivis.map((s) => [s.activite, s.effort]));
  return (a) => saisis.get(a.id) ?? a.effort ?? null;
}

const ECHELLE = 0.3; // charge par minute et par point d'effort, faute de mieux
const EFFORT = 4; // effort supposé d'une séance qui n'en a pas
const ASSEZ = 5; // séances nécessaires pour régler l'échelle sur la personne

/**
 * Charge de chaque jour. Celle de la montre, sinon durée × effort, à l'échelle des séances qui ont les deux.
 * `effortDe(activite)` : effort de 1 à 10, ou null. Renvoie { jours: Map(jour → charge), estimees: [activités] }.
 */
export function chargesParJour(activites, effortDe) {
  const rapports = activites.filter((a) => a.charge > 0 && a.duree >= 600 && effortDe(a)).map((a) => a.charge / (a.duree / 60 * effortDe(a)));
  const echelle = rapports.length >= ASSEZ ? mediane(rapports) : ECHELLE;
  const jours = new Map();
  const estimees = [];
  for (const a of activites) {
    let { charge } = a;
    if (charge == null) {
      if (!ENTRAINEMENT.includes(a.sport)) continue; // une marche sans charge ne fatigue pas
      charge = a.duree / 60 * (effortDe(a) ?? EFFORT) * echelle;
      estimees.push(a);
    }
    jours.set(a.jour, (jours.get(a.jour) ?? 0) + charge);
  }
  return { jours, estimees };
}

const AIGUE = 7; // jours
export const CHRONIQUE = 28; // jours

/**
 * Suivi jour par jour, de `debut` à `fin` : [{ jour, aigue, chronique, ratio }].
 * `aigue` : charge des 7 derniers jours ; `chronique` : charge d'une semaine moyenne sur 28 jours, null sans 28 jours d'historique.
 */
export function suivreCharge(jours, debut, fin) {
  const premier = [...jours.keys()].sort()[0];
  const total = (jour, n) => somme(joursDepuis(ajouterJours(jour, 1 - n), n).map((j) => jours.get(j) ?? 0));
  return joursDepuis(debut, ecart(debut, fin) + 1).map((jour) => {
    const assez = premier && ecart(premier, jour) >= CHRONIQUE - 1;
    const aigue = total(jour, AIGUE);
    const chronique = assez ? total(jour, CHRONIQUE) / (CHRONIQUE / AIGUE) : null;
    return { jour, aigue, chronique, ratio: chronique ? aigue / chronique : null };
  });
}

/** Situation d'un ratio : `allegee`, `habituelle`, `hausse`, `forte`, ou null. */
export function situation(ratio) {
  if (ratio === null) return null;
  if (ratio < 0.8) return 'allegee';
  if (ratio <= 1.3) return 'habituelle';
  return ratio < 1.5 ? 'hausse' : 'forte';
}

/** Vrai si une semaine entière sans charge figure dans les 28 derniers jours du suivi : l'habitude est alors sous-estimée. */
export const enReprise = (suivi) => suivi.slice(-CHRONIQUE).some((s) => s.aigue === 0);
