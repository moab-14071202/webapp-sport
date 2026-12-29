let verrou = null;
let voulu = false;

async function demander() {
  if (!voulu || verrou || document.visibilityState !== 'visible') return;
  try {
    const obtenu = await navigator.wakeLock?.request('screen');
    if (!obtenu) return;
    if (!voulu) return void obtenu.release();
    verrou = obtenu;
    verrou.addEventListener('release', () => {
      verrou = null;
      demander(); // redemandé si un autre écran en a besoin entre-temps
    });
  } catch {
    // Refusé (batterie faible, navigateur ancien) : l'écran suivra le réglage du téléphone.
  }
}
document.addEventListener('visibilitychange', demander);

/** Empêche l'écran de s'éteindre pendant un minuteur. */
export function garderAllume(oui) {
  voulu = oui;
  if (oui) demander();
  else verrou?.release();
}
