// Apports d'une liste d'aliments : calculs sans effet, partagés avec la fonction serveur « assistant ».

/** Quantité d'un nutriment dans une ligne { unite, quantite, … } ; null si l'aliment ne le dit pas. */
export function apport(ligne, nutriment) {
  const valeur = ligne[nutriment];
  if (valeur === null || valeur === undefined) return null;
  return Number(valeur) * ligne.quantite / (ligne.unite === 'unite' ? 1 : 100);
}

export const glucidesDe = (lignes) => lignes.reduce((t, l) => t + (apport(l, 'glucides') ?? 0), 0);

/** Glucides par heure d'effort, arrondis ; null si la durée est inconnue. `duree` en secondes. */
export const parHeure = (lignes, duree) => (duree > 0 ? Math.round(glucidesDe(lignes) / duree * 3600) : null);
