import { appliquerPose, developper, melanger } from './pose.js';

const adoucir = (t) => t * t * t * (t * (6 * t - 15) + 10);

function completer(pose, reglage) {
  const resultat = { ...pose };
  for (const [cle, valeur] of Object.entries(reglage)) {
    resultat[cle] = Array.isArray(valeur) ? valeur : { ...pose[cle], ...valeur };
  }
  return resultat;
}

/** Lit une animation en boucle sur un personnage. */
export class Lecteur {
  constructor(personnage, animation) {
    this.personnage = personnage;
    this.temps = 0;
    this.vitesse = 1;
    this.enLecture = true;

    // Les poses et les appuis peuvent avoir de petits réglages propres à un personnage.
    const reglages = animation.ajustements?.[personnage.id] ?? {};
    this.animation = {
      ...animation,
      appuis: animation.appuis?.map((appui) => ({ ...appui, ...reglages.appuis?.[appui.membre] })),
    };
    const poses = Object.fromEntries(
      Object.entries(animation.poses).map(([nom, pose]) => [nom, completer(developper(pose), developper(reglages[nom] ?? {}))]),
    );
    let debut = 0;
    let depart = poses[animation.phases.at(-1).vers];
    this.phases = animation.phases.map(({ nom, duree, vers }) => {
      const phase = { nom, duree, debut, de: depart, vers: poses[vers] };
      debut += duree;
      depart = poses[vers];
      return phase;
    });
    this.duree = debut;
    this.placer(0);
  }

  avancer(secondes) {
    if (this.enLecture) this.placer(this.temps + secondes * this.vitesse);
  }

  placer(temps) {
    this.temps = ((temps % this.duree) + this.duree) % this.duree;
    this.indexPhase = this.phases.findLastIndex((p) => p.debut <= this.temps);
    const phase = this.phases[this.indexPhase];
    this.progression = Math.min(1, (this.temps - phase.debut) / phase.duree);
    appliquerPose(this.personnage, melanger(phase.de, phase.vers, adoucir(this.progression)), this.animation);
  }
}
