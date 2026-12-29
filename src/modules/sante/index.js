import { afficherSante } from './ecrans/sante.js';

/** Module de santé. Adresse : #sante, ouverte depuis l'accueil. */
export function creerSante(racine, { montrer }) {
  return {
    /** Ouvre l'écran de l'adresse, ou renvoie undefined si elle n'est pas au module. */
    ouvrir([id]) {
      if (id !== 'sante') return undefined;
      return montrer({ titre: 'Santé', adresse: 'sante', onglet: 'sante', afficher: () => afficherSante(racine) });
    },
  };
}
