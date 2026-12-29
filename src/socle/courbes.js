// Graphiques d'une période : cadre, lecture d'un point, lignes, surfaces, points et bandes.
import { ecart, jourCourtMois, moisCourt } from './dates.js';
import { brancherLecture, graduer } from './graphique.js';
import { nombre } from './texte.js';

const HAUTEUR = 220; // px
const MARGE = { haut: 10, droite: 50, bas: 26, gauche: 8 }; // les graduations sont à droite, du côté des valeurs récentes
const ESPACE_MOIS = 44; // px entre deux noms de mois

/** Noms des mois sous l'axe ; pour une période courte, ses deux bouts. */
function reperes([debut, fin], x) {
  const mois = [];
  const [annee, m] = debut.split('-').map(Number);
  for (let i = 1; ; i++) {
    const jour = new Date(Date.UTC(annee, m - 1 + i, 1)).toISOString().slice(0, 10);
    if (jour > fin) break;
    mois.push(jour);
  }
  if (mois.length < 2) return [[debut, jourCourtMois(debut), 'start'], [fin, jourCourtMois(fin), 'end']];
  const pas = Math.ceil(ESPACE_MOIS / ((x(mois.at(-1)) - x(mois[0])) / (mois.length - 1)));
  return mois.filter((_, i) => i % pas === 0).map((jour) => [jour, moisCourt(jour), 'middle']);
}

/**
 * Graphique d'une période. Les valeurs du point visé s'écrivent au-dessus : rien ne passe sous le doigt.
 * `periode` : [premier jour, dernier jour] de l'axe ; `points` : [{ jour, … }] ; `valeurs` : ce que l'échelle doit contenir ;
 * `aZero` : l'échelle part de zéro ; `unite` : valeur d'une unité ronde, 60 pour des minutes ; `ecrire` : texte d'une graduation ; `lecture(point, vise)` : contenu au-dessus, `vise` étant faux tant qu'aucun point n'est touché ;
 * `motif({ x, y })` : dessin des données ; `hauteurDe(point)` : place du repère.
 * Renvoie une fonction d'arrêt.
 */
export function tracer(boite, { nom, periode, points, valeurs, aZero = false, unite = 1, ecrire = nombre, lecture, motif, hauteurDe }) {
  const lignes = graduer(aZero ? 0 : Math.min(...valeurs) / unite, (Math.max(...valeurs) || 1) / unite).map((v) => v * unite);
  const [bas, haut] = [lignes[0], lignes.at(-1)];
  boite.innerHTML = '<p class="releve" aria-live="polite"></p><svg tabindex="0" role="img"></svg>';
  const releve = boite.querySelector('.releve');
  const svg = boite.querySelector('svg');
  svg.setAttribute('aria-label', `${nom}. Flèches gauche et droite pour lire chaque valeur.`);
  let place = [];
  let choisi = null;

  function dessiner() {
    const largeur = boite.clientWidth;
    if (!largeur) return;
    const etendue = largeur - MARGE.gauche - MARGE.droite;
    const x = (jour) => MARGE.gauche + (ecart(periode[0], jour) / (ecart(...periode) || 1)) * etendue;
    const y = (v) => HAUTEUR - MARGE.bas - ((v - bas) / (haut - bas)) * (HAUTEUR - MARGE.haut - MARGE.bas);
    place = points.map((p) => [x(p.jour), y(hauteurDe(p))]);
    svg.setAttribute('viewBox', `0 0 ${largeur} ${HAUTEUR}`);
    svg.innerHTML = `
      ${lignes.map((v) => `<line class="grille" x1="${MARGE.gauche}" x2="${largeur - MARGE.droite}" y1="${y(v)}" y2="${y(v)}"/>
        <text x="${largeur}" y="${y(v) + 4}" text-anchor="end">${ecrire(v)}</text>`).join('')}
      ${reperes(periode, x).map(([jour, texte, ancre]) => `<text x="${x(jour)}" y="${HAUTEUR - 6}" text-anchor="${ancre}">${texte}</text>`).join('')}
      <line class="reticule" y1="${MARGE.haut}" y2="${HAUTEUR - MARGE.bas}" visibility="hidden"/>
      ${motif({ x, y })}
      <circle class="vise" r="6" visibility="hidden"/>`;
    viser(choisi);
  }

  function viser(i) {
    choisi = i;
    const [cx, cy] = place[i ?? 0];
    releve.innerHTML = lecture(points[i ?? points.length - 1], i !== null);
    const montrer = (classe, visible, attributs) => {
      const e = svg.querySelector(classe);
      e.setAttribute('visibility', visible ? 'visible' : 'hidden');
      for (const [cle, valeur] of Object.entries(attributs)) e.setAttribute(cle, valeur);
    };
    montrer('.reticule', i !== null, { x1: cx, x2: cx });
    montrer('.vise', i !== null, { cx, cy });
  }

  brancherLecture(svg, () => place.map(([cx]) => cx), () => choisi, viser);
  dessiner(); // tout de suite : la page garde sa hauteur, donc sa position
  const taille = new ResizeObserver(dessiner);
  taille.observe(boite);
  return () => taille.disconnect();
}

/** Ligne qui s'interrompt là où la valeur manque, et entre deux points séparés d'au moins `rupture` jours. */
export const ligne = (points, valeurDe, classe = '', rupture = Infinity) => ({ x, y }) => {
  let trace = '';
  let leve = true;
  for (const [i, p] of points.entries()) {
    const v = valeurDe(p);
    if (i && ecart(points[i - 1].jour, p.jour) >= rupture) leve = true;
    if (v === null) leve = true;
    else {
      trace += `${leve ? 'M' : 'L'}${x(p.jour).toFixed(1)} ${y(v).toFixed(1)}`;
      leve = false;
    }
  }
  return `<path class="trait ${classe}" d="${trace}"/>`;
};

/** Surface entre la ligne et l'axe ; l'échelle doit partir de zéro. */
export const aire = (points, valeurDe) => ({ x, y }) => `<path class="aire" d="M${points.map((p) => `${x(p.jour).toFixed(1)} ${y(valeurDe(p)).toFixed(1)}`).join('L')}L${x(points.at(-1).jour)} ${y(0)}L${x(points[0].jour)} ${y(0)}z"/>`;

/** Repère plein sur la dernière valeur. */
export const dernier = (points, valeurDe) => ronds(points.slice(-1), valeurDe);

export const ronds = (points, valeurDe, classe = '') => ({ x, y }) => points
  .map((p) => `<circle class="${classe}" cx="${x(p.jour)}" cy="${y(valeurDe(p))}" r="4.5"/>`).join('');

/** Bande entre deux valeurs, là où les deux sont connues ; elle s'interrompt après `rupture` jours sans mesure. */
export const plage = (points, basDe, hautDe, rupture = Infinity) => ({ x, y }) => {
  const morceaux = [];
  let precedent = null;
  for (const p of points.filter((q) => basDe(q) !== null && hautDe(q) !== null)) {
    if (!precedent || ecart(precedent.jour, p.jour) >= rupture) morceaux.push([]);
    morceaux.at(-1).push(p);
    precedent = p;
  }
  const point = (valeurDe) => (p) => `${x(p.jour).toFixed(1)} ${y(valeurDe(p)).toFixed(1)}`;
  return morceaux.map((m) => `<path class="plage" d="M${m.map(point(hautDe)).join('L')}L${[...m].reverse().map(point(basDe)).join('L')}z"/>`).join('');
};
