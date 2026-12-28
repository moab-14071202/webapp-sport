import { LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry, Vector2 } from 'three';
import { DIMENSIONS as D } from './squelette.js';

const PEAU = new MeshStandardMaterial({ color: 0xd9dcda, roughness: 0.72 });
const ARTICULATION = new MeshStandardMaterial({ color: 0x9aa5a2, roughness: 0.6 });

function ajouter(parent, geometrie, materiau, position = [0, 0, 0]) {
  const maillage = new Mesh(geometrie, materiau);
  maillage.position.fromArray(position);
  maillage.castShadow = true;
  maillage.receiveShadow = true;
  parent.add(maillage);
  return maillage;
}

const ellipsoide = (x, y, z) => new SphereGeometry(1, 36, 24).scale(x, y, z);
const boule = (r) => new SphereGeometry(r, 28, 18);

/** Capsule fuselée, de l'origine vers le bas, avec un rayon en haut, au renflement et en bas. */
function fuseau(longueur, haut, milieu, bas, renflement = 0.35) {
  const points = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    points.push(new Vector2(bas * Math.sin(a), -longueur - bas * Math.cos(a)));
  }
  for (let i = 1; i < 16; i++) {
    const t = 1 - i / 16; // 1 = bas, 0 = haut
    const doux = (u) => u * u * (3 - 2 * u);
    const r = t < renflement
      ? haut + (milieu - haut) * doux(t / renflement)
      : milieu + (bas - milieu) * doux((t - renflement) / (1 - renflement));
    points.push(new Vector2(r, -longueur * t));
  }
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    points.push(new Vector2(haut * Math.cos(a), haut * Math.sin(a)));
  }
  points[0].x = 0;
  points[points.length - 1].x = 0;
  return new LatheGeometry(points, 28);
}

/** Pied à semelle plate : ellipsoïde dont le dessous est aplati. */
function pied() {
  const geometrie = new SphereGeometry(1, 36, 24);
  const p = geometrie.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const hauteur = z > 0 ? 0.062 - 0.026 * z : 0.062;
    const y = p.getY(i) * hauteur - 0.045;
    // Bout du pied arrondi plutôt que pointu.
    const largeur = z > 0 ? 0.046 / Math.sqrt(Math.max(0.1, 1 - 0.88 * z * z)) : 0.038 - 0.008 * z * z + 0.008 * (1 + z);
    p.setXYZ(i, p.getX(i) * largeur, Math.max(y, -D.hauteurCheville), z * 0.125 + 0.06);
  }
  geometrie.computeVertexNormals();
  return geometrie;
}

/** Habille le squelette avec des volumes simples, sans texture. */
export function habiller(os) {
  ajouter(os.bassin, ellipsoide(0.155, 0.115, 0.108), PEAU);
  ajouter(os.lombaire, ellipsoide(0.136, 0.15, 0.101), ARTICULATION, [0, 0.07, 0]);
  ajouter(os.thorax, ellipsoide(0.165, 0.185, 0.108), PEAU, [0, 0.1, 0]);
  ajouter(os.tete, fuseau(0.1, 0.045, 0.045, 0.052), ARTICULATION, [0, 0.08, 0]);
  ajouter(os.tete, ellipsoide(0.077, 0.115, 0.094), PEAU, [0, 0.19, 0.015]);

  for (const c of ['G', 'D']) {
    ajouter(os[`epaule${c}`], boule(0.057), ARTICULATION);
    ajouter(os[`epaule${c}`], fuseau(D.bras, 0.043, 0.047, 0.035), PEAU);
    ajouter(os[`coude${c}`], boule(0.039), ARTICULATION);
    ajouter(os[`coude${c}`], fuseau(D.avantBras, 0.034, 0.04, 0.025, 0.25), PEAU);
    ajouter(os[`poignet${c}`], boule(0.028), ARTICULATION);
    ajouter(os[`poignet${c}`], ellipsoide(0.017, 0.088, 0.041), PEAU, [0, -0.09, 0]);
    const pouce = ajouter(os[`poignet${c}`], fuseau(0.05, 0.013, 0.013, 0.01), PEAU, [0, -0.045, 0.026]);
    pouce.rotation.x = -0.55;

    ajouter(os[`hanche${c}`], boule(0.082), ARTICULATION);
    ajouter(os[`hanche${c}`], fuseau(D.cuisse, 0.074, 0.08, 0.051, 0.25), PEAU);
    ajouter(os[`genou${c}`], boule(0.055), ARTICULATION);
    ajouter(os[`genou${c}`], fuseau(D.jambe, 0.047, 0.057, 0.034, 0.3), PEAU);
    ajouter(os[`cheville${c}`], boule(0.039), ARTICULATION);
    ajouter(os[`cheville${c}`], pied(), PEAU);
  }
  return os;
}
