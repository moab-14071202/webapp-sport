import { afficherAnalyse } from './ecrans/analyse.js';

/** Module d'analyse. Adresse : #analyse. */
export function creerAnalyse(racine, { montrer }) {
  return {
    /** Ouvre l'écran de l'adresse, ou renvoie undefined si elle n'est pas au module. */
    ouvrir([id]) {
      if (id !== 'analyse') return undefined;
      return montrer({ titre: 'Analyse', adresse: 'analyse', onglet: 'analyse', afficher: () => afficherAnalyse(racine) });
    },
  };
}
