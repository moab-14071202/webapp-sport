// Feu du jour : fonctions sans effet, sur des lignes déjà lues. C'est un repère d'entraînement, pas un avis médical.
import { ajouterJours, ecart, joursDepuis } from '../../../socle/dates.js';
import { moyenne } from '../../../socle/nombres.js';

export const DOULEUR_FORTE = 6; // sur 10 : feu rouge à elle seule
export const DOULEUR_GENANTE = 3; // sur 10 : feu orange à elle seule
export const NUIT_COURTE = 360; // min
export const HAUSSE_FC = 5; // battements/min au-dessus de l'habitude
export const RATIO_HAUT = 1.3; // charge des 7 derniers jours ÷ habitude
const HABITUDE = 28; // jours qui servent de référence
const ASSEZ = 7; // jours mesurés pour connaître une habitude
const RAPPEL = 7; // jours pendant lesquels on redemande des nouvelles d'une douleur
const DURABLE = 7; // jours à partir desquels une douleur mérite un avis

const parJour = (lignes) => new Map(lignes.map((l) => [l.jour, l]));

/** Chaque jugement donne { alerte, valeur, … } pour un jour, ou null si les mesures manquent. */
const JUGEMENTS = {
  vfc(mesures, jour) { // la moyenne de 7 nuits : une seule nuit varie trop pour conclure
    const { vfc_semaine: valeur, vfc_basse: bas, vfc_haute: haut } = mesures.get(jour) ?? {};
    return valeur && bas ? { alerte: valeur < bas, valeur, bas, haut } : null;
  },
  fc_repos(mesures, jour) {
    const valeur = mesures.get(jour)?.fc_repos;
    const avant = joursDepuis(ajouterJours(jour, -HABITUDE), HABITUDE).map((j) => mesures.get(j)?.fc_repos).filter(Boolean);
    if (!valeur || avant.length < ASSEZ) return null;
    const habitude = moyenne(avant);
    return { alerte: valeur - habitude >= HAUSSE_FC, valeur, habitude: Math.round(habitude) };
  },
  sommeil(mesures, jour) {
    const { sommeil: valeur, score_sommeil: score } = mesures.get(jour) ?? {};
    return valeur ? { alerte: valeur < NUIT_COURTE, valeur, score } : null;
  },
};

/**
 * Les quatre signaux de fatigue d'un jour : [{ id, etat, … }]. `etat` : `bon`, `alerte`, `inconnu` (mesure du jour manquante)
 * ou `absent` (jamais mesuré ces dernières semaines : l'app n'attend rien). `ratio` : rapport de charge, ou null ; `reprise` : après une pause.
 */
export function lireSignaux(mesures, jour, { ratio, reprise }) {
  const connues = parJour(mesures);
  const signaux = Object.entries(JUGEMENTS).map(([id, juger]) => {
    const jugement = juger(connues, jour);
    if (jugement) return { id, etat: jugement.alerte ? 'alerte' : 'bon', ...jugement };
    const deja = joursDepuis(ajouterJours(jour, -HABITUDE), HABITUDE).some((j) => juger(connues, j));
    return { id, etat: deja ? 'inconnu' : 'absent' };
  });
  return [...signaux, ratio === null ? { id: 'charge', etat: 'absent' } : { id: 'charge', etat: ratio > RATIO_HAUT ? 'alerte' : 'bon', valeur: ratio, reprise }];
}

const memeEndroit = (a, b) => a.zone === b.zone && a.cote === b.cote;

/**
 * Douleur à prendre en compte un jour donné : { douleur, zone, cote, jour, aConfirmer, durable }, ou null si rien n'a été noté.
 * `aConfirmer` : gênante il y a moins d'une semaine, sans nouvelles aujourd'hui ; `durable` : au même endroit depuis au moins une semaine.
 */
export function lireDouleur(ressentis, jour) {
  const notees = ressentis.filter((r) => r.douleur !== null && r.jour <= jour).sort((a, b) => b.jour.localeCompare(a.jour));
  const [derniere] = notees;
  if (!derniere) return null;
  const duJour = derniere.jour === jour;
  if (!duJour && (derniere.douleur < DOULEUR_GENANTE || ecart(derniere.jour, jour) > RAPPEL)) return null;
  // On remonte tant que la douleur reste au même endroit, sans jour « rien à signaler » ni trou de plus d'une semaine.
  let debut = derniere.jour;
  for (const r of notees) {
    if (r.douleur < DOULEUR_GENANTE || !memeEndroit(r, derniere) || ecart(r.jour, debut) > RAPPEL) break;
    debut = r.jour;
  }
  const { douleur, zone, cote } = derniere;
  return { douleur, zone, cote, jour: derniere.jour, aConfirmer: !duJour, durable: douleur >= DOULEUR_GENANTE && ecart(debut, jour) >= DURABLE };
}

/**
 * Feu du jour : { couleur, raison }. `raison` n'existe que pour le gris : `douleur` (à confirmer), `nuit` (rien reçu) ou `mesures` (trop de trous).
 * Vert seulement si les signaux inconnus ne pourraient pas changer la couleur.
 */
export function decider(signaux, douleur) {
  const compter = (etat) => signaux.filter((s) => s.etat === etat).length;
  const alertes = compter('alerte');
  const note = douleur && !douleur.aConfirmer ? douleur.douleur : 0;
  if (note >= DOULEUR_FORTE || alertes >= 3) return { couleur: 'rouge' };
  if (note >= DOULEUR_GENANTE || alertes >= 2) return { couleur: 'orange' };
  if (douleur?.aConfirmer) return { couleur: 'gris', raison: 'douleur' };
  if (!signaux.some((s) => s.id !== 'charge' && (s.etat === 'bon' || s.etat === 'alerte'))) return { couleur: 'gris', raison: 'nuit' };
  if (alertes + compter('inconnu') >= 2) return { couleur: 'gris', raison: 'mesures' };
  return { couleur: 'vert' };
}

/** Poids connus, du plus ancien au plus récent : celui saisi dans l'app passe avant celui de Garmin. */
export function lirePoids(mesures, ressentis) {
  const poids = new Map(mesures.filter((m) => m.poids).map((m) => [m.jour, Number(m.poids)]));
  for (const r of ressentis) if (r.poids) poids.set(r.jour, Number(r.poids));
  return [...poids].map(([jour, valeur]) => ({ jour, valeur })).sort((a, b) => a.jour.localeCompare(b.jour));
}

/** Ajoute à chaque point sa `tendance` : la moyenne des `n` derniers jours. */
export const lisser = (points, n) => points.map((p) => {
  const debut = ajouterJours(p.jour, 1 - n);
  return { ...p, tendance: moyenne(points.filter((q) => q.jour >= debut && q.jour <= p.jour).map((q) => q.valeur)) };
});
