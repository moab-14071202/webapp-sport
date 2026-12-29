// Passage des données de Garmin aux colonnes de la table `activites`. Fonctions sans effet.

/** Sport de l'app d'après le type Garmin (« trail_running », « lap_swimming »…). */
export function sportDe(type = '') {
  if (/swimrun|motor|driving/.test(type)) return 'autre';
  if (/(^|_)e_?(bik|enduro)/.test(type)) return 'autre'; // vélo électrique : le moteur fausse volume et efficacité
  if (/swim/.test(type)) return 'natation';
  if (/cycl|bik|bmx|virtual_ride/.test(type)) return 'velo';
  if (/run/.test(type)) return 'course';
  if (/strength/.test(type)) return 'muscu';
  return 'autre';
}

const arrondi = (n) => (Number.isFinite(n) ? Math.round(n) : null);
const zones = (a, prefixe, nombre) => {
  const temps = Array.from({ length: nombre }, (_, i) => arrondi(a[`${prefixe}_${i + 1}`]) ?? 0);
  return temps.some(Boolean) ? temps : null;
};

const TRAJET = 10000; // m

/** Déplacement plutôt qu'entraînement : court, dehors, sans mesure du pédalage. Le vélo électrique n'est pas toujours déclaré comme tel. */
const estTrajet = (a, type) => a.distance > 0 && a.distance < TRAJET && !a.parentId && !/indoor|virtual/.test(type)
  && !a.averageBikingCadenceInRevPerMinute && !a.avgPower;

/**
 * Durée retenue. À vélo, le temps roulé, comme Strava : une montre oubliée à l'arrêt continue de compter.
 * Exceptions : une partie de triathlon garde son chrono, et le vélo d'intérieur n'a pas de vitesse fiable.
 */
function dureeDe(a, sport, type) {
  const roule = sport === 'velo' && !a.parentId && !/indoor|virtual/.test(type);
  return (roule && arrondi(a.movingDuration)) || arrondi(a.duration) || 0;
}

/** Ligne de la table, sans l'effort ni les tours, lus à part. */
export function versLigne(a) {
  const type = a.activityType?.typeKey ?? null;
  let sport = sportDe(type ?? '');
  if (sport === 'velo' && estTrajet(a, type)) sport = 'autre';
  return {
    id: String(a.activityId),
    source: 'garmin',
    parent: a.parentId ? String(a.parentId) : null,
    jour: a.startTimeLocal.slice(0, 10),
    debut: new Date(`${a.startTimeGMT.replace(' ', 'T')}Z`).toISOString(),
    sport,
    type,
    nom: a.activityName || null,
    duree: dureeDe(a, sport, type),
    temps_total: arrondi(a.elapsedDuration) ?? arrondi(a.duration) ?? 0,
    distance: arrondi(a.distance) || null,
    vitesse: Number.isFinite(a.averageSpeed) && a.averageSpeed > 0 ? Math.round(a.averageSpeed * 1000) / 1000 : null,
    denivele: arrondi(a.elevationGain),
    fc_moyenne: arrondi(a.averageHR) || null,
    fc_max: arrondi(a.maxHR) || null,
    puissance_moyenne: arrondi(a.avgPower) || null,
    puissance_normalisee: arrondi(a.normPower) || null,
    calories: arrondi(a.calories) || null,
    charge: arrondi(a.activityTrainingLoad), // 0 est une vraie valeur : une sortie très facile
    zones_fc: zones(a, 'hrTimeInZone', 5),
    zones_puissance: zones(a, 'powerTimeInZone', 7),
  };
}

/** Activités à garder : les parties d'un triathlon plutôt que son total, et sans les transitions. */
export function trierActivites(liste) {
  const parents = new Set(liste.map((a) => a.parentId).filter(Boolean));
  return liste.filter((a) => a.activityId && a.startTimeLocal && a.startTimeGMT
    && !parents.has(a.activityId) && !/transition/.test(a.activityType?.typeKey ?? ''));
}

/** Vrai si la base n'a pas encore ces valeurs. */
export const differe = (ligne, connue) => !connue || connue.supprime || Object.entries(ligne).some(([colonne, valeur]) => (
  colonne === 'debut' ? Date.parse(valeur) !== Date.parse(connue.debut) : JSON.stringify(valeur) !== JSON.stringify(connue[colonne] ?? null)));

/** Effort de 1 à 10 ; Garmin le note de 10 à 100. */
export const effortDe = (note) => (note > 0 ? Math.min(10, Math.max(1, Math.round(note / 10))) : null);

/** Tours d'une activité. Le fichier d'un triathlon contient ceux de toutes ses parties : on garde les siens. */
export function toursDe(tours, { debut, temps_total: total, parent }) {
  const depart = Date.parse(debut) / 1000;
  const siens = parent ? tours.filter((t) => t.debut != null && t.debut >= depart - 2 && t.debut < depart + total - 2) : tours;
  return siens.filter((t) => t.duree > 0).map(({ debut: _, ...tour }) => tour);
}
