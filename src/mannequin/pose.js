import { Matrix4, Quaternion, Vector3 } from 'three';
import { ajusterAides, hauteurMini } from './personnage.js';

const RAD = Math.PI / 180;
const PAIRES = {
  epaules: 'epaule', coudes: 'coude', poignets: 'poignet',
  hanches: 'hanche', genoux: 'genou', chevilles: 'cheville', mains: 'main',
};
// Sens de la flexion autour de X : +1 quand le segment part vers l'arrière.
const SENS_FLEXION = {
  lombaire: 1, thorax: 1, clavicule: -1, epaule: -1, coude: -1, poignet: -1, hanche: -1, genou: 1, cheville: -1, orteils: -1,
};

const PART_COU = 0.45; // part de la flexion de la tête prise par le cou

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

/** Courbe continue passant par `b` et `c`, entre les poses voisines `a` et `d` (Catmull-Rom). */
export function enchainer([a, b, c, d], t) {
  const poids = [
    (-t + 2 * t * t - t * t * t) / 2,
    (2 - 5 * t * t + 3 * t * t * t) / 2,
    (t + 4 * t * t - 3 * t * t * t) / 2,
    (-t * t + t * t * t) / 2,
  ];
  const poses = [a, b, c, d];
  const somme = (lire) => poses.reduce((total, pose, i) => total + poids[i] * lire(pose), 0);
  const resultat = {};
  for (const [cle, valeur] of Object.entries(b)) {
    resultat[cle] = Array.isArray(valeur)
      ? valeur.map((_, i) => somme((pose) => pose[cle][i]))
      : Object.fromEntries(Object.keys(valeur).map((angle) => [angle, somme((pose) => pose[cle][angle])]));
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

function appliquerAngles({ os, mobiles }, pose) {
  for (const nom of mobiles) {
    const articulation = os[nom];
    const a = pose[nom] ?? {};
    if (nom === 'bassin') {
      articulation.rotation.set((a.tangage ?? 0) * RAD, (a.lacet ?? 0) * RAD, (a.roulis ?? 0) * RAD);
      continue;
    }
    if (nom === 'cou' || nom === 'tete') {
      const part = (nom === 'cou' ? PART_COU : 1 - PART_COU) * RAD;
      const t = pose.tete ?? {};
      articulation.rotation.set((t.flexion ?? 0) * part, (t.rotation ?? 0) * part, (t.inclinaison ?? 0) * part);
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

/** Pose un genou à une hauteur donnée, sans changer le cap de la cuisse. */
function poserGenou({ os, mesures: m }, { membre, hauteur, face }) {
  const c = membre.slice(-1);
  const hanche = os[`hanche${c}`];
  const a = hanche.getWorldPosition(v());
  const cap = os[`genou${c}`].getWorldPosition(v()).sub(a);
  const chute = Math.min(1, Math.max(-1, (hauteur - a.y) / m.cuisse));
  cap.y = 0;
  if (cap.length() < 1e-3) cap.set(0, 0, 0);
  else cap.setLength(Math.sqrt(1 - chute * chute));
  cap.y = chute;
  const y = cap.normalize().negate();
  const z = vec(face).projectOnPlane(y).normalize();
  const x = v().crossVectors(y, z);
  orienterDansLeMonde(hanche, new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)));
}

/** Tient un appui, sauf si la pose lève ce membre (0 : posé, 1 : libre). */
function appliquerAppui(personnage, appui, leve) {
  if (leve >= 1) return;
  const { os } = personnage;
  const c = appui.membre.slice(-1);
  const genre = appui.membre.slice(0, -1);
  const chaine = (genre === 'pied' ? ['hanche', 'genou', 'cheville'] : genre === 'genou' ? ['hanche'] : ['epaule', 'coude', 'poignet']).map((n) => os[n + c]);
  const libres = chaine.map((o) => o.quaternion.clone());
  if (genre === 'genou') {
    poserGenou(personnage, appui);
    leve = Math.min(1, leve * 6); // la cuisse quitte vite l'appui et suit la pose
  }
  if (genre === 'avantBras') {
    // Coude et avant-bras au sol : la main se place au bout de l'avant-bras.
    const coude = vec(appui.position);
    const main = coude.clone().addScaledVector(vec(appui.direction).normalize(), personnage.mesures.avantBras);
    const pole = coude.sub(chaine[0].getWorldPosition(v()));
    tenirAppui(personnage, { membre: `main${c}`, position: main.toArray(), doigts: appui.direction, paume: appui.paume, pole: pole.toArray() });
  } else if (genre !== 'genou') tenirAppui(personnage, appui);
  if (genre === 'main') leve = Math.min(1, leve * 2.5);
  if (leve > 0) {
    chaine.forEach((o, i) => o.quaternion.slerp(libres[i], leve));
    chaine[0].updateWorldMatrix(false, true);
  }
}

/** Corrige un membre à deux segments pour que son extrémité reste sur l'appui. */
function tenirAppui({ os, mesures: m }, appui) {
  const estPied = appui.membre.startsWith('pied');
  const c = appui.membre.slice(-1);
  const [racine, milieu, bout, l1, l2] = estPied
    ? [os[`hanche${c}`], os[`genou${c}`], os[`cheville${c}`], m.cuisse, m.jambe]
    : [os[`epaule${c}`], os[`coude${c}`], os[`poignet${c}`], m.bras, m.avantBras];

  const orientation = orientationAppui(appui, estPied);
  const cible = vec(appui.position);
  if (estPied && !appui.libre) cible.add(new Vector3(0, m.hauteurCheville, 0).applyQuaternion(orientation));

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
  // Appui libre : la cheville est tenue, le pied garde l'angle de la pose.
  if (!appui.libre) orienterDansLeMonde(bout, orientation);
}

// Creux de la main fermée, vu du poignet : le long des doigts, puis vers la paume.
const PRISE = { doigts: 0.095, paume: 0.026 };
/** Centre d'une poignée tenue dans la main. */
export const centrePrise = (os, c) => os[`poignet${c}`].localToWorld(new Vector3(c === 'G' ? -PRISE.paume : PRISE.paume, -PRISE.doigts, 0));
/** Point de la semelle sous la cheville. */
export const dessousPied = ({ os, mesures }, c) => os[`cheville${c}`].localToWorld(new Vector3(0, -mesures.hauteurCheville, 0));

const milieu = (a, b) => a.add(b).multiplyScalar(0.5);
const paire = (nom) => ({ os }) => milieu(os[`${nom}G`].getWorldPosition(v()), os[`${nom}D`].getWorldPosition(v()));
// Points du corps qu'on peut ancrer ou auxquels un accessoire peut s'accrocher ; sinon, une articulation.
const REPERES = {
  epaules: paire('epaule'),
  hanches: paire('hanche'),
  genoux: paire('genou'),
  avantPieds: paire('orteils'),
  mains: ({ os }) => milieu(centrePrise(os, 'G'), centrePrise(os, 'D')),
  mainG: ({ os }) => centrePrise(os, 'G'),
  mainD: ({ os }) => centrePrise(os, 'D'),
  pieds: (p) => milieu(dessousPied(p, 'G'), dessousPied(p, 'D')),
  piedG: (p) => dessousPied(p, 'G'),
  piedD: (p) => dessousPied(p, 'D'),
};
const ORIENTATIONS = { mainG: 'poignetG', mainD: 'poignetD', hanches: 'bassin', epaules: 'thorax', genoux: 'genouG', piedG: 'chevilleG', piedD: 'chevilleD' };

/**
 * Position dans le monde d'un point : fixe ([x, y, z]), décalé par la pose
 * ({ position, mobile: true } suit `pose.mobile`, mobile: 'trajetG' suit `pose.trajetG`) ou accroché au corps
 * ({ suit: 'hanches', position, oriente }).
 */
export function situer(personnage, pose, repere, orientation = new Quaternion()) {
  if (Array.isArray(repere)) return vec(repere);
  const { suit, position = [0, 0, 0], oriente, mobile } = repere;
  const place = vec(position);
  const deplacement = pose[mobile === true ? 'mobile' : mobile];
  if (deplacement) {
    const m = vec(deplacement);
    if (repere.oppose) m.x = -m.x; // main droite : écart latéral inversé
    place.add(m);
  }
  if (!suit) return place;
  const { os } = personnage;
  if (oriente) place.applyQuaternion(os[ORIENTATIONS[suit] ?? suit].getWorldQuaternion(orientation));
  return place.add(REPERES[suit]?.(personnage) ?? os[suit].getWorldPosition(v()));
}

const TALON = -0.08; // m, depuis le dessous de la cheville

/** Appui tel que la pose le place : position dans le monde, orientation, bascule du pied. */
export function placerAppui(personnage, pose, appui) {
  if (!appui.position) return appui;
  const place = { ...appui, position: situer(personnage, pose, appui).toArray() };
  if (appui.tourne) {
    // Directions données dans le repère du corps auquel l'appui est accroché.
    const q = personnage.os[ORIENTATIONS[appui.suit] ?? appui.suit].getWorldQuaternion(new Quaternion());
    for (const cle of ['doigts', 'paume', 'pouce', 'pole']) if (appui[cle]) place[cle] = vec(appui[cle]).applyQuaternion(q).toArray();
  }
  const bascule = pose.bascule?.[appui.membre];
  if (bascule) {
    // Positive : le talon se lève autour de l'articulation des orteils, qui restent au sol. Négative : la pointe se lève autour du talon.
    const y = vec(appui.semelle ?? [0, -1, 0]).negate().normalize();
    const z = vec(appui.pointe ?? [0, 0, 1]).projectOnPlane(y).normalize();
    const tour = new Quaternion().setFromAxisAngle(v().crossVectors(y, z), bascule * RAD);
    const orteils = personnage.os[`orteils${appui.membre.slice(-1)}`].position;
    const bras = bascule > 0
      ? z.clone().multiplyScalar(orteils.z).addScaledVector(y, personnage.mesures.hauteurCheville + orteils.y)
      : z.clone().multiplyScalar(TALON);
    place.position = vec(place.position).add(bras).sub(bras.clone().applyQuaternion(tour)).toArray();
    place.semelle = y.negate().applyQuaternion(tour).toArray();
    place.pointe = z.applyQuaternion(tour).toArray();
  }
  return place;
}

/** Traduit une poignée tenue (`pouce` : son axe, du côté du pouce) en position du poignet. */
function saisir({ os, mesures: m }, appui) {
  const c = appui.membre.slice(-1);
  const prise = vec(appui.position);
  const pouce = vec(appui.pouce).normalize();
  const epaule = os[`epaule${c}`].getWorldPosition(v());
  const pole = vec(appui.pole);
  const doigts = prise.clone().sub(epaule);
  const paume = v();
  const poignet = v();
  // La main prolonge l'avant-bras, dont la direction dépend du poignet : quelques essais suffisent.
  for (let i = 0; i < 8; i++) {
    doigts.projectOnPlane(pouce).normalize();
    paume.crossVectors(doigts, pouce).multiplyScalar(c === 'G' ? 1 : -1);
    poignet.copy(prise).addScaledVector(doigts, -PRISE.doigts).addScaledVector(paume, -PRISE.paume);
    const axe = poignet.clone().sub(epaule);
    const d = Math.min(axe.length(), (m.bras + m.avantBras) * 0.9995);
    axe.normalize();
    const le = (m.bras ** 2 - m.avantBras ** 2 + d * d) / (2 * d);
    const coude = epaule.clone().addScaledVector(axe, le)
      .addScaledVector(pole.clone().projectOnPlane(axe).normalize(), Math.sqrt(Math.max(0, m.bras ** 2 - le * le)));
    doigts.lerp(poignet.clone().sub(coude).normalize(), 0.7);
  }
  return { ...appui, position: poignet.toArray(), doigts: doigts.projectOnPlane(pouce).normalize().toArray(), paume: paume.toArray() };
}

/**
 * Pose la tête sur une surface : l'inclinaison du visage est imposée, et le
 * cou se place pour que l'arrière du crâne touche juste la surface.
 */
function poserTete(personnage, { surface, tangage }, pose) {
  const { cou, tete } = personnage.os;
  const dos = (pose.bassin?.tangage ?? 0) + (pose.lombaire?.flexion ?? 0) + (pose.thorax?.flexion ?? 0);
  const total = tangage - dos;
  const ecart = (f) => {
    cou.rotation.x = f * RAD;
    tete.rotation.x = (total - f) * RAD;
    cou.updateWorldMatrix(false, true);
    return hauteurMini(personnage, ['tete']) - surface;
  };
  let [f0, f1] = [total * 0.5, total * 0.5 + 5];
  let e0 = ecart(f0);
  for (let i = 0; i < 6; i++) {
    const e1 = ecart(f1);
    if (Math.abs(e1) < 5e-4 || Math.abs(e1 - e0) < 1e-6) return;
    const f2 = Math.min(60, Math.max(-35, f1 - (e1 * (f1 - f0)) / (e1 - e0)));
    [f0, e0, f1] = [f1, e1, f2];
  }
  ecart(f1);
}

/** Applique une pose : angles, ancrage du corps, appuis fixes, puis finitions. */
export function appliquerPose(personnage, pose, animation) {
  const { os } = personnage;
  const { bassin } = os;
  appliquerAngles(personnage, pose);
  if (pose.bassin?.position) bassin.position.fromArray(pose.bassin.position);
  bassin.updateWorldMatrix(true, true);

  const { ancre } = animation;
  if (ancre) {
    // Ancrage direct, ou au bout d'un segment qui pivote sur son appui (bras sur le coude, cuisse sur le genou).
    const place = ancre.segment
      ? vec(ancre.appui).addScaledVector(vec(pose.ancre ?? [0, 1, 0]).normalize(), personnage.mesures[ancre.segment])
      : vec(pose.ancre ?? ancre.position);
    const repere = REPERES[ancre.repere]?.(personnage) ?? os[ancre.repere].getWorldPosition(v());
    bassin.position.add(place.sub(repere));
    bassin.updateWorldMatrix(true, true);
    if (ancre.contact) {
      bassin.position.y += ancre.contact.surface - hauteurMini(personnage, ancre.contact.parties);
      bassin.updateWorldMatrix(true, true);
    }
  }
  if (animation.tetePosee) {
    const { surface, tangage } = animation.tetePosee;
    poserTete(personnage, { surface: surface + (pose.tete?.levee ?? 0), tangage: tangage + (pose.tete?.redressement ?? 0) }, pose);
  }
  for (const appui of animation.appuis ?? []) {
    const place = placerAppui(personnage, pose, appui);
    appliquerAppui(personnage, appui.pouce ? saisir(personnage, place) : place, pose.leve?.[appui.membre] ?? 0);
    // Les orteils restent à plat quand le talon se lève.
    const bascule = pose.bascule?.[appui.membre] ?? 0;
    if (bascule > 0) os[`orteils${appui.membre.slice(-1)}`].rotation.x = -Math.min(55, bascule) * RAD;
  }
  ajusterAides(personnage, pose);
  bassin.updateWorldMatrix(true, true);
}
