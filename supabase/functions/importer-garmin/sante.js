// Passage des données de santé de Garmin aux colonnes de la table `mesures`. Fonctions sans effet.

/** Entier entre deux bornes, sinon null : la montre écrit parfois 0 quand elle n'a rien mesuré. */
const entier = (n, min, max) => (Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : null);

function versKilos(poids) {
  const kilos = poids > 1000 ? poids / 1000 : poids; // selon les comptes, Garmin répond en grammes
  return kilos >= 20 && kilos <= 300 ? Math.round(kilos * 10) / 10 : null;
}

/**
 * Ce qu'on demande à Garmin pour une période. `vide` : colonnes remplies par la source ;
 * `lire(reponse)` : [[jour, colonnes]…].
 */
export const SOURCES = {
  sommeil: {
    chemin: (debut, fin) => `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${debut}&endDate=${fin}`,
    vide: { sommeil: null, score_sommeil: null },
    lire: (nuits) => nuits.map((n) => [n.calendarDate, {
      sommeil: entier(n.sleepTimeSeconds / 60, 1, 1440),
      score_sommeil: entier(n.sleepScores?.overall?.value, 1, 100),
    }]),
  },
  vfc: {
    chemin: (debut, fin) => `/hrv-service/hrv/daily/${debut}/${fin}`,
    vide: { vfc: null, vfc_semaine: null, vfc_basse: null, vfc_haute: null },
    lire: ({ hrvSummaries }) => (hrvSummaries ?? []).map((v) => [v.calendarDate, {
      vfc: entier(v.lastNightAvg, 1, 400),
      vfc_semaine: entier(v.weeklyAvg, 1, 400),
      vfc_basse: entier(v.baseline?.balancedLow, 1, 400),
      vfc_haute: entier(v.baseline?.balancedUpper, 1, 400),
    }]),
  },
  fc_repos: {
    chemin: (debut, fin) => `/usersummary-service/v2/dailysummaries?startDate=${debut}&endDate=${fin}`,
    vide: { fc_repos: null },
    lire: ({ data }) => (data ?? []).map((j) => [j.calendarDate, { fc_repos: entier(j.heartRate?.restingValue, 20, 150) }]),
  },
  poids: {
    chemin: (debut, fin) => `/weight-service/weight/range/${debut}/${fin}`,
    vide: { poids: null },
    lire: ({ dailyWeightSummaries }) => (dailyWeightSummaries ?? []).map((j) => [j.summaryDate, { poids: versKilos(j.latestWeight?.weight) }]),
  },
};

/**
 * Une ligne par jour. `lues` : { source: [[jour, colonnes]…] }.
 * Une source qui n'a rien pour toute la période ne touche pas à ses colonnes : une réponse vide n'efface rien.
 */
export function versMesures(jours, lues) {
  const lignes = new Map(jours.map((jour) => [jour, { jour }]));
  for (const [nom, { vide }] of Object.entries(SOURCES)) {
    const utiles = (lues[nom] ?? []).filter(([jour, colonnes]) => lignes.has(jour) && Object.values(colonnes).some((v) => v !== null));
    if (!utiles.length) continue;
    for (const ligne of lignes.values()) Object.assign(ligne, vide);
    for (const [jour, colonnes] of utiles) Object.assign(lignes.get(jour), colonnes);
  }
  return [...lignes.values()];
}
