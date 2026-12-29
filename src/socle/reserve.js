import { reprendreAnciens } from './fusion.js';

// Copie des données sur l'appareil : l'app lit et écrit ici, la base suit dès qu'il y a du réseau.
const CLE = 'webapp-sport.donnees';
const ANCIENNE = 'webapp-sport.reglages'; // avant la base
let donnees = null; // gardées en mémoire : tout marche aussi quand le stockage est indisponible (navigation privée)

function lireCle(cle) {
  try {
    return JSON.parse(localStorage.getItem(cle));
  } catch {
    return null; // stockage illisible : on repart de zéro
  }
}

/** { compte: {id, email} ou null, reglages, programmes: liste ou null, garmin: état du dernier import }. */
export function lireReserve() {
  donnees ??= lireCle(CLE) ?? { compte: null, reglages: reprendreAnciens(lireCle(ANCIENNE) ?? {}), programmes: null };
  return donnees;
}

export function ecrireReserve(changements) {
  donnees = { ...lireReserve(), ...changements };
  try {
    localStorage.setItem(CLE, JSON.stringify(donnees));
    localStorage.removeItem(ANCIENNE);
  } catch {
    // Les données valent pour cette visite.
  }
}

export function viderReserve() {
  donnees = null;
  try {
    localStorage.removeItem(CLE);
    localStorage.removeItem(ANCIENNE);
  } catch {
    // Rien n'était gardé.
  }
}

// Un autre onglet a écrit : on relira le stockage.
globalThis.addEventListener?.('storage', ({ key }) => { if (key === CLE || key === null) donnees = null; });
