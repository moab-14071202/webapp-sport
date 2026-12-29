// Calculs de l'analyse : fonctions sans effet, sur des activités déjà lues.
import { CHRONIQUE } from '../../../socle/charge.js';
import { ajouterJours, ecart, lundi } from '../../../socle/dates.js';
import { moyenne, somme } from '../../../socle/nombres.js';
import { ENTRAINEMENT } from '../../../socle/sports.js';

/** Lundis des `n` dernières semaines, celle de `jour` comprise. */
export const semaines = (jour, n) => Array.from({ length: n }, (_, i) => ajouterJours(lundi(jour), (i - n + 1) * 7));

/** Volume de chaque semaine : [{ lundi, minutes, sports: { velo: { minutes, metres, seances } } }]. */
export function volumes(activites, lundis) {
  const parLundi = new Map(lundis.map((l) => [l, { lundi: l, minutes: 0, sports: {} }]));
  for (const a of activites) {
    const semaine = parLundi.get(lundi(a.jour));
    if (!semaine || !ENTRAINEMENT.includes(a.sport)) continue;
    const s = semaine.sports[a.sport] ??= { minutes: 0, metres: 0, seances: 0 };
    const minutes = Math.round(a.duree / 60); // arrondi par activité, comme dans le calendrier
    s.minutes += minutes;
    s.metres += a.distance ?? 0;
    s.seances++;
    semaine.minutes += minutes;
  }
  return [...parLundi.values()];
}

/** Temps passé dans chaque zone, en secondes. `colonne` : `zones_fc` ou `zones_puissance`. Renvoie null sans aucune mesure. */
export function tempsParZone(activites, colonne) {
  const mesurees = activites.map((a) => a[colonne]).filter(Boolean);
  if (!mesurees.length) return null;
  const temps = mesurees[0].map((_, i) => somme(mesurees.map((z) => z[i] ?? 0)));
  return { temps, total: somme(temps), seances: mesurees.length };
}

const DUREE_MIN = 1800; // s : le cœur met du temps à se stabiliser
const PART_REGULIERE = 0.7; // part du temps en zones 1 à 3 : au-delà, la séance est assez régulière pour être comparée

const reguliere = ({ zones_fc: z }) => !z || !somme(z) || somme(z.slice(0, 3)) / somme(z) >= PART_REGULIERE;
const RENDEMENTS = {
  /** Mètres parcourus par battement. Un trail n'est pas comparable : le dénivelé le ralentit. */
  course: (a) => (a.distance && !/trail/.test(a.type ?? '') ? a.distance / (a.duree / 60) / a.fc_moyenne : null),
  /** Watts par battement par minute. */
  velo: (a) => ((a.puissance_normalisee ?? a.puissance_moyenne) ? (a.puissance_normalisee ?? a.puissance_moyenne) / a.fc_moyenne : null),
};

/** Efficacité aérobie des sorties régulières d'un sport : [{ jour, nom, valeur, tendance }], `tendance` étant la moyenne sur 28 jours. */
export function efficacites(activites, sport) {
  const points = activites
    .filter((a) => a.sport === sport && a.duree >= DUREE_MIN && a.fc_moyenne && reguliere(a))
    .map((a) => ({ jour: a.jour, debut: a.debut, nom: a.nom, valeur: RENDEMENTS[sport](a) }))
    .filter((p) => p.valeur)
    .sort((a, b) => a.debut - b.debut);
  return points.map((p) => ({
    ...p, tendance: moyenne(points.filter((q) => q.debut <= p.debut && ecart(q.jour, p.jour) < CHRONIQUE).map((q) => q.valeur)),
  }));
}

/** Évolution entre les 28 premiers et les 28 derniers jours d'une période, en part ; null si l'un des deux a moins de 3 sorties. */
export function evolution(points, debut, fin) {
  const premieres = points.filter((p) => p.jour >= debut && ecart(debut, p.jour) < CHRONIQUE).map((p) => p.valeur);
  const dernieres = points.filter((p) => p.jour <= fin && ecart(p.jour, fin) < CHRONIQUE).map((p) => p.valeur);
  if (ecart(debut, fin) < 2 * CHRONIQUE - 1 || premieres.length < 3 || dernieres.length < 3) return null;
  return moyenne(dernieres) / moyenne(premieres) - 1;
}

/** Allure critique (s/100 m) d'après un 400 m et un 200 m nagés à fond, en secondes. */
export const cssDepuis = (t400, t200) => (t400 > t200 && t200 > 0 ? (t400 - t200) / 2 : null);
/** FTP d'après la puissance moyenne tenue 20 minutes. */
export const ftpDepuis = (watts) => (watts > 0 ? Math.round(watts * 0.95) : null);

/** Résultats d'un type de test, du plus ancien au plus récent. Un 10 km couru en course officielle compte aussi. */
export function resultats(type, tests, courses) {
  const officiels = type === '10km' ? courses.filter((c) => c.resultat && /^10\s?km$/i.test(c.format?.trim() ?? '')) : [];
  return [
    ...tests.filter((t) => t.type === type).map((t) => ({ id: t.id, jour: t.jour, valeur: Number(t.valeur), note: t.note })),
    ...officiels.map((c) => ({ jour: c.jour, valeur: c.resultat, note: c.nom })),
  ].sort((a, b) => a.jour.localeCompare(b.jour));
}
