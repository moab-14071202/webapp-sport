// Calculs de la planification : fonctions sans effet, sur des lignes déjà lues.
import { ajouterJours, ecart, lundi } from '../../../socle/dates.js';
import { ecrireDuree, SPORTS } from '../../../socle/sports.js';
import { nombre } from '../../../socle/texte.js';

export const trier = (seances) => [...seances].sort((a, b) => a.jour.localeCompare(b.jour) || a.ordre - b.ordre || a.id.localeCompare(b.id));

/** Secondes → « 5 h 30 min », « 42 min 15 s ». */
export function ecrireChrono(secondes) {
  const [h, m, s] = [Math.floor(secondes / 3600), Math.floor(secondes / 60) % 60, secondes % 60];
  return [h && `${h}\u00a0h`, (m || (h && s)) && `${m}\u00a0min`, s && `${s}\u00a0s`].filter(Boolean).join('\u00a0');
}

/** Durée prévue, au total et par sport : { total, sports: [{ sport, minutes }] }. */
export function volume(seances) {
  const sports = Object.keys(SPORTS)
    .map((sport) => ({ sport, minutes: seances.reduce((t, s) => t + (s.sport === sport ? s.duree ?? 0 : 0), 0) }))
    .filter(({ minutes }) => minutes);
  return { total: sports.reduce((t, s) => t + s.minutes, 0), sports };
}

const EN_MINUTES = { min: 1, s: 1 / 60 };

/** Durée du contenu, en minutes ; null s'il est vide ou si une étape est en distance. */
export function dureeContenu(contenu) {
  if (!contenu.length) return null;
  let total = 0;
  for (const { repetitions, valeur, unite, recup, uniteRecup } of contenu) {
    if (!EN_MINUTES[unite] || (recup && !EN_MINUTES[uniteRecup])) return null;
    total += repetitions * valeur * EN_MINUTES[unite];
    if (recup) total += Math.max(1, repetitions - 1) * recup * EN_MINUTES[uniteRecup]; // pas de récupération après la dernière
  }
  return Math.max(1, Math.round(total));
}

/** « 6 × 3 min à 4:10/km, récup 90 s ». */
export function ecrireEtape({ repetitions, valeur, unite, consigne, recup, uniteRecup }) {
  const effort = `${repetitions > 1 ? `${repetitions}\u00a0×\u00a0` : ''}${nombre(valeur)}\u00a0${unite}`;
  return `${effort}${consigne ? ` ${consigne}` : ''}${recup ? `, récup ${nombre(recup)}\u00a0${uniteRecup}` : ''}`;
}

/**
 * Met une séance à un rang d'une journée. Renvoie les seules lignes qui changent.
 * `rang` : place parmi les autres séances du jour d'arrivée.
 */
export function deplacer(seances, id, jour, rang) {
  const seance = seances.find((s) => s.id === id);
  const suite = trier(seances.filter((s) => s.jour === jour && s.id !== id));
  suite.splice(rang, 0, seance);
  return suite.map((s, ordre) => ({ ...s, jour, ordre })).filter((s) => {
    const avant = seances.find((a) => a.id === s.id);
    return avant.jour !== s.jour || avant.ordre !== s.ordre;
  });
}

/** Rang d'une séance ajoutée en fin de journée. */
export const rangSuivant = (seances, jour) => Math.max(-1, ...seances.filter((s) => s.jour === jour).map((s) => s.ordre)) + 1;

const COPIES = ['ordre', 'sport', 'type', 'programme', 'duree', 'cible', 'contenu', 'lieu', 'note'];
const copier = (objet, champs) => Object.fromEntries(champs.map((c) => [c, objet[c] ?? null]));

/** Contenu d'un modèle à partir d'une semaine ; `rang` : 0 pour lundi. */
export function versModele(debut, seances, jours) {
  const dedans = ({ jour }) => lundi(jour) === debut;
  return {
    seances: trier(seances.filter(dedans)).map((s) => ({ rang: ecart(debut, s.jour), ...copier(s, COPIES) })),
    jours: jours.filter(dedans).map((j) => ({ rang: ecart(debut, j.jour), ...copier(j, ['lieu', 'train', 'note']) })).sort((a, b) => a.rang - b.rang),
  };
}

/** Lignes à noter pour poser un modèle sur une semaine, après les séances déjà là. */
export function depuisModele(modele, debut, seances, nouvelId) {
  return {
    seances: modele.seances.map(({ rang, ...s }) => {
      const jour = ajouterJours(debut, rang);
      return { ...s, id: nouvelId(), jour, ordre: rangSuivant(seances, jour) + s.ordre };
    }),
    jours: modele.jours.map(({ rang, ...j }) => ({ ...j, jour: ajouterJours(debut, rang) })),
  };
}

/** Bloc d'un jour, avec la semaine en cours : { bloc, semaine, sur }, ou null. Le plus récent gagne si deux se chevauchent. */
export function blocDuJour(blocs, jour) {
  const bloc = blocs.filter((b) => b.debut <= jour && jour <= b.fin).sort((a, b) => b.debut.localeCompare(a.debut))[0];
  if (!bloc) return null;
  const semaines = (fin) => ecart(lundi(bloc.debut), lundi(fin)) / 7 + 1;
  return { bloc, semaine: semaines(jour), sur: semaines(bloc.fin) };
}

/** « Aujourd'hui », « Demain », « Dans 159 jours ». */
export function rebours(aujourdhui, jour) {
  const n = ecart(aujourdhui, jour);
  if (n === 0) return 'Aujourd’hui';
  if (n === 1) return 'Demain';
  return n > 0 ? `Dans ${n}\u00a0jours` : `Il y a ${-n}\u00a0jour${n < -1 ? 's' : ''}`;
}

/** Vrai si la séance demande un lieu où l'on n'est pas ce jour-là. */
export const lieuImpossible = (seance, jour) => Boolean(seance.lieu && jour?.lieu
  && seance.lieu.localeCompare(jour.lieu, 'fr', { sensitivity: 'base' }) !== 0);

const PART_ALLEGEE = 0.6; // part de la durée gardée
const COURTE = 15; // min : une séance allégée ne descend pas plus bas
const ORIGINE = 'Prévu au départ : ';

/** Note de la séance, complétée une seule fois par ce qui était prévu. */
const garderTrace = (s, nom) => (s.note?.includes(ORIGINE) ? s.note
  : [s.note, ORIGINE + [nom, s.duree && ecrireDuree(s.duree), s.cible, ...s.contenu.map(ecrireEtape)].filter(Boolean).join(', ').replaceAll('\u00a0', ' ')].filter(Boolean).join('\n'));

/** Version plus courte et facile d'une séance. `nom` : nom affiché, gardé dans la note avec le reste du prévu. */
export function alleger(s, nom) {
  const { types } = SPORTS[s.sport];
  return {
    ...s,
    type: ['Récupération', 'Technique'].find((t) => types.includes(t)) ?? null,
    duree: s.duree && Math.min(s.duree, Math.max(COURTE, Math.round(s.duree * PART_ALLEGEE / 5) * 5)),
    cible: s.sport === 'muscu' ? 'Charges légères, loin de l’échec' : 'Facile, zones 1 et 2',
    contenu: [],
    note: garderTrace(s, nom),
  };
}

export const enRepos = (s, nom) => ({ ...s, sport: 'repos', type: null, programme: null, duree: null, cible: null, contenu: [], note: garderTrace(s, nom) });

const RECHERCHE = 6; // jours
/** Premier jour sans séance après `jour`, dans la semaine qui suit ; undefined s'il n'y en a pas. */
export const jourLibre = (seances, jour) => Array.from({ length: RECHERCHE }, (_, i) => ajouterJours(jour, i + 1))
  .find((j) => !seances.some((s) => s.jour === j && s.sport !== 'repos'));
