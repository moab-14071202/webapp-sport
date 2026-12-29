import { Matrix4, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const PERSONNAGES = { nolan: 'Nolan', maya: 'Maya', malo: 'Malo', ines: 'Inés' };

const COTES = ['G', 'D'];
// Articulations calculées, jamais pilotées directement par une pose.
const CALCULEES = /^(epauleAide|hancheAide|torsion|doigt|queue)/;
// Parties du corps utilisées pour poser une surface sur un support.
const PARTIES = {
  thorax: /^(thorax|clavicule)/,
  tete: /^tete$/,
  bassin: /^(bassin|hancheAide)/,
};

const v = new Vector3();
const HAUT = new Vector3(0, 1, 0);

/** Prépare un personnage chargé : articulations, mesures et points de contact. */
export function monterPersonnage(id, objet) {
  objet.userData.personnage = true;
  const maillages = [];
  objet.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    maillages.push(o);
    o.frustumCulled = false;
  });
  const { bones, boneInverses } = maillages[0].skeleton;
  const os = Object.fromEntries(bones.map((b) => [b.name, b]));
  const inverse = Object.fromEntries(bones.map((b, i) => [b.name, boneInverses[i]]));
  for (const b of bones) b.rotation.order = 'XZY';

  // Rotation d'une articulation par rapport à son parent quand la peau est au repos.
  const repos = {};
  for (const b of bones) {
    if (!inverse[b.parent.name]) continue;
    const m = inverse[b.parent.name].clone().multiply(new Matrix4().copy(inverse[b.name]).invert());
    repos[b.name] = new Quaternion().setFromRotationMatrix(m);
  }

  const mesures = {
    cuisse: os.genouG.position.length(),
    jambe: os.chevilleG.position.length(),
    bras: os.coudeG.position.length(),
    avantBras: os.poignetG.position.length(),
    hauteurCheville: new Vector3().setFromMatrixPosition(inverse.chevilleG.clone().invert()).y,
  };

  const contacts = {};
  for (const [partie, motif] of Object.entries(PARTIES)) {
    contacts[partie] = [];
    for (const maillage of maillages) {
      const { skinIndex, skinWeight } = maillage.geometry.attributes;
      const trouves = [];
      for (let i = 0; i < skinIndex.count; i++) {
        let part = 0;
        for (let k = 0; k < 4; k++) {
          if (motif.test(bones[skinIndex.getComponent(i, k)].name)) part += skinWeight.getComponent(i, k);
        }
        if (part > 0.5) trouves.push(i);
      }
      const pas = Math.max(1, Math.floor(trouves.length / 250));
      for (let i = 0; i < trouves.length; i += pas) contacts[partie].push([maillage, trouves[i]]);
    }
  }
  return { id, objet, os, maillages, mesures, contacts, repos, mobiles: bones.map((b) => b.name).filter((n) => !CALCULEES.test(n)) };
}

/** Hauteur du point le plus bas des parties données, peau et vêtements compris. */
export function hauteurMini({ contacts }, parties) {
  let bas = Infinity;
  for (const partie of parties) {
    for (const [maillage, i] of contacts[partie]) bas = Math.min(bas, maillage.getVertexPosition(i, v).y);
  }
  return bas;
}

const q = new Quaternion();
const q2 = new Quaternion();
const d0 = new Vector3();
const d1 = new Vector3();
const Z = new Vector3(0, 0, 1);

const COUCHEE = new Vector3(0.55, 0.83, 0.1).normalize();

/** La queue-de-cheval pend, ou s'étale au-dessus de la tête quand on est sur le dos. */
function coiffer({ queue, tete }) {
  tete.getWorldQuaternion(q).invert();
  d1.set(0, -1, 0).applyQuaternion(q); // pesanteur vue depuis la tête
  const surLeDos = Math.min(1, Math.max(0, (-d1.z - 0.45) / 0.3));
  d1.lerp(COUCHEE, surLeDos).normalize();
  queue.quaternion.setFromUnitVectors(d0.set(0, -1, 0), d1);
}

/** Répartit les torsions dans la peau et ferme les doigts. */
export function ajusterAides({ os, repos }, pose) {
  if (os.queue) coiffer(os);
  for (const c of COTES) {
    // Haut du bras et de la cuisse : suivent la direction, mais peu la torsion.
    for (const [nom, part] of [['epaule', 0.35], ['hanche', 0.4]]) {
      const repli = repos[nom + c];
      d0.set(0, -1, 0).applyQuaternion(repli);
      d1.set(0, -1, 0).applyQuaternion(os[nom + c].quaternion);
      os[`${nom}Aide${c}`].quaternion.setFromUnitVectors(d0, d1).multiply(repli).slerp(os[nom + c].quaternion, part);
    }
    // Avant-bras : la rotation de la main se répartit jusqu'au coude.
    q.copy(os[`poignet${c}`].quaternion).multiply(q2.copy(repos[`poignet${c}`]).invert());
    let torsion = 2 * Math.atan2(q.y, q.w);
    if (torsion > Math.PI) torsion -= 2 * Math.PI;
    if (torsion < -Math.PI) torsion += 2 * Math.PI;
    os[`torsion${c}`].quaternion.setFromAxisAngle(HAUT, torsion * 0.65);

    const fermeture = pose[`main${c}`]?.fermeture ?? 0.12;
    const sens = c === 'G' ? -1 : 1;
    for (let doigt = 2; doigt <= 5; doigt++) {
      for (let p = 1; p <= 3; p++) {
        const nom = `doigt${doigt}${p}${c}`;
        const angle = fermeture * [1.35, 1.7, 1.1][p - 1] * sens;
        os[nom].quaternion.copy(repos[nom]).multiply(q.setFromAxisAngle(Z, angle));
      }
    }
  }
}

const enMemoire = new Map();

/** Charge un personnage ; il n'est lu qu'une fois par visite. */
export function chargerPersonnage(id, racine = import.meta.env.BASE_URL) {
  if (!enMemoire.has(id)) {
    const promesse = new GLTFLoader().loadAsync(`${racine}personnages/${id}.glb`).then((g) => {
      const personnage = monterPersonnage(id, g.scene);
      for (const { material: m } of personnage.maillages) {
        if (m.map) m.map.anisotropy = 4;
        if (m.alphaTest) m.alphaToCoverage = true; // bord des cheveux adouci
      }
      for (const o of personnage.maillages) {
        o.castShadow = !['cils', 'sourcils', 'yeux'].includes(o.name);
        o.receiveShadow = true;
      }
      return personnage;
    });
    promesse.catch(() => enMemoire.delete(id));
    enMemoire.set(id, promesse);
  }
  return enMemoire.get(id);
}
