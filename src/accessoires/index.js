import { MACHINES } from './machines.js';
import { Montage } from './montage.js';

const FABRIQUES = {
  tapis(m, { taille: [largeur, epaisseur, longueur] }) {
    m.boite([largeur, epaisseur, longueur], [0, epaisseur / 2, 0], 'tapis', { rayon: epaisseur / 2.1 });
  },
  ...MACHINES,
};
// Pièces décrites par une position qui n'est pas celle de l'ensemble.
const PLACEES = new Set(['tapis', 'banc', 'box']);

/** Construit les accessoires d'une animation. */
export function creerAccessoires(liste = []) {
  const montage = new Montage();
  for (const description of liste) {
    const piece = new Montage(undefined, montage.suiveurs);
    FABRIQUES[description.type](piece, description);
    if (PLACEES.has(description.type)) piece.objet.position.fromArray(description.position ?? [0, 0, 0]);
    montage.objet.add(piece.objet);
  }
  montage.objet.userData.suiveurs = montage.suiveurs;
  return montage.objet;
}

/** Place les pièces mobiles d'après la position du corps. */
export function ajusterAccessoires(objet, personnage, pose) {
  for (const suivre of objet.userData.suiveurs) suivre(personnage, pose);
}
