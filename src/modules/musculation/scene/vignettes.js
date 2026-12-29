import { PerspectiveCamera, Vector3 } from 'three';
import { composerScene, positionVue, renduPartage } from './scene.js';

const COTE = 288; // px
const images = new Map();

/** Image fixe d'un exercice, à la fin de sa première phase : le moment le plus parlant. */
function photographier(animation, personnage, recul) {
  const rendu = renduPartage();
  rendu.setPixelRatio(1);
  rendu.setSize(COTE, COTE, false);
  const { scene, lecteur, liberer } = composerScene(animation, personnage, rendu);
  lecteur.placer(animation.vignette ?? animation.phases[0].duree);
  const camera = new PerspectiveCamera(32, 1, 0.1, 40);
  const cible = new Vector3().fromArray(animation.cadrage.cible);
  const place = positionVue(animation.cadrage.vue, animation.cadrage, camera);
  place.radius *= recul;
  camera.position.setFromSpherical(place).add(cible);
  camera.lookAt(cible);
  rendu.render(scene, camera);
  const image = document.createElement('canvas');
  image.width = image.height = COTE;
  image.getContext('2d').drawImage(rendu.domElement, 0, 0);
  liberer();
  return image;
}

/** Remplit les <canvas data-animation> l'un après l'autre, sans bloquer la page. Renvoie une fonction d'arrêt. */
export function remplirVignettes(racine, animations, chargement, recul = 0.94) {
  let arrete = false;
  (async () => {
    const personnage = await chargement;
    for (const toile of racine.querySelectorAll('canvas[data-animation]')) {
      const id = toile.dataset.animation;
      const cle = `${personnage.id}/${id}/${recul}`;
      if (!images.has(cle)) await new Promise((suite) => { setTimeout(suite, 16); });
      if (arrete) return;
      if (!images.has(cle)) images.set(cle, photographier(animations[id], personnage, recul));
      toile.width = toile.height = COTE;
      toile.getContext('2d').drawImage(images.get(cle), 0, 0);
      toile.classList.add('prete');
    }
  })().catch((erreur) => console.error(erreur)); // la liste reste utilisable sans images
  return () => { arrete = true; };
}
