// Jours écrits AAAA-MM-JJ, sans heure ni fuseau. Les calculs se font en temps universel : pas de changement d'heure.
const JOUR = 86400000;
const versTemps = (jour) => Date.parse(`${jour}T00:00:00Z`);
const depuisTemps = (temps) => new Date(temps).toISOString().slice(0, 10);

/** Date du jour, à l'heure de l'appareil. */
export const aujourdhui = (maintenant = new Date()) => maintenant.toLocaleDateString('sv'); // le suédois écrit AAAA-MM-JJ

export const estJour = (texte) => /^\d{4}-\d\d-\d\d$/.test(texte ?? '') && !Number.isNaN(versTemps(texte)) && depuisTemps(versTemps(texte)) === texte;
export const ajouterJours = (jour, n) => depuisTemps(versTemps(jour) + n * JOUR);
/** Nombre de jours de `a` à `b`. */
export const ecart = (a, b) => Math.round((versTemps(b) - versTemps(a)) / JOUR);
/** Rang dans la semaine : 0 pour lundi, 6 pour dimanche. */
export const rangSemaine = (jour) => (new Date(versTemps(jour)).getUTCDay() + 6) % 7;
export const lundi = (jour) => ajouterJours(jour, -rangSemaine(jour));
export const joursDepuis = (jour, n) => Array.from({ length: n }, (_, i) => ajouterJours(jour, i));

export const ajouterMois = (mois, n) => {
  const [annee, m] = mois.split('-').map(Number);
  return depuisTemps(Date.UTC(annee, m - 1 + n, 1)).slice(0, 7);
};
/** Jours affichés pour un mois AAAA-MM : des semaines entières. */
export function joursDuMois(mois) {
  const premier = lundi(`${mois}-01`);
  const fin = ajouterJours(`${ajouterMois(mois, 1)}-01`, -1);
  return joursDepuis(premier, ecart(premier, lundi(fin)) + 7);
}

const format = (options) => {
  const f = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...options });
  return (jour) => f.format(versTemps(jour));
};
export const majuscule = (texte) => texte[0].toUpperCase() + texte.slice(1);
export const jourLong = format({ weekday: 'long', day: 'numeric', month: 'long' });
export const jourCourt = format({ weekday: 'short', day: 'numeric' });
export const dateLongue = format({ day: 'numeric', month: 'long', year: 'numeric' });
export const jourCourtMois = format({ day: 'numeric', month: 'short' });
export const moisCourt = format({ month: 'short' });
const jourSeul = format({ day: 'numeric' });
const jourMois = format({ day: 'numeric', month: 'long' });
/** « 4 au 10 janvier 2027 », « 28 décembre au 3 janvier 2027 ». */
export const periode = (debut, fin) => `${(debut.slice(0, 7) === fin.slice(0, 7) ? jourSeul : jourMois)(debut)} au ${dateLongue(fin)}`;
/** « 4 au 10 janv. », pour un titre ou une légende. */
export const periodeCourte = (debut, fin) => `${(debut.slice(0, 7) === fin.slice(0, 7) ? jourSeul : jourCourtMois)(debut)} au ${jourCourtMois(fin)}`;
const moisLong = format({ month: 'long', year: 'numeric' });
export const nomMois = (mois) => majuscule(moisLong(`${mois}-01`));
