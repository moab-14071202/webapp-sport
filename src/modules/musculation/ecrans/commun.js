import { planifier } from '../services/maintiens.js';
import { enregistrerReglage, lireReglages } from '../../../socle/reglages.js';

export const REPOS = [60, 90];

// Espace insécable avant la ponctuation double, comme le veut l'usage français.
export const typo = (texte) => texte.replace(/ ([:;!?])/g, '\u00a0$1').replace(/(\d) (?=(à \d|cm\b|s\b|m\b))/g, '$1\u00a0').replace(/à (?=\d)/g, 'à\u00a0');
export const nombre = (n) => String(n).replace('.', ',');

export const ICONES = {
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
  precedent: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 4.5 8 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
  suivant: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 4.5 16 12l-7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
  lecture: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4.8v14.4L19.5 12z"/></svg>',
};

export function choix(nom, legende, options, actif) {
  return `<div class="choix" role="group" aria-label="${legende}">${options
    .map(([valeur, texte]) => `<button type="button" data-${nom}="${valeur}" aria-pressed="${valeur === actif}">${texte}</button>`)
    .join('')}</div>`;
}

export const choixRepos = (repos) => `<div class="reglage"><span>Repos</span>${choix('repos', 'Durée du repos', REPOS.map((s) => [s, `${s} s`]), repos)}</div>`;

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
