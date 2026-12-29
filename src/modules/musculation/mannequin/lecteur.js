import { appliquerPose, developper, enchainer, melanger } from './pose.js';

const adoucir = (t) => t * t * t * (t * (6 * t - 15) + 10);

function completer(pose, reglage) {
  const resultat = { ...pose };
  for (const [cle, valeur] of Object.entries(reglage)) {
    resultat[cle] = Array.isArray(valeur) ? valeur : { ...pose[cle], ...valeur };
  }
  return resultat;
}

/** Fait passer le mouvement par une pose intermédiaire, sans marquer d'arrêt. */
function passer(pose, { de, vers, via }, t) {
  if (!via) return pose;
  const milieu = melanger(de, vers, 0.5);
  const poids = 4 * t * (1 - t);
  const resultat = { ...pose };
  for (const [cle, angles] of Object.entries(via)) {
    if (Array.isArray(angles)) {
      resultat[cle] = pose[cle].map((n, i) => n + poids * (angles[i] - milieu[cle][i]));
      continue;
    }
    resultat[cle] = { ...pose[cle] };
    for (const [angle, valeur] of Object.entries(angles)) {
      resultat[cle][angle] = (pose[cle]?.[angle] ?? 0) + poids * (valeur - (milieu[cle]?.[angle] ?? 0));
    }
  }
  return resultat;
}

/** Lit une animation en boucle sur un personnage. */
export class Lecteur {
  constructor(personnage, animation, surPose = () => {}) {
    this.surPose = surPose; // appelée après chaque changement de position
    this.personnage = personnage;
    this.temps = 0;
    this.vitesse = 1;
    this.enLecture = true;
    this.consigne = null; // { tenir, part } quand le minuteur mène le mouvement

    // Les poses et les appuis peuvent avoir de petits réglages propres à un personnage.
    const reglages = animation.ajustements?.[personnage.id] ?? {};
    this.animation = {
      ...animation,
      appuis: animation.appuis?.map((appui) => ({ ...appui, ...reglages.appuis?.[appui.membre] })),
    };
    const poses = Object.fromEntries(
      Object.entries(animation.poses).map(([nom, pose]) => [nom, completer(developper(pose), developper(reglages[nom] ?? {}))]),
    );
    // Mouvement continu, comme la marche : chaque phase passe par plusieurs poses sans marquer d'arrêt.
    if (animation.continu) this.suite = animation.phases.flatMap(({ vers }) => vers.map((nom) => poses[nom]));
    let debut = 0;
    let depart = poses[animation.phases.at(-1).vers];
    this.phases = animation.phases.map(({ nom, duree, vers, via, maintien = false }) => {
      const phase = { nom, duree, maintien, debut, de: depart, vers: poses[vers], via: poses[via] };
      debut += duree;
      depart = poses[vers];
      return phase;
    });
    this.duree = debut;
    this.placer(0);
  }

  avancer(secondes) {
    if (!this.enLecture) return;
    if (this.consigne) this.suivre(secondes);
    else this.placer(this.temps + secondes * this.vitesse);
  }

  /** Rejoint puis garde la position demandée par le minuteur. */
  suivre(secondes) {
    const { tenir, part } = this.consigne;
    const maintien = this.phases.findIndex((p) => p.maintien);
    const but = tenir ? maintien : this.phases.length - 1; // la dernière phase est la relâche
    if (this.indexPhase !== but) {
      const sens = tenir ? this.indexPhase < but : this.indexPhase > maintien;
      if (!sens) this.placer(tenir ? 0 : this.phases[maintien + 1].debut);
      this.placer(Math.min(this.temps + secondes, this.phases[but].debut));
    }
    if (this.indexPhase === but) this.progression = part;
  }

  poseContinue() {
    const n = this.suite.length;
    const u = (this.temps / this.duree) * n;
    const i = Math.floor(u);
    const pose = enchainer([-2, -1, 0, 1].map((k) => this.suite[(i + k + n) % n]), u - i);
    // La courbe ne doit pas faire passer un pied sous le sol à l'instant où il se pose.
    for (const cle of ['trajetG', 'trajetD']) if (pose[cle]) pose[cle][1] = Math.max(0, pose[cle][1]);
    pose.parcours = (this.temps / this.duree) * this.animation.continu.foulee; // m, pour le sol qui défile
    return pose;
  }

  placer(temps) {
    this.temps = ((temps % this.duree) + this.duree) % this.duree;
    this.indexPhase = this.phases.findLastIndex((p) => p.debut <= this.temps);
    const phase = this.phases[this.indexPhase];
    this.progression = Math.min(1, (this.temps - phase.debut) / phase.duree);
    const t = adoucir(this.progression);
    if (this.suite) this.pose = this.poseContinue();
    else this.pose = passer(melanger(phase.de, phase.vers, t), phase, t);
    appliquerPose(this.personnage, this.pose, this.animation);
    this.surPose(this.personnage, this.pose);
  }
}
