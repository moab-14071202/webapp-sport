import { Group } from 'three';

// Longueurs en mètres, mannequin d'environ 1,76 m.
// Repère debout : Y vers le haut, Z vers l'avant, X vers la gauche du mannequin.
export const DIMENSIONS = {
  cuisse: 0.43,
  jambe: 0.41,
  hauteurCheville: 0.075,
  bras: 0.29,
  avantBras: 0.25,
};

const D = DIMENSIONS;

// [nom, parent, position relative au parent]
const OS = [
  ['bassin', null, [0, 0.96, 0]],
  ['lombaire', 'bassin', [0, 0.07, 0]],
  ['thorax', 'lombaire', [0, 0.15, 0]],
  ['tete', 'thorax', [0, 0.27, 0]],
  ...[['G', 1], ['D', -1]].flatMap(([cote, s]) => [
    [`epaule${cote}`, 'thorax', [0.185 * s, 0.2, 0]],
    [`coude${cote}`, `epaule${cote}`, [0, -D.bras, 0]],
    [`poignet${cote}`, `coude${cote}`, [0, -D.avantBras, 0]],
    [`hanche${cote}`, 'bassin', [0.095 * s, -0.045, 0]],
    [`genou${cote}`, `hanche${cote}`, [0, -D.cuisse, 0]],
    [`cheville${cote}`, `genou${cote}`, [0, -D.jambe, 0]],
  ]),
];

export function creerSquelette() {
  const os = {};
  for (const [nom, parent, position] of OS) {
    const articulation = new Group();
    articulation.name = nom;
    articulation.position.fromArray(position);
    // Rotation axiale d'abord, puis latérale, puis flexion.
    articulation.rotation.order = 'XZY';
    if (parent) os[parent].add(articulation);
    os[nom] = articulation;
  }
  return os;
}
