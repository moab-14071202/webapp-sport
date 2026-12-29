// Recherche dans les noms d'aliments : sans accent ni majuscule, dans n'importe quel ordre, dès les premières lettres.

const MOYEN = /\(aliment moyen\)/; // moyenne de plusieurs variétés : le bon choix quand on ne sait pas laquelle

/** « Pâtes à l'œuf » → ['pates', 'a', 'l', 'oeuf']. */
export const mots = (texte) => texte.toLowerCase().replaceAll('œ', 'oe').replaceAll('æ', 'ae')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);

const VIDES = new Set(['a', 'au', 'aux', 'd', 'de', 'des', 'du', 'en', 'et', 'l', 'la', 'le', 'les', 'un', 'une']);
const BRUTS = new Set(['cru', 'crue', 'crus', 'crues', 'seche', 'sec', 'poudre', 'moulu', 'surgele', 'surgelee', 'plantain', 'preemballe', 'preemballee', 'preemballes', 'preemballees']); // rarement mangé tel quel, ou moins courant
const singulier = (mot) => (mot.length > 3 ? mot.replace(/[sx]$/, '') : mot);

/** Prépare une liste d'aliments { nom, … } pour la recherche. `tete` : nombre de mots avant la première précision. */
export const preparer = (aliments) => aliments.map((aliment) => ({
  aliment, mots: mots(aliment.nom), tete: mots(aliment.nom.split(/[,(]/)[0]).filter((m) => !VIDES.has(m)).length,
}));

/**
 * Aliments dont le nom contient tous les mots cherchés, les plus utiles d'abord : les déjà notés,
 * les noms qui commencent par ces mots, le cuit avant le cru, les noms courts.
 * `connus` : identifiants déjà notés.
 */
export function chercher(prets, texte, { connus = new Set(), limite = 12 } = {}) {
  const saisis = mots(texte).filter((m) => !VIDES.has(m));
  const cherches = saisis.map(singulier);
  if (!cherches.length) return [];
  const notes = [];
  for (const { aliment, mots: noms, tete } of prets) {
    const places = cherches.map((c) => noms.findIndex((n) => n.startsWith(c)));
    if (places.includes(-1)) continue;
    const entiers = cherches.filter((c, i) => singulier(noms[places[i]]) === c).length;
    const exacts = saisis.filter((m) => noms.includes(m)).length; // « pâtes » n'est pas « pâté »
    const bruts = noms.filter((n) => BRUTS.has(n) && !saisis.includes(n)).length;
    notes.push({
      aliment,
      note: (connus.has(aliment.aliment) ? -100 : 0) + (MOYEN.test(aliment.nom) ? -6 : 0)
        + places[0] * 4 - entiers * 8 - exacts * 6 + bruts * 5 + (tete === cherches.length ? -4 : 0) + noms.length,
    });
  }
  return notes.sort((a, b) => a.note - b.note || a.aliment.nom.localeCompare(b.aliment.nom, 'fr')).slice(0, limite).map((n) => n.aliment);
}
