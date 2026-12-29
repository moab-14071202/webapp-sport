// Morceaux d'écran communs : tout ce qui se répète d'une page à l'autre a la même forme.
import { barresDe } from './silhouette.js';
import { icone, ICONES } from './icones.js';
import { ecrireDuree } from './sports.js';

export const embleme = (sport) => `<span class="embleme" data-sport="${sport}">${icone(sport)}</span>`;

/** Silhouette d'une séance. `options` : voir `barresDe` ; `classe` : `mini`, `grand-profil`. */
export function silhouette(seance, options, classe = '') {
  const barres = barresDe(seance, options);
  if (!barres.length) return '';
  return `<span class="profil ${classe}" data-sport="${seance.sport}" aria-hidden="true">${barres
    .map((b) => (b.pause ? '<i class="vide"></i>' : `<i style="--m:${Number(b.m.toFixed(2))};--n:${b.n}" data-etape="${b.pas}"></i>`)).join('')}</span>`;
}

/**
 * Ligne d'une liste : un bouton, ou un lien avec `href`. `tete` : icône ou emblème ; `droite` : ce qui suit le texte, une flèche par défaut.
 * Les textes sont déjà prêts à afficher.
 */
export function rangee({ tete = '', titre, detail = '', droite = ICONES.suivant, href, attributs = '', classe = '' }) {
  const corps = `${tete}<span class="dit"><b>${titre}</b>${detail ? `<span>${detail}</span>` : ''}</span>${droite}`;
  return href ? `<a class="rangee ${classe}" href="${href}" ${attributs}>${corps}</a>` : `<button type="button" class="rangee ${classe}" ${attributs}>${corps}</button>`;
}

/** Quelques choix côte à côte. `options` : [[valeur, texte]]. */
export const choix = (nom, legende, options, actif) => `<div class="segments" role="group" aria-label="${legende}">${options
  .map(([valeur, texte]) => `<button type="button" data-${nom}="${valeur}" aria-pressed="${valeur === actif}">${texte}</button>`).join('')}</div>`;

/** Place d'une mesure par rapport à une zone, sur une petite règle. `place` et `zone` : de 0 à 1. */
export const reperes = ({ place, zone: [bas, haut] }) => `<span class="reperes" aria-hidden="true"><b style="left:${(bas * 100).toFixed(1)}%;width:${((haut - bas) * 100).toFixed(1)}%"></b><i style="left:${(place * 100).toFixed(1)}%"></i></span>`;

const enMinuscules = (nom) => (/^[A-Z]{2}/.test(nom) ? nom : nom.toLowerCase()); // « VO2max » garde ses capitales
const pourcent = (part) => (part > 0 && part < 0.01 ? '<\u00a01\u00a0%' : `${Math.round(part * 100)}\u00a0%`);

/** Temps passé par zone, en secondes : une barre, puis le détail. */
export function zones(temps, noms) {
  const total = temps.reduce((t, s) => t + s, 0);
  const teinte = (i) => `--c:${Math.round(26 + i / Math.max(1, temps.length - 1) * 74)}%`;
  return `
    <div class="zones-barre" aria-hidden="true">${temps.map((t, i) => (t / total >= 0.005 ? `<i style="--m:${Math.round(t)};${teinte(i)}"></i>` : '')).join('')}</div>
    <ul class="zones">${temps.map((t, i) => `<li style="${teinte(i)}"><span>Zone ${i + 1}${noms[i] ? `, ${enMinuscules(noms[i])}` : ''}</span><span class="doux">${ecrireDuree(Math.round(t / 60))}</span><b>${pourcent(total ? t / total : 0)}</b></li>`).join('')}</ul>`;
}
export const ZONES_FC = ['Échauffement', 'Facile', 'Aérobie', 'Seuil', 'Maximum'];
export const ZONES_PUISSANCE = ['Récupération', 'Endurance', 'Tempo', 'Seuil', 'VO2max', 'Anaérobie', 'Sprint'];

/** Retour à l'écran d'avant ; à `href` si l'app vient de s'ouvrir ici. */
export const retour = (href, nom = 'Retour') => `<a class="lien retour" href="${href}" data-retour>${icone('precedent', 22)}${nom}</a>`;
/** Le même, inutile sur ordinateur où le menu montre déjà la page. */
export const retourTelephone = (href, nom) => `<div class="barre-retour telephone">${retour(href, nom)}</div>`;

/** Tendance en quelques points, sans axe : la valeur est écrite à côté. */
export function etincelle(valeurs) {
  if (valeurs.length < 2) return '';
  const [bas, haut] = [Math.min(...valeurs), Math.max(...valeurs)];
  const points = valeurs.map((v, i) => [(3 + i / (valeurs.length - 1) * 82).toFixed(1), (haut === bas ? 16 : 28 - (v - bas) / (haut - bas) * 24).toFixed(1)]);
  return `<svg class="etincelle" viewBox="0 0 88 32" aria-hidden="true"><path d="M${points.map((p) => p.join(' ')).join('L')}"/><circle cx="${points.at(-1)[0]}" cy="${points.at(-1)[1]}" r="3.5"/></svg>`;
}
