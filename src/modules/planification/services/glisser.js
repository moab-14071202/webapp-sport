const SEUIL = 6; // px : avant, c'est un clic
const APPUI = 350; // ms : appui long au doigt, pour laisser défiler la page
const BORD = 80; // px : zone qui fait défiler la page

/**
 * Déplace les séances (`data-seance`) d'un jour à l'autre (`data-jour`), à la souris ou après un appui long.
 * `surDepot(id, jour, rang)` reçoit la place parmi les autres séances du jour. Renvoie une fonction d'arrêt.
 */
export function rendreDeplacable(racine, surDepot) {
  let prise = null; // { carte, id, x, y, dx, dy, fantome, minuterie, defilement }
  const repere = document.createElement('li');
  repere.className = 'depot';

  function commencer() {
    const { carte, x, y } = prise;
    const cadre = carte.getBoundingClientRect();
    clearTimeout(prise.minuterie);
    prise.fantome = carte.cloneNode(true);
    prise.fantome.classList.add('fantome');
    prise.fantome.removeAttribute('data-seance');
    prise.fantome.style.width = `${cadre.width}px`;
    prise.dx = x - cadre.left;
    prise.dy = y - cadre.top;
    document.body.append(prise.fantome);
    carte.classList.add('prise');
    defiler();
    suivre();
  }

  function suivre() {
    const { fantome, carte, x, y, dx, dy } = prise;
    fantome.style.transform = `translate(${x - dx}px, ${y - dy}px)`;
    const jour = document.elementFromPoint(x, y)?.closest('[data-jour]');
    if (!jour || !racine.contains(jour)) return repere.remove();
    const liste = jour.querySelector('ul');
    const autres = [...liste.querySelectorAll('[data-seance]')].filter((c) => c !== carte);
    const suivante = autres.find((c) => {
      const { top, height } = c.getBoundingClientRect();
      return y < top + height / 2;
    });
    prise.rang = suivante ? autres.indexOf(suivante) : autres.length;
    const avant = suivante?.closest('li') ?? null;
    if (repere.parentNode !== liste || repere.nextElementSibling !== avant) liste.insertBefore(repere, avant);
  }

  /** Fait défiler la page quand on tient une séance près du bord. */
  function defiler() {
    if (!prise?.fantome) return;
    const vers = prise.y < BORD ? prise.y - BORD : Math.max(0, prise.y - innerHeight + BORD);
    if (vers) {
      scrollBy(0, vers / 6);
      suivre();
    }
    prise.defilement = requestAnimationFrame(defiler);
  }

  function finir(deposer) {
    if (!prise) return;
    const { id, carte, fantome, rang, minuterie, defilement } = prise;
    clearTimeout(minuterie);
    cancelAnimationFrame(defilement);
    const jour = repere.closest('[data-jour]')?.dataset.jour;
    repere.remove();
    prise = null;
    if (!fantome) return;
    fantome.remove();
    carte.classList.remove('prise');
    const oublier = (e) => { e.stopPropagation(); e.preventDefault(); };
    window.addEventListener('click', oublier, { capture: true, once: true }); // lâcher n'est pas cliquer
    setTimeout(() => window.removeEventListener('click', oublier, { capture: true }));
    if (deposer && jour) surDepot(id, jour, rang);
  }

  const evenements = {
    pointerdown(e) {
      const carte = e.target.closest('[data-seance]');
      if (!carte || prise || e.button !== 0) return;
      prise = { carte, id: carte.dataset.seance, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, pointeur: e.pointerId, doigt: e.pointerType !== 'mouse' };
      if (prise.doigt) prise.minuterie = setTimeout(commencer, APPUI);
    },
  };
  const partout = {
    pointermove(e) {
      if (!prise || e.pointerId !== prise.pointeur) return;
      prise.x = e.clientX;
      prise.y = e.clientY;
      if (prise.fantome) return suivre();
      if (Math.hypot(prise.x - prise.x0, prise.y - prise.y0) < SEUIL) return;
      if (prise.doigt) finir(false); // le doigt fait défiler la page
      else commencer();
    },
    pointerup(e) { if (e.pointerId === prise?.pointeur) finir(true); },
    pointercancel(e) { if (e.pointerId === prise?.pointeur) finir(false); },
    keydown(e) { if (e.key === 'Escape') finir(false); },
    contextmenu(e) { if (prise?.doigt) e.preventDefault(); },
  };
  const retenir = (e) => { if (prise?.fantome) e.preventDefault(); }; // garde la page immobile sous le doigt
  const sansGlisserNatif = (e) => e.preventDefault();
  for (const [nom, f] of Object.entries(evenements)) racine.addEventListener(nom, f);
  for (const [nom, f] of Object.entries(partout)) window.addEventListener(nom, f);
  racine.addEventListener('touchmove', retenir, { passive: false });
  racine.addEventListener('dragstart', sansGlisserNatif);
  return () => {
    finir(false);
    for (const [nom, f] of Object.entries(evenements)) racine.removeEventListener(nom, f);
    for (const [nom, f] of Object.entries(partout)) window.removeEventListener(nom, f);
    racine.removeEventListener('touchmove', retenir, { passive: false });
    racine.removeEventListener('dragstart', sansGlisserNatif);
  };
}
