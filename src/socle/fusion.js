// Règles de fusion entre l'appareil et la base : la modification la plus récente l'emporte.
// Un réglage vaut { valeur, date, attente } : `date` en millisecondes, `attente` tant que la base ne l'a pas reçu.

/** Réglages d'avant la base (valeurs seules). Sans date connue, ils cèdent devant ceux de la base. */
export const reprendreAnciens = (anciens) =>
  Object.fromEntries(Object.entries(anciens).map(([cle, valeur]) => [cle, { valeur, date: 0, attente: true }]));

/** Change un réglage. Sa date avance toujours, même si l'horloge de l'appareil recule. */
export function modifier(reglages, cle, valeur, maintenant = Date.now()) {
  const date = Math.max(maintenant, (reglages[cle]?.date ?? -1) + 1);
  return { ...reglages, [cle]: { valeur: valeur ?? null, date, attente: true } };
}

/** Lignes à envoyer à la base. */
export const lignesEnAttente = (reglages) => Object.entries(reglages)
  .filter(([, r]) => r.attente)
  .map(([cle, { valeur, date }]) => ({ cle, valeur, modifie_le: new Date(date).toISOString() }));

/** Après l'envoi, seuls les réglages inchangés depuis quittent l'attente. */
export function confirmer(reglages, lignes) {
  const suivants = { ...reglages };
  for (const { cle, modifie_le } of lignes) {
    const r = suivants[cle];
    if (r?.date === Date.parse(modifie_le)) suivants[cle] = { valeur: r.valeur, date: r.date };
  }
  return suivants;
}

/** Intègre les lignes de la base. */
export function recevoir(reglages, lignes) {
  const suivants = { ...reglages };
  for (const { cle, valeur, modifie_le } of lignes) {
    const date = Date.parse(modifie_le);
    const local = suivants[cle];
    if (!local || date > local.date || (date === 0 && local.date === 0)) suivants[cle] = { valeur, date };
  }
  return suivants;
}

/** Programmes tels que l'app les utilise, à partir des lignes de la base. */
export const lireProgrammes = (lignes) => [...lignes].sort((a, b) => a.ordre - b.ordre).map((p) => sansVide({
  id: p.id,
  vignette: p.vignette,
  nom: p.nom,
  effort: p.effort,
  repos: p.repos,
  exercices: [...p.prescriptions].sort((a, b) => a.position - b.position).map((e) => sansVide({
    exercice: e.exercice,
    series: e.series,
    repetitions: e.repetitions,
    duree: e.duree,
    distance: e.distance,
    relache: e.relache,
    parCote: e.par_cote || null,
    alterne: e.alterne || null,
    pointCle: e.point_cle,
  })),
}));

const sansVide = (objet) => Object.fromEntries(Object.entries(objet).filter(([, v]) => v != null));

// Collections : des lignes repérées par certaines colonnes (`cles`), avec des heures en millisecondes sur l'appareil (`instants`).

export const cleLigne = (ligne, cles) => cles.map((c) => ligne[c]).join('/');

const convertir = (ligne, instants, conversion) => Object.fromEntries(instants.map((c) => [c, conversion(ligne[c])]));

export const versBase = ({ date, attente, ...ligne }, instants) => ({
  ...ligne, ...convertir(ligne, instants, (t) => new Date(t).toISOString()), modifie_le: new Date(date).toISOString(),
});

export const depuisBase = ({ user_id, recu_le, modifie_le, ...ligne }, instants) =>
  ({ ...ligne, ...convertir(ligne, instants, Date.parse), date: Date.parse(modifie_le) });

/** Lignes reçues plus récentes que celles de l'appareil (`locales` : Map par clé). */
export const lignesNouvelles = (locales, recues, cles) => recues.filter((l) => {
  const locale = locales.get(cleLigne(l, cles));
  return !locale || l.date > locale.date;
});
