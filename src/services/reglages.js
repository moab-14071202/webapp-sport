const CLE = 'webapp-sport.reglages';
let valeurs = null; // gardées en mémoire : tout marche aussi quand le stockage est indisponible (navigation privée)

export function lireReglages() {
  try {
    valeurs ??= JSON.parse(localStorage.getItem(CLE));
  } catch {
    // Stockage illisible : on repart de zéro.
  }
  valeurs ??= {};
  return valeurs;
}

/** Une valeur `undefined` efface le réglage. */
export function enregistrerReglage(nom, valeur) {
  valeurs = { ...lireReglages(), [nom]: valeur };
  try {
    localStorage.setItem(CLE, JSON.stringify(valeurs));
  } catch {
    // Le réglage vaut pour cette visite.
  }
}
