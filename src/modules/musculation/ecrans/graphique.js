import { nombre } from './commun.js';

const HAUTEUR = 240; // px
const MARGE = { haut: 28, droite: 64, bas: 30, gauche: 44 };
const court = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const long = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

/** Graduations rondes qui encadrent les valeurs : 3 à 5 lignes. */
export function graduer(min, max) {
  const etendue = max - min || Math.max(1, max * 0.2);
  const brut = etendue / 3;
  const ordre = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((m) => m * ordre).find((p) => p >= brut);
  const premier = Math.max(0, Math.floor(min / pas) - (min === max ? 1 : 0));
  const dernier = Math.ceil(max / pas) + (min === max ? 1 : 0);
  return Array.from({ length: dernier - premier + 1 }, (_, i) => Number(((premier + i) * pas).toFixed(6)));
}

/** Courbe d'une mesure au fil des séances. Le doigt, la souris ou les flèches montrent une séance. Renvoie une fonction d'arrêt. */
export function tracer(boite, { nom, unite, points }) {
  const xs = points.map((p) => p.debut);
  const valeurs = points.map((p) => p.valeur);
  const lignes = graduer(Math.min(...valeurs), Math.max(...valeurs));
  const [bas, haut] = [lignes[0], lignes.at(-1)];
  const libelle = (p) => `${nombre(p.valeur)}\u00a0${unite}`;
  let place = [];
  let choisi = null;

  boite.innerHTML = '<svg tabindex="0" role="img"></svg><p class="bulle" hidden><b></b><span></span></p>';
  const svg = boite.querySelector('svg');
  const bulle = boite.querySelector('.bulle');
  svg.setAttribute('aria-label', `${nom} : de ${libelle(points[0])} à ${libelle(points.at(-1))} en ${points.length} séances. Le détail est dans la liste.`);

  function dessiner() {
    const largeur = boite.clientWidth;
    if (!largeur) return;
    const x = (t) => MARGE.gauche + ((t - xs[0]) / (xs.at(-1) - xs[0])) * (largeur - MARGE.gauche - MARGE.droite);
    const y = (v) => HAUTEUR - MARGE.bas - ((v - bas) / (haut - bas)) * (HAUTEUR - MARGE.haut - MARGE.bas);
    place = points.map((p) => [x(p.debut), y(p.valeur)]);
    const serres = place.some(([px], i) => i && px - place[i - 1][0] < 14); // trop de séances : la ligne seule, et son bout
    const [finX, finY] = place.at(-1);
    svg.setAttribute('viewBox', `0 0 ${largeur} ${HAUTEUR}`);
    svg.innerHTML = `
      ${lignes.map((v) => `<line class="grille" x1="${MARGE.gauche}" x2="${largeur - MARGE.droite}" y1="${y(v)}" y2="${y(v)}"/>
        <text x="${MARGE.gauche - 8}" y="${y(v) + 4}" text-anchor="end">${nombre(v)}</text>`).join('')}
      <text x="${MARGE.gauche}" y="${HAUTEUR - 8}">${court.format(xs[0])}</text>
      <text x="${largeur - MARGE.droite}" y="${HAUTEUR - 8}" text-anchor="end">${court.format(xs.at(-1))}</text>
      <line class="reticule" y1="${MARGE.haut}" y2="${HAUTEUR - MARGE.bas}" visibility="hidden"/>
      <polyline points="${place.map((c) => c.join()).join(' ')}"/>
      ${place.map(([cx, cy], i) => (serres && i < place.length - 1 ? '' : `<circle cx="${cx}" cy="${cy}" r="4.5"/>`)).join('')}
      <circle class="vise" r="6" visibility="hidden"/>
      <text class="fin" x="${finX + 10}" y="${finY + 4}">${libelle(points.at(-1))}</text>`;
    viser(choisi);
  }

  function viser(i) {
    choisi = i;
    const visible = i !== null;
    bulle.hidden = !visible;
    for (const e of svg.querySelectorAll('.reticule, .vise')) e.setAttribute('visibility', visible ? 'visible' : 'hidden');
    svg.querySelector('.fin')?.setAttribute('visibility', visible ? 'hidden' : 'visible');
    if (!visible) return;
    const [cx, cy] = place[i];
    const reticule = svg.querySelector('.reticule');
    reticule.setAttribute('x1', cx);
    reticule.setAttribute('x2', cx);
    svg.querySelector('.vise').setAttribute('cx', cx);
    svg.querySelector('.vise').setAttribute('cy', cy);
    bulle.querySelector('b').textContent = libelle(points[i]);
    bulle.querySelector('span').textContent = long.format(points[i].debut);
    const demi = bulle.offsetWidth / 2;
    bulle.style.left = `${Math.min(boite.clientWidth - demi, Math.max(demi, cx))}px`;
  }

  const suivre = (evenement) => {
    const px = evenement.clientX - svg.getBoundingClientRect().left;
    viser(place.reduce((m, [cx], i) => (Math.abs(cx - px) < Math.abs(place[m][0] - px) ? i : m), 0));
  };
  svg.addEventListener('pointerdown', suivre);
  svg.addEventListener('pointermove', suivre);
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') viser(null); });
  svg.addEventListener('focus', () => { if (choisi === null) viser(points.length - 1); });
  svg.addEventListener('blur', () => viser(null));
  svg.addEventListener('keydown', (evenement) => {
    const pas = { ArrowLeft: -1, ArrowRight: 1 }[evenement.key];
    if (!pas) return;
    evenement.preventDefault();
    viser(Math.min(points.length - 1, Math.max(0, (choisi ?? points.length - 1) + pas)));
  });
  const taille = new ResizeObserver(dessiner);
  taille.observe(boite);
  return () => taille.disconnect();
}
