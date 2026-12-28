import {
  DirectionalLight, HemisphereLight, Mesh, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, PMREMGenerator,
  Scene, ShadowMaterial, Spherical, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Lecteur } from '../mannequin/lecteur.js';
import { ajusterAccessoires, creerAccessoires } from '../accessoires/index.js';

const RAD = Math.PI / 180;
// Azimut 0 : caméra devant (+Z) ; 90 : caméra du côté gauche du mannequin (+X).
export const VUES = {
  face: { nom: 'Face', azimut: 0, elevation: 14 },
  profil: { nom: 'Profil', azimut: 90, elevation: 6 },
  'trois-quarts': { nom: '3/4', azimut: 48, elevation: 22 },
};

/** Vues proposées pour une animation, qui peut en adapter certaines. */
export function vuesDe({ cadrage }) {
  return Object.fromEntries(Object.entries(VUES).map(([id, v]) => [id, { ...v, ...cadrage.vues?.[id] }]));
}

/** Prépare la lecture et fait suivre les accessoires. */
function animer(personnage, animation, accessoires) {
  return new Lecteur(personnage, animation, (p, pose) => ajusterAccessoires(accessoires, p, pose));
}

const eclairages = new WeakMap();
/** Lumière d'ambiance, calculée une seule fois par moteur de rendu. */
function eclairage(rendu) {
  if (!eclairages.has(rendu)) {
    const generateur = new PMREMGenerator(rendu);
    eclairages.set(rendu, generateur.fromScene(new RoomEnvironment(), 0.04).texture);
    generateur.dispose();
  }
  return eclairages.get(rendu);
}

/** Monte le décor et l'animation d'un personnage dans une scène Three.js. */
export function composerScene(animation, personnage, rendu) {
  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, 0x8a9a95, 0.6));

  scene.environment = eclairage(rendu);
  scene.environmentIntensity = 0.55;

  const cible = new Vector3().fromArray(animation.cadrage.cible);
  const soleil = new DirectionalLight(0xfff1de, 2.6);
  soleil.position.copy(cible).add(new Vector3(1.6, 3.4, 1.8));
  soleil.target.position.copy(cible);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  soleil.shadow.normalBias = 0.015;
  soleil.shadow.radius = 5;
  Object.assign(soleil.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 0.5, far: 8 });
  scene.add(soleil, soleil.target);

  const sol = new Mesh(new PlaneGeometry(12, 12), new ShadowMaterial({ opacity: 0.2 }));
  sol.rotation.x = -Math.PI / 2;
  sol.receiveShadow = true;
  const accessoires = creerAccessoires(animation.accessoires);
  scene.add(sol, accessoires);

  scene.add(personnage.objet);
  /** Libère la mémoire graphique ; le personnage, partagé entre les écrans, est gardé. */
  const liberer = () => {
    for (const p of scene.children.filter((o) => o.userData.personnage)) scene.remove(p);
    soleil.dispose();
    scene.traverse((o) => o.geometry?.dispose());
  };
  return { scene, accessoires, liberer, lecteur: animer(personnage, animation, accessoires) };
}

/** Place la caméra sur une vue en cadrant la sphère décrite par l'animation. */
export function positionVue(nom, cadrage, camera) {
  const { azimut, elevation } = vuesDe({ cadrage })[nom];
  const demiV = (camera.fov / 2) * RAD;
  const demiH = Math.atan(Math.tan(demiV) * camera.aspect);
  const distance = cadrage.rayon / Math.sin(Math.min(demiV, demiH));
  return new Spherical(distance, (90 - elevation) * RAD, azimut * RAD);
}

export function creerRendu() {
  const rendu = new WebGLRenderer({ antialias: true, alpha: true });
  rendu.shadowMap.enabled = true;
  rendu.toneMapping = NeutralToneMapping;
  return rendu;
}

let partage = null;
/** Un seul moteur de rendu pour toute l'app : les textures et les matières ne sont préparées qu'une fois. */
export function renduPartage() {
  if (!partage) {
    partage = creerRendu();
    // Mémoire graphique reprise par le téléphone : le prochain écran repartira d'un moteur neuf.
    partage.domElement.addEventListener('webglcontextlost', () => { partage = null; }, { once: true });
  }
  return partage;
}

/** Vue interactive : rendu, caméra orbitale et boucle d'animation. */
export function monterVue(conteneur, animation, personnage, { surImage, surRotationManuelle }) {
  const rendu = renduPartage();
  const { scene, liberer, ...depart } = composerScene(animation, personnage, rendu);
  let { accessoires, lecteur } = depart;
  rendu.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  conteneur.append(rendu.domElement);

  const camera = new PerspectiveCamera(32, 1, 0.1, 40);
  const controles = new OrbitControls(camera, rendu.domElement);
  controles.target.fromArray(animation.cadrage.cible);
  controles.enablePan = false;
  controles.enableDamping = true;
  controles.minDistance = 1.2;
  controles.maxDistance = 9;
  controles.maxPolarAngle = 89 * RAD;

  let vue = animation.cadrage.vue;
  let trajet = null;
  let aRedessiner = true;

  const placer = (s) => {
    camera.position.setFromSpherical(s).add(controles.target);
    camera.lookAt(controles.target);
    aRedessiner = true;
  };

  controles.addEventListener('change', () => { aRedessiner = true; });
  controles.addEventListener('start', () => {
    trajet = null;
    vue = null;
    surRotationManuelle();
  });

  function choisirVue(nom) {
    vue = nom;
    const depart = new Spherical().setFromVector3(camera.position.clone().sub(controles.target));
    const arrivee = positionVue(nom, animation.cadrage, camera);
    // Chemin le plus court autour du mannequin.
    const tour = 2 * Math.PI;
    depart.theta = arrivee.theta + ((((depart.theta - arrivee.theta + Math.PI) % tour) + tour) % tour) - Math.PI;
    trajet = { depart, arrivee, t: 0 };
  }

  const observateur = new ResizeObserver(() => {
    const { clientWidth: l, clientHeight: h } = conteneur;
    if (!l || !h) return;
    rendu.setSize(l, h);
    // L'image occupe toute la zone, mais le sujet est centré au-dessus des commandes.
    const utile = h - Number(getComputedStyle(conteneur).getPropertyValue('--marge-bas'));
    camera.aspect = l / utile;
    camera.setViewOffset(l, utile, 0, 0, l, h);
    aRedessiner = true;
    if (vue) {
      trajet = null;
      placer(positionVue(vue, animation.cadrage, camera));
    }
  });
  observateur.observe(conteneur);

  let precedent = null;
  rendu.setAnimationLoop((maintenant) => {
    const secondes = Math.min(0.1, (maintenant - (precedent ?? maintenant)) / 1000);
    precedent = maintenant;
    if (trajet) {
      trajet.t = Math.min(1, trajet.t + secondes / 0.5);
      const e = 1 - (1 - trajet.t) ** 3;
      const { depart: a, arrivee: b } = trajet;
      const entre = (x, y) => x + (y - x) * e;
      placer(new Spherical(entre(a.radius, b.radius), entre(a.phi, b.phi), entre(a.theta, b.theta)));
      if (trajet.t === 1) trajet = null;
    } else {
      controles.update();
    }
    lecteur.avancer(secondes);
    if (lecteur.enLecture || aRedessiner) {
      rendu.render(scene, camera);
      aRedessiner = false;
      surImage(lecteur);
    }
  });

  function relancer() {
    const { temps, vitesse, enLecture, consigne } = lecteur;
    lecteur = Object.assign(animer(personnage, animation, accessoires), { vitesse, enLecture, consigne });
    lecteur.placer(temps);
    aRedessiner = true;
  }

  return {
    get lecteur() { return lecteur; },
    choisirVue,
    /** Montre une autre version du mouvement, comme le côté opposé. */
    changerAnimation(suivante) {
      const { cadrage: cadrageAvant } = animation;
      animation = suivante;
      scene.remove(accessoires);
      accessoires.traverse((o) => o.geometry?.dispose());
      accessoires = creerAccessoires(animation.accessoires);
      scene.add(accessoires);
      const ancienne = controles.target.clone();
      controles.target.fromArray(animation.cadrage.cible);
      camera.position.add(controles.target).sub(ancienne);
      relancer();
      if (vue && cadrageAvant.vues) choisirVue(vue); // la machine a changé de côté
    },
    /** Remplace le personnage sans interrompre le mouvement. */
    changerPersonnage(suivant) {
      scene.remove(personnage.objet);
      scene.add(suivant.objet);
      personnage = suivant;
      relancer();
    },
    detruire() {
      rendu.setAnimationLoop(null);
      observateur.disconnect();
      controles.dispose();
      liberer();
      rendu.domElement.remove();
    },
  };
}
