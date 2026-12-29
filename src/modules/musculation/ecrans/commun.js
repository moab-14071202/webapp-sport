import { planifier } from '../services/maintiens.js';
import { choix } from '../../../socle/dessin.js';
import { enregistrerReglage, lireReglages } from '../../../socle/reglages.js';

export { choix } from '../../../socle/dessin.js';
export { icone, ICONES } from '../../../socle/icones.js';
export { nombre } from '../../../socle/texte.js';

export const REPOS = [60, 90];

// Espace insécable avant la ponctuation double, comme le veut l'usage français.
export const typo = (texte) => texte.replace(/ ([:;!?])/g, '\u00a0$1').replace(/(\d) (?=(à \d|cm\b|s\b|m\b))/g, '$1\u00a0').replace(/à (?=\d)/g, 'à\u00a0');

export const choixRepos = (repos) => `<div class="reglage"><span>Repos</span>${choix('repos', 'Durée du repos', REPOS.map((s) => [s, `${s} s`]), repos)}</div>`;

const EFFORTS = [5, 6, 7, 8, 9, 10];
/** Effort d'une série, de « 5 ou moins » à 10. */
export const choixEffort = (actuel) => `<div class="efforts" role="group" aria-label="Effort de la série, sur 10">${EFFORTS.map((v) => `<button type="button" data-effort="${v}" aria-pressed="${v === EFFORTS[0] ? Boolean(actuel) && actuel <= v : actuel === v}">${v === EFFORTS[0] ? `≤\u00a0${v}` : v}</button>`).join('')}</div>`;

export function marquer(racine, nom, valeur) {
  for (const b of racine.querySelectorAll(`[data-${nom}]`)) {
    b.setAttribute('aria-pressed', String(b.dataset[nom] === String(valeur)));
  }
}

export function dose({ series, repetitions, duree, distance, parCote }) {
  const cote = parCote ? ' par côté' : '';
  if (distance) return `<b>${series}</b> trajets de <b>${distance}</b> mètres`;
  return duree
    ? `<b>${series}</b> maintiens de <b>${duree}</b> secondes${cote}`
    : `<b>${series}</b> séries de <b>${repetitions}</b> répétitions${cote}`;
}

/** Version courte, pour les listes : 3 × 12, 5 × 10 s, 3 × 30 m. */
export function doseCourte({ series, repetitions, duree, distance, parCote }) {
  const quantite = distance ? `${distance}\u00a0m` : duree ? `${duree}\u00a0s` : repetitions;
  return `<b>${series}\u00a0×\u00a0${quantite}</b>${parCote ? ' par côté' : ''}`;
}

/** Repos choisi pour ce programme, sinon celui qu'il prévoit. */
export function lireRepos(programme) {
  const choisi = lireReglages()[`repos-${programme.id}`];
  return REPOS.includes(choisi) ? choisi : programme.repos;
}
export const enregistrerRepos = (programme, repos) => enregistrerReglage(`repos-${programme.id}`, repos);

/** Durée estimée d'une séance, en minutes arrondies à 5 : efforts au rythme de la démonstration, et repos. */
export function dureeEstimee(programme, { exercices, animations }) {
  const repos = lireRepos(programme);
  const secondes = programme.exercices.reduce((total, p) => {
    if (p.duree) return total + repos + planifier(p).reduce((s, { avant }) => s + avant + p.duree, 0);
    const cycle = animations[exercices[p.exercice].animation].phases.reduce((s, { duree }) => s + duree, 0);
    const effort = p.distance ?? p.repetitions * cycle * (p.parCote ? 2 : 1); // environ 1 m par seconde
    return total + p.series * (effort + repos);
  }, -repos);
  return Math.max(5, Math.round(secondes / 300) * 5);
}
