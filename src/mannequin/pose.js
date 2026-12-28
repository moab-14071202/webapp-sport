import { Matrix4, Quaternion, Vector3 } from 'three';
import { DIMENSIONS } from './squelette.js';

const RAD = Math.PI / 180;
const PAIRES = {
  epaules: 'epaule', coudes: 'coude', poignets: 'poignet',
  hanches: 'hanche', genoux: 'genou', chevilles: 'cheville',
};
// Sens de la flexion autour de X : +1 quand le segment part vers l'arrière.
const SENS_FLEXION = {
  lombaire: 1, thorax: 1, tete: 1, epaule: -1, coude: -1, poignet: -1, hanche: -1, genou: 1, cheville: -1,
};

/** Développe les raccourcis symétriques : « hanches » devient « hancheG » et « hancheD ». */
export function developper(pose) {
  const resultat = {};
  for (const [cle, valeur] of Object.entries(pose)) {
    if (PAIRES[cle]) {
      for (const c of ['G', 'D']) {
        resultat[PAIRES[cle] + c] = { ...valeur, ...resultat[PAIRES[cle] + c] };
      }
    } else {
      resultat[cle] = Array.isArray(valeur) ? valeur : { ...resultat[cle], ...valeur };
    }
  }
  return resultat;
}

/** Mélange deux poses développées ; un angle absent vaut 0. */
export function melanger(a, b, t) {
  const resultat = {};
  for (const cle of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (Array.isArray(a[cle] ?? b[cle])) {
      const de = a[cle] ?? b[cle];
      const vers = b[cle] ?? a[cle];
      resultat[cle] = de.map((v, i) => v + (vers[i] - v) * t);
      continue;
    }
    resultat[cle] = {};
    for (const angle of new Set([...Object.keys(a[cle] ?? {}), ...Object.keys(b[cle] ?? {})])) {
      const de = a[cle]?.[angle] ?? 0;
      const vers = b[cle]?.[angle] ?? 0;
      resultat[cle][angle] = de + (vers - de) * t;
    }
  }
  return resultat;
}

function appliquerAngles(os, pose) {
  for (const [nom, articulation] of Object.entries(os)) {
    const a = pose[nom] ?? {};
    if (nom === 'bassin') {
      articulation.rotation.set((a.tangage ?? 0) * RAD, (a.lacet ?? 0) * RAD, (a.roulis ?? 0) * RAD);
      continue;
    }
    const cote = nom.endsWith('G') ? 1 : nom.endsWith('D') ? -1 : 0;
    const base = cote ? nom.slice(0, -1) : nom;
    articulation.rotation.set(
      (a.flexion ?? 0) * SENS_FLEXION[base] * RAD,
      (a.rotation ?? 0) * (cote || 1) * RAD,
      (cote ? (a.abduction ?? 0) * cote : a.inclinaison ?? 0) * RAD,
    );
  }
}

const v = () => new Vector3();
const vec = (t) => new Vector3().fromArray(t);

/** Orientation dans le monde du pied ou de la main d'un appui. */
function orientationAppui(appui, estPied) {
  const x = v();
  const y = v();
  const z = v();
  if (estPied) {
    y.fromArray(appui.semelle ?? [0, -1, 0]).negate().normalize();
    z.fromArray(appui.pointe ?? [0, 0, 1]).projectOnPlane(y).normalize();
    x.crossVectors(y, z);
  } else {
    y.fromArray(appui.doigts).negate().normalize();
    x.fromArray(appui.paume).projectOnPlane(y).normalize();
    if (appui.membre.endsWith('G')) x.negate(); // la paume regarde le corps
    z.crossVectors(x, y);
  }
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}

function orienterDansLeMonde(articulation, quaternion) {
  const parent = articulation.parent.getWorldQuaternion(new Quaternion());
  articulation.quaternion.copy(parent.invert().multiply(quaternion));
  articulation.updateWorldMatrix(false, true);
}

/** Corrige un membre à deux segments pour que son extrémité reste sur l'appui. */
function tenirAppui(os, appui) {
  const estPied = appui.membre.startsWith('pied');
  const c = appui.membre.slice(-1);
  const [racine, milieu, bout, l1, l2] = estPied
    ? [os[`hanche${c}`], os[`genou${c}`], os[`cheville${c}`], DIMENSIONS.cuisse, DIMENSIONS.jambe]
    : [os[`epaule${c}`], os[`coude${c}`], os[`poignet${c}`], DIMENSIONS.bras, DIMENSIONS.avantBras];

  const orientation = orientationAppui(appui, estPied);
  const cible = vec(appui.position);
  if (estPied) cible.add(new Vector3(0, DIMENSIONS.hauteurCheville, 0).applyQuaternion(orientation));

  const a = racine.getWorldPosition(v());
  const direction = cible.clone().sub(a);
  const distance = Math.min(direction.length(), (l1 + l2) * 0.9995);
  direction.normalize();

  // Plan de flexion : direction imposée, sinon celle donnée par les angles de la pose.
  const pole = appui.pole ? vec(appui.pole) : milieu.getWorldPosition(v()).sub(a);
  pole.projectOnPlane(direction);
  if (pole.length() < 1e-4) {
    pole.set(0, 0, estPied ? 1 : -1).applyQuaternion(racine.getWorldQuaternion(new Quaternion()));
    pole.projectOnPlane(direction);
  }
  pole.normalize();

  const le = (l1 * l1 - l2 * l2 + distance * distance) / (2 * distance);
  const ecart = Math.sqrt(Math.max(0, l1 * l1 - le * le));
  const versMilieu = direction.clone().multiplyScalar(le).addScaledVector(pole, ecart).normalize();

  const y = versMilieu.clone().negate();
  const x = v().crossVectors(pole, direction).multiplyScalar(estPied ? 1 : -1).normalize();
  const z = v().crossVectors(x, y);
  orienterDansLeMonde(racine, new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)));

  const cosinus = (l1 * l1 + l2 * l2 - distance * distance) / (2 * l1 * l2);
  const flexion = Math.PI - Math.acos(Math.min(1, Math.max(-1, cosinus)));
  milieu.rotation.set(estPied ? flexion : -flexion, 0, 0);
  milieu.updateWorldMatrix(false, true);
  orienterDansLeMonde(bout, orientation);
}

/** Applique une pose : angles, puis ancrage du corps, puis appuis fixes. */
export function appliquerPose(os, pose, animation) {
  appliquerAngles(os, pose);
  const { bassin } = os;
  if (pose.bassin?.position) bassin.position.fromArray(pose.bassin.position);
  bassin.updateWorldMatrix(true, true);

  if (animation.ancre) {
    const actuel = os[animation.ancre.os].localToWorld(vec(animation.ancre.point));
    bassin.position.add(vec(pose.ancre).sub(actuel));
    bassin.updateWorldMatrix(true, true);
  }
  for (const appui of animation.appuis ?? []) tenirAppui(os, appui);
}
