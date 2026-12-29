// Contrôle des personnages debout, en développement seulement : /outils/portrait.html
import { PerspectiveCamera, Vector3 } from 'three';
import { chargerPersonnage, PERSONNAGES } from '../src/modules/musculation/mannequin/personnage.js';
import { composerScene, creerRendu } from '../src/modules/musculation/scene/scene.js';

const animation = {
  cadrage: { cible: [0, 0.9, 0] },
  poses: { debout: { epaules: { abduction: 8 }, coudes: { flexion: 12 } } },
  phases: [{ nom: 'Debout', duree: 1, vers: 'debout' }],
};
const plans = [[0, 0.92, 4.6, 0], [35, 1.58, 1.15, 1.58], [90, 1.58, 1.15, 1.58], [160, 1.1, 4.4, 0]];
const rendu = creerRendu();
rendu.setPixelRatio(1);
rendu.setSize(400, 520);
for (const id of new URLSearchParams(location.search).get('qui')?.split(',') ?? Object.keys(PERSONNAGES)) {
  const p = await chargerPersonnage(id, '/');
  const { scene } = composerScene(animation, p, rendu);
  const tete = p.os.tete.getWorldPosition(new Vector3()).y + 0.08;
  for (const [azimut, y, distance, portrait] of plans) {
    const cible = new Vector3(0, portrait ? tete : y, 0);
    const camera = new PerspectiveCamera(28, 400 / 520, 0.05, 20);
    const a = (azimut * Math.PI) / 180;
    camera.position.set(Math.sin(a) * distance, cible.y + 0.05, Math.cos(a) * distance);
    camera.lookAt(cible);
    rendu.render(scene, camera);
    const image = new Image();
    image.src = rendu.domElement.toDataURL();
    document.body.append(image);
  }
  document.body.append(document.createElement('br'));
}
