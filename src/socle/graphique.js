// Commun à toutes les courbes : graduations, et lecture au doigt, à la souris ou au clavier.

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

/**
 * Lecture d'une courbe. `abscisses()` : place de chaque point, en pixels ; `choisi()` : point montré, ou null ;
 * `viser(i)` montre un point, ou aucun avec null.
 */
export function brancherLecture(svg, abscisses, choisi, viser) {
  const dernier = () => abscisses().length - 1;
  const suivre = (evenement) => {
    const px = evenement.clientX - svg.getBoundingClientRect().left;
    viser(abscisses().reduce((m, cx, i, tous) => (Math.abs(cx - px) < Math.abs(tous[m] - px) ? i : m), 0));
  };
  svg.addEventListener('pointerdown', suivre);
  svg.addEventListener('pointermove', suivre);
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') viser(null); });
  svg.addEventListener('focus', () => { if (choisi() === null) viser(dernier()); });
  svg.addEventListener('blur', () => viser(null));
  svg.addEventListener('keydown', (evenement) => {
    const pas = { ArrowLeft: -1, ArrowRight: 1 }[evenement.key];
    if (!pas) return;
    evenement.preventDefault();
    viser(Math.min(dernier(), Math.max(0, (choisi() ?? dernier()) + pas)));
  });
}
