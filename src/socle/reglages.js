import { modifier } from './fusion.js';
import { ecrireReserve, lireReserve } from './reserve.js';

const abonnes = new Set();

/** Appelle `fonction` à chaque réglage modifié sur cet appareil. */
export const surReglage = (fonction) => abonnes.add(fonction);

export function lireReglages() {
  return Object.fromEntries(Object.entries(lireReserve().reglages).map(([cle, { valeur }]) => [cle, valeur ?? undefined]));
}

/** Une valeur `undefined` efface le réglage. */
export function enregistrerReglage(nom, valeur) {
  ecrireReserve({ reglages: modifier(lireReserve().reglages, nom, valeur) });
  for (const prevenir of abonnes) prevenir();
}
