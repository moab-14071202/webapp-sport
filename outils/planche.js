// Planche de contrôle, en développement seulement :
// /outils/planche.html?animation=pont-fessier&temps=0,0.5,1.5,4.5&vues=face,profil,trois-quarts&personnage=maya
import { PerspectiveCamera, Vector3 } from 'three';
import { chargerPersonnage } from '../src/modules/musculation/mannequin/personnage.js';
import { miroir } from '../src/modules/musculation/mannequin/miroir.js';
import { composerScene, creerRendu, positionVue, VUES, vuesDe } from '../src/modules/musculation/scene/scene.js';

const parametres = new URLSearchParams(location.search);
const { animations } = await (await fetch('/exercises.json')).json();
const choisie = animations[parametres.get('animation') ?? Object.keys(animations)[0]];
const animation = parametres.get('cote') === 'D' ? miroir(choisie) : choisie;
const vues = parametres.get('vues')?.split(',') ?? Object.keys(VUES);
const personnage = await chargerPersonnage(parametres.get('personnage') ?? 'maya', '/');
const rendu = creerRendu();
const { scene, lecteur } = composerScene(animation, personnage, rendu);
window.controle = { scene, lecteur, personnage };
const temps = parametres.get('temps')?.split(',').map(Number)
  ?? lecteur.phases.flatMap((p) => [p.debut, p.debut + p.duree / 2]).slice(0, 6);

rendu.setSize(560, 420);
const camera = new PerspectiveCamera(32, 560 / 420, 0.1, 40);
const cible = new Vector3().fromArray(animation.cadrage.cible);
const planche = document.querySelector('#planche');
planche.style.gridTemplateColumns = `repeat(${temps.length}, 1fr)`;

for (const vue of vues) {
  for (const t of temps) {
    lecteur.placer(t);
    camera.position.setFromSpherical(positionVue(vue, animation.cadrage, camera)).add(cible);
    camera.lookAt(cible);
    rendu.render(scene, camera);
    const figure = document.createElement('figure');
    const image = new Image();
    image.src = rendu.domElement.toDataURL();
    figure.append(image, `${vuesDe(animation)[vue].nom} · ${t.toFixed(2)} s · ${lecteur.phases[lecteur.indexPhase].nom}`);
    planche.append(figure);
  }
}
