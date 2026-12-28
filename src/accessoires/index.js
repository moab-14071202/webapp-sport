import { Group, Mesh, MeshStandardMaterial } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TAPIS = new MeshStandardMaterial({ color: 0x2f7d6d, roughness: 0.95 });

const FABRIQUES = {
  tapis({ taille: [largeur, epaisseur, longueur] }) {
    const tapis = new Mesh(new RoundedBoxGeometry(largeur, epaisseur, longueur, 3, epaisseur / 2.1), TAPIS);
    tapis.position.y = epaisseur / 2;
    tapis.receiveShadow = true;
    const groupe = new Group();
    groupe.add(tapis);
    return groupe;
  },
};

export function creerAccessoires(liste = []) {
  const ensemble = new Group();
  for (const description of liste) {
    const objet = FABRIQUES[description.type](description);
    objet.position.fromArray(description.position ?? [0, 0, 0]);
    ensemble.add(objet);
  }
  return ensemble;
}
