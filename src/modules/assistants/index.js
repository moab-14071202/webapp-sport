import { afficherAssistants } from './ecrans/assistants.js';

/** Module des assistants reliés à l'app. Adresse : #assistants. L'accord, lui, est demandé avant l'ouverture de l'app (main.js). */
export function creerAssistants(racine, { montrer }) {
  return {
    ouvrir([id]) {
      if (id !== 'assistants') return undefined;
      return montrer({ titre: 'Mes assistants', adresse: 'assistants', onglet: 'reglages', afficher: () => afficherAssistants(racine) });
    },
  };
}
