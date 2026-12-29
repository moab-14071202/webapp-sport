import { produits } from '../../../socle/donnees.js';
import { preparer } from './recherche.js';

let table = null; // lue une fois, à la première saisie

/** Lit la table des aliments, gardée hors ligne avec l'app : { source, prets }. */
export function lireTable() {
  table ??= fetch(`${import.meta.env.BASE_URL}aliments.json`).then(async (reponse) => {
    if (!reponse.ok) throw new Error(`aliments.json : ${reponse.status}`);
    const { source, aliments } = await reponse.json();
    return {
      source,
      prets: preparer(aliments.map(([code, nom, kcal, glucides, proteines]) => ({ aliment: `ciqual-${code}`, nom, unite: 'g', kcal, glucides, proteines }))),
    };
  }).catch((erreur) => {
    table = null; // on réessaiera
    throw erreur;
  });
  return table;
}

const nombreOuRien = (valeur) => (valeur === null || valeur === undefined ? null : Number(valeur));

/** Produit au format d'un aliment. */
export const versAliment = (p) => ({
  aliment: p.id, nom: p.nom, unite: p.unite, kcal: nombreOuRien(p.kcal), glucides: Number(p.glucides), proteines: nombreOuRien(p.proteines),
});

export const mesProduits = () => produits.lire().map(versAliment).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
