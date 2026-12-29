// Calculs de nutrition, sans écran ni stockage. Une ligne : { aliment, nom, unite, quantite, kcal, glucides, proteines },
// ses valeurs étant pour 100 g, 100 ml ou une unité.

export const NUTRIMENTS = ['glucides', 'proteines', 'kcal'];

/** Quantité d'un nutriment dans une ligne ; null si l'aliment ne le dit pas. */
export function apport(ligne, nutriment) {
  const valeur = ligne[nutriment];
  if (valeur === null || valeur === undefined) return null;
  return Number(valeur) * ligne.quantite / (ligne.unite === 'unite' ? 1 : 100);
}

/** Totaux arrondis, et `inconnus` : nutriments pour lesquels une valeur manque. */
export function totaliser(lignes) {
  const total = { inconnus: [] };
  for (const n of NUTRIMENTS) {
    const apports = lignes.map((l) => apport(l, n));
    total[n] = Math.round(apports.reduce((t, a) => t + (a ?? 0), 0));
    if (apports.includes(null)) total.inconnus.push(n);
  }
  return total;
}

/** Glucides par heure d'effort, arrondis. `duree` en secondes. */
export const parHeure = (lignes, duree) => (duree > 0 ? Math.round(lignes.reduce((t, l) => t + (apport(l, 'glucides') ?? 0), 0) / duree * 3600) : null);

/** Place d'une valeur par rapport à l'objectif : 'sous', 'dans' ou 'dessus'. */
export function situer(valeur, { bas, haut }) {
  if (valeur < bas) return 'sous';
  return valeur > haut ? 'dessus' : 'dans';
}

/** Ajoute des lignes ; un aliment déjà présent voit sa quantité augmenter. */
export function ajouter(lignes, nouvelles) {
  const resultat = [...lignes];
  for (const n of nouvelles) {
    const i = resultat.findIndex((l) => l.aliment === n.aliment && l.unite === n.unite);
    if (i < 0) resultat.push(n);
    else resultat[i] = { ...resultat[i], quantite: resultat[i].quantite + n.quantite };
  }
  return resultat;
}

/**
 * Aliments déjà notés, du plus récent au plus ancien, avec leur dernière quantité.
 * `listes` : listes de lignes, de la plus récente à la plus ancienne.
 */
export function dejaNotes(listes) {
  const vus = new Map();
  for (const l of listes.flat()) if (!vus.has(l.aliment)) vus.set(l.aliment, l);
  return [...vus.values()];
}
