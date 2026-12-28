const CLE = 'webapp-sport.reglages';

export function lireReglages() {
  try {
    return JSON.parse(localStorage.getItem(CLE)) ?? {};
  } catch {
    return {};
  }
}

export function enregistrerReglage(nom, valeur) {
  try {
    localStorage.setItem(CLE, JSON.stringify({ ...lireReglages(), [nom]: valeur }));
  } catch {
    // Stockage indisponible (navigation privée) : le réglage vaut pour cette visite.
  }
}
