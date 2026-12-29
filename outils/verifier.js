// Contrôle des programmes de départ, de exercises.json et des postures : npm run verifier
import { readFileSync } from 'node:fs';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { monterPersonnage, PERSONNAGES } from '../src/modules/musculation/mannequin/personnage.js';
import { ajusterAccessoires, creerAccessoires } from '../src/modules/musculation/accessoires/index.js';
import { miroir } from '../src/modules/musculation/mannequin/miroir.js';
import { centrePrise, dessousPied, placerAppui } from '../src/modules/musculation/mannequin/pose.js';
import { Lecteur } from '../src/modules/musculation/mannequin/lecteur.js';

globalThis.ProgressEvent ??= class extends Event {}; // attendu par le chargeur, absent de Node

const donnees = JSON.parse(readFileSync(new URL('../public/exercises.json', import.meta.url)));
const depart = JSON.parse(readFileSync(new URL('../src/socle/programmes-depart.json', import.meta.url)));
const DEG = 180 / Math.PI;
const LIMITES = {
  dos: 10, // flexion, inclinaison ou rotation cumulée de la colonne
  genou: [0, 140],
  coude: [0, 150],
  cheville: [-50, 35],
  hanche: [-20, 125],
  ecartGenou: 0.03, // m, genou hors du plan du pied
  sol: -0.004, // m
  appui: 0.002, // m
  mousse: 0.035, // m, enfoncement dans un coussin
  dur: 0.012, // m, enfoncement dans une pièce rigide
  glissement: 0.02, // m, genou qui glisse au sol
};
const filtre = process.argv.slice(2).find((a) => !a.startsWith('--')); // une seule animation, au besoin
const erreurs = [];
const refuser = (ou, message) => erreurs.push(`${ou} : ${message}`);

for (const p of depart) {
  for (const e of p.exercices) {
    const ou = `${p.id} / ${e.exercice}`;
    if (!donnees.exercices[e.exercice]) refuser(ou, 'exercice inconnu');
    if (!(e.series > 0)) refuser(ou, 'séries manquantes');
    if (![e.repetitions, e.duree, e.distance].some((n) => n > 0)) refuser(ou, 'répétitions, durée ou distance manquante');
    if (!e.pointCle) refuser(ou, 'point clé manquant');
  }
}
for (const [id, e] of Object.entries(donnees.exercices)) {
  if (!donnees.animations[e.animation]) refuser(id, 'animation inconnue');
  if (e.erreurs?.length !== 2) refuser(id, 'il faut 2 erreurs fréquentes');
}

// Animations montrées des deux côtés : le miroir est contrôlé aussi.
const deuxCotes = new Set(depart.flatMap((p) => p.exercices).filter((e) => e.parCote).map((e) => donnees.exercices[e.exercice]?.animation));

/** Lit un personnage sans ses textures, inutiles pour mesurer. */
async function lirePersonnage(id) {
  const fichier = readFileSync(new URL(`../public/personnages/${id}.glb`, import.meta.url));
  const fin = 20 + fichier.readUInt32LE(12);
  const gltf = JSON.parse(fichier.subarray(20, fin));
  for (const cle of ['materials', 'textures', 'images', 'samplers']) delete gltf[cle];
  for (const m of gltf.meshes) for (const p of m.primitives) delete p.material;
  gltf.buffers[0].uri = `data:application/octet-stream;base64,${fichier.subarray(fin + 8).toString('base64')}`;
  return monterPersonnage(id, (await new GLTFLoader().parseAsync(JSON.stringify(gltf), '')).scene);
}

const point = new Vector3();
const local = new Vector3();
const MAINS = /^(doigt|poignet|torsion)/;

/** Enfoncement d'un point (repère de la pièce) dans un bloc ou un cylindre ; négatif dehors. */
function enfoncement({ demi, rayon, longueur }, p) {
  if (!demi) return Math.min(rayon - Math.hypot(p.x, p.z), longueur / 2 - Math.abs(p.y));
  return Math.min(demi[0] - Math.abs(p.x), demi[1] - Math.abs(p.y), demi[2] - Math.abs(p.z));
}

const pos = (o) => o.getWorldPosition(new Vector3());

for (const p of Object.keys(PERSONNAGES)) {
  const personnage = await lirePersonnage(p);
  const arrondir = Object.entries(personnage.mesures).map(([k, n]) => `${k} ${n.toFixed(3)}`).join(', ');
  console.log(`\n${p} : ${arrondir}`);
  for (const [id, animation] of Object.entries(donnees.animations)) {
    if (filtre && !id.includes(filtre)) continue;
    controler(`${id} / ${p}`, animation, personnage);
    if (deuxCotes.has(id)) controler(`${id} (côté droit) / ${p}`, miroir(animation), personnage);
  }
}

function controler(id, animation, personnage) {
  const { os, mesures: tailles } = personnage;
  const accessoires = creerAccessoires(animation.accessoires);
  const lecteur = new Lecteur(personnage, animation, (p, pose) => ajusterAccessoires(accessoires, p, pose));
  const pieces = [];
  accessoires.traverse((o) => { if (o.userData.nom) pieces.push(o); });
  const mesures = {};
  const noter = (nom, valeur) => {
    const m = (mesures[nom] ??= [Infinity, -Infinity]);
    m[0] = Math.min(m[0], valeur);
    m[1] = Math.max(m[1], valeur);
  };
  const departs = {};
  const N = 80;
  for (let i = 0; i < N; i++) {
    lecteur.placer((i / N) * lecteur.duree);
    const tenue = lecteur.phases[lecteur.indexPhase].maintien;
    for (const axe of ['x', 'y', 'z']) noter(tenue || !animation.dosMax ? 'dos' : 'dosRelache', (os.lombaire.rotation[axe] + os.thorax.rotation[axe]) * DEG);
    for (const c of ['G', 'D']) {
      noter('genou', os[`genou${c}`].rotation.x * DEG);
      noter('coude', -os[`coude${c}`].rotation.x * DEG);
      noter('cheville', -os[`cheville${c}`].rotation.x * DEG);
      noter('hanche', -os[`hanche${c}`].rotation.x * DEG);
      const cheville = os[`cheville${c}`];
      const lateral = new Vector3(1, 0, 0).applyQuaternion(cheville.getWorldQuaternion(new Quaternion()));
      noter('ecartGenou', pos(os[`genou${c}`]).sub(pos(cheville)).dot(lateral));
    }
    for (const a of lecteur.animation.appuis ?? []) {
      if (lecteur.pose.leve?.[a.membre] > 0) continue;
      const pied = a.membre.startsWith('pied');
      const c = a.membre.slice(-1);
      if (a.membre.startsWith('genou')) {
        noter('appui', Math.abs(pos(os[a.membre]).y - a.hauteur));
        if (a.hauteur > 0.1) continue; // posé sur l'autre genou, pas au sol
        const depart = (departs[a.membre] ??= pos(os[a.membre]));
        noter('glissement', depart.distanceTo(pos(os[a.membre])));
        continue;
      }
      if (a.membre.startsWith('avantBras')) {
        noter('appui', pos(os[`coude${c}`]).distanceTo(new Vector3().fromArray(a.position)));
        continue;
      }
      const atteint = a.libre ? pos(os[`cheville${c}`]) : pied ? dessousPied(personnage, c) : a.pouce ? centrePrise(os, c) : pos(os[`poignet${c}`]);
      noter('appui', atteint.distanceTo(new Vector3().fromArray(placerAppui(personnage, lecteur.pose, a).position)));
    }
    // Alignement épaules, hanches, genoux : 0° quand le corps est droit.
    const [e, h, g] = ['epaule', 'hanche', 'genou'].map((n) => pos(os[`${n}G`]).add(pos(os[`${n}D`])));
    const { alignement } = animation;
    if (!alignement || lecteur.phases[lecteur.indexPhase].nom === alignement.phase) noter('alignement', h.clone().sub(e).angleTo(g.sub(h)) * DEG);
    if (i % 4 === 0) {
      accessoires.updateMatrixWorld(true);
      const inverses = pieces.map((o) => new Matrix4().copy(o.matrixWorld).invert());
      for (const m of personnage.maillages) {
        const { skinIndex, position } = m.geometry.attributes;
        for (let k = 0; k < position.count; k += 3) {
          const { y } = m.getVertexPosition(k, point);
          const osProche = m.skeleton.bones[skinIndex.getX(k)].name;
          if (m.name !== 'cheveux' && !MAINS.test(osProche)) {
            pieces.forEach((o, n) => noter(`${o.userData.souple ? 'mousse' : 'dur'} ${o.userData.nom}`, enfoncement(o.userData, local.copy(point).applyMatrix4(inverses[n]))));
          }
          // Les cheveux longs peuvent s'écraser sur le support.
          if (m.name !== 'cheveux') noter('sol', y);
          noter(`bas ${m.name} ${osProche}`, y);
        }
      }
    }
  }
  const lire = (nom) => (/^(mousse|dur) /.test(nom) ? `au plus ${mesures[nom][1].toFixed(3)}` : mesures[nom].map((n) => n.toFixed(3)).join(' à '));
  console.log(`\n${id} (${lecteur.duree} s)`);
  for (const nom of Object.keys(mesures)) if (!nom.startsWith('bas ') || process.argv.includes('--detail')) console.log(`  ${nom.padEnd(26)} ${lire(nom)}`);
  const entre = (nom, min, max) => {
    if (mesures[nom] && (mesures[nom][0] < min || mesures[nom][1] > max)) refuser(id, `${nom} hors limites (${lire(nom)})`);
  };
  entre('dos', -LIMITES.dos, LIMITES.dos);
  entre('dosRelache', -animation.dosMax, animation.dosMax);
  entre('glissement', 0, LIMITES.glissement);
  for (const nom of ['genou', 'coude', 'cheville', 'hanche']) entre(nom, ...(animation.limites?.[nom] ?? LIMITES[nom]));
  for (const nom of Object.keys(mesures)) if (/^(mousse|dur) /.test(nom)) entre(nom, -Infinity, LIMITES[nom.split(' ')[0]]);
  entre('ecartGenou', -LIMITES.ecartGenou, LIMITES.ecartGenou);
  entre('sol', LIMITES.sol, Infinity);
  entre('appui', 0, LIMITES.appui);
  if (animation.alignement) entre('alignement', 0, animation.alignement.max);
}

if (erreurs.length) {
  console.error('\nÀ corriger :\n' + erreurs.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}
console.log('\nTout est conforme.');
