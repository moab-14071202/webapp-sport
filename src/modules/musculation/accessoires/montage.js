import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { situer } from '../mannequin/pose.js';

const RAD = Math.PI / 180;
export const MATIERES = {
  tapis: new MeshStandardMaterial({ color: 0x2f7d6d, roughness: 0.95 }),
  mousse: new MeshStandardMaterial({ color: 0x2f7d6d, roughness: 0.7 }),
  acier: new MeshStandardMaterial({ color: 0xaab5b2, roughness: 0.5, metalness: 0.25 }),
  chrome: new MeshStandardMaterial({ color: 0xd5dcda, roughness: 0.25, metalness: 0.85 }),
  fonte: new MeshStandardMaterial({ color: 0x39423f, roughness: 0.65, metalness: 0.2 }),
  corde: new MeshStandardMaterial({ color: 0xd9c9a3, roughness: 1 }),
  gomme: new MeshStandardMaterial({ color: 0x232a28, roughness: 0.9 }),
};

const HAUT = new Vector3(0, 1, 0);
const vec = (t) => new Vector3().fromArray(t);

/** Étire un cylindre de longueur 1 entre deux points. */
function tendre(objet, a, b) {
  const d = b.clone().sub(a);
  objet.scale.y = d.length();
  objet.position.copy(a).addScaledVector(d, 0.5);
  objet.quaternion.setFromUnitVectors(HAUT, d.normalize());
}

/** Assemble une machine : pièces fixes, pièces qui suivent le corps, câbles. */
export class Montage {
  constructor(objet = new Group(), suiveurs = []) {
    this.objet = objet;
    this.suiveurs = suiveurs; // fonctions (personnage, pose) rejouées à chaque image
  }

  #ajouter(geometrie, matiere, position = [0, 0, 0], tourne = [0, 0, 0]) {
    const piece = new Mesh(geometrie, MATIERES[matiere]);
    piece.position.fromArray(position);
    piece.rotation.set(...tourne.map((a) => a * RAD));
    piece.castShadow = matiere !== 'tapis';
    piece.receiveShadow = true;
    this.objet.add(piece);
    return piece;
  }

  /** Bloc aux arêtes adoucies. `nom` : pièce contrôlée par `npm run verifier`. */
  boite(taille, position, matiere, { tourne, nom, rayon = Math.min(0.02, Math.min(...taille) / 2.1) } = {}) {
    const geometrie = rayon > 0.004 ? new RoundedBoxGeometry(...taille, 3, rayon) : new BoxGeometry(...taille);
    const piece = this.#ajouter(geometrie, matiere, position, tourne);
    piece.userData = { nom, demi: taille.map((t) => t / 2), souple: matiere === 'mousse' };
    return piece;
  }

  /** Cylindre centré, le long de l'axe x, y ou z. */
  cylindre(axe, rayon, longueur, position, matiere, { nom } = {}) {
    const tourne = { x: [0, 0, 90], y: [0, 0, 0], z: [90, 0, 0] }[axe];
    const piece = this.#ajouter(new CylinderGeometry(rayon, rayon, longueur, 28), matiere, position, tourne);
    piece.userData = { nom, rayon, longueur, souple: matiere === 'mousse' };
    return piece;
  }

  /** Tube droit passant par une suite de points. */
  tube(points, matiere = 'acier', rayon = 0.025) {
    for (let i = 1; i < points.length; i++) {
      const piece = this.#ajouter(new CylinderGeometry(rayon, rayon, 1, 16), matiere);
      tendre(piece, vec(points[i - 1]), vec(points[i]));
    }
  }

  /** Même tube à gauche et à droite. */
  tubes(points, matiere, rayon) {
    this.tube(points, matiere, rayon);
    this.tube(points.map(([x, y, z]) => [-x, y, z]), matiere, rayon);
  }

  /** Groupe de pièces accroché au corps (voir `situer`). */
  suivre(repere, composer) {
    const groupe = new Group();
    this.objet.add(groupe);
    composer(new Montage(groupe, this.suiveurs));
    const orientation = new Quaternion();
    this.suiveurs.push((personnage, pose) => {
      groupe.position.copy(situer(personnage, pose, repere, orientation));
      if (repere.oriente) groupe.quaternion.copy(orientation);
    });
  }

  /** Tube ou câble tendu entre deux repères, dont l'un au moins bouge. */
  lien(a, b, matiere = 'gomme', rayon = 0.005) {
    const piece = this.#ajouter(new CylinderGeometry(rayon, rayon, 1, 12), matiere);
    this.suiveurs.push((personnage, pose) => tendre(piece, situer(personnage, pose, a), situer(personnage, pose, b)));
  }

  /** Colonne de poids : `pose.charge.hauteur` soulève les plaques du haut. */
  pile([x, z], { hauteur = 1.5, plaques = 12, levees = 5, tourne = 0 } = {}) {
    const colonne = new Group();
    colonne.position.set(x, 0, z);
    colonne.rotation.y = tourne * RAD;
    this.objet.add(colonne);
    const fixe = new Montage(colonne, this.suiveurs);
    fixe.boite([0.44, 0.06, 0.24], [0, 0.03, 0], 'acier');
    fixe.boite([0.44, 0.05, 0.12], [0, hauteur, 0], 'acier');
    fixe.tubes([[0.2, 0.03, 0], [0.2, hauteur, 0]]);
    fixe.tubes([[0.09, 0.05, 0], [0.09, hauteur, 0]], 'chrome', 0.009);
    const mobile = new Group();
    colonne.add(mobile);
    for (let i = 0; i < plaques; i++) {
      const cible = i >= plaques - levees ? new Montage(mobile, this.suiveurs) : fixe;
      cible.boite([0.3, 0.03, 0.12], [0, 0.085 + i * 0.034, 0], 'fonte', { rayon: 0 });
    }
    this.suiveurs.push((_, pose) => { mobile.position.y = pose.charge?.hauteur ?? 0; });
  }
}
