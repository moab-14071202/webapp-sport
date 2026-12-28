import { appliquerPose, developper, melanger } from './pose.js';

const adoucir = (t) => t * t * t * (t * (6 * t - 15) + 10);

/** Lit une animation en boucle sur un squelette. */
export class Lecteur {
  constructor(os, animation) {
    this.os = os;
    this.animation = animation;
    this.temps = 0;
    this.vitesse = 1;
    this.enLecture = true;

    const poses = Object.fromEntries(
      Object.entries(animation.poses).map(([nom, pose]) => [nom, developper(pose)]),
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
    appliquerPose(this.os, melanger(phase.de, phase.vers, adoucir(this.progression)), this.animation);
  }
}
