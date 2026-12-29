// Lecture du journal : fonctions sans effet, à partir des séries triées de la plus ancienne à la plus récente.

/** Regroupe des séries par séance, dans l'ordre reçu : [{ debut, programme, series }]. */
export function parSeance(series) {
  const seances = new Map();
  for (const s of series) {
    if (!seances.has(s.debut)) seances.set(s.debut, { debut: s.debut, programme: s.programme, series: [] });
    seances.get(s.debut).series.push(s);
  }
  return [...seances.values()];
}

/** Dernière séance où l'exercice a été fait avant `debut` ; de préférence dans le même programme, où les répétitions sont comparables. */
export function derniereFois(journal, { exercice, programme, debut }) {
  const avant = parSeance(journal.filter((s) => s.exercice === exercice && s.debut < debut));
  return avant.findLast((s) => s.programme === programme) ?? avant.at(-1) ?? null;
}

/**
 * Charge proposée pour une série : celle de la dernière fois, tant que la séance du jour la suit.
 * Dès qu'une charge change, la série suivante reprend celle qui vient d'être faite.
 */
export function chargeProposee(serie, duJour, derniere) {
  const alors = (n) => (derniere?.series.find((s) => s.serie === n) ?? derniere?.series.at(-1))?.charge ?? null;
  const precedente = duJour.findLast((s) => s.serie < serie);
  if (!precedente) return alors(serie);
  return precedente.charge === alors(precedente.serie) ? alors(serie) : precedente.charge;
}

const somme = (series, champ) => series.reduce((total, s) => total + (s[champ] ?? 0), 0);

/** Ce que l'on suit pour un exercice : la charge s'il y en a une, sinon le total de la séance. */
const MESURES = {
  charge: { nom: 'Charge la plus lourde', unite: 'kg', de: (series) => Math.max(...series.map((s) => s.charge ?? 0)) },
  duree: { nom: 'Temps tenu par séance', unite: 's', de: (series) => somme(series, 'duree') },
  distance: { nom: 'Distance par séance', unite: 'm', de: (series) => somme(series, 'distance') },
  repetitions: { nom: 'Répétitions par séance', unite: 'rép.', de: (series) => somme(series, 'repetitions') },
};

/** Progression d'un exercice : { nom, unite, points: [{ debut, valeur }], meilleur }. `null` s'il n'a jamais été fait. */
export function progression(journal, exercice) {
  const seances = parSeance(journal.filter((s) => s.exercice === exercice));
  const cle = Object.keys(MESURES).find((c) => seances.some(({ series }) => series.some((s) => s[c] > 0)));
  if (!cle) return null;
  const { nom, unite, de } = MESURES[cle];
  const points = seances.map(({ debut, series }) => ({ debut, valeur: de(series) })).filter(({ valeur }) => valeur > 0);
  const meilleur = points.reduce((m, p) => (p.valeur > m.valeur ? p : m)); // la première fois qu'il a été atteint
  return { nom, unite, points, meilleur };
}

const nombre = (n) => String(n).replace('.', ',');

/** Résumé d'un exercice : « 40 kg × 12, 12 · 42,5 kg × 10 », « 3 × 10 s », « 12, 10 rép. ». */
export function resumer(series) {
  const groupes = [];
  for (const { charge, repetitions, duree, distance } of series) {
    const quantite = duree ? `${duree} s` : distance ? `${distance} m` : repetitions === null ? '?' : `${repetitions}`;
    const dernier = groupes.at(-1);
    if (dernier?.charge === charge) dernier.quantites.push(quantite);
    else groupes.push({ charge, quantites: [quantite] });
  }
  return groupes.map(({ charge, quantites }) => {
    const pareilles = quantites.every((q) => q === quantites[0]);
    const texte = pareilles && quantites.length > 1 && /[sm]$/.test(quantites[0]) ? `${quantites.length} × ${quantites[0]}` : quantites.join(', ');
    if (charge !== null) return `${nombre(charge)} kg${/[sm]$/.test(texte) ? ',' : ' ×'} ${texte}`;
    return /\d$|\?$/.test(texte) ? `${texte} rép.` : texte;
  }).join(' · ').replaceAll(' ', '\u00a0').replace(/([,·])\u00a0/g, '$1 ');
}

/** Efforts ressentis d'un exercice : « effort 6 », « effort 6 à 8 », ou rien. */
export function resumerEffort(series) {
  const efforts = series.map((s) => s.effort).filter(Boolean);
  if (!efforts.length) return '';
  const [min, max] = [Math.min(...efforts), Math.max(...efforts)];
  return min === max ? `effort ${min}` : `effort ${min} à ${max}`;
}
