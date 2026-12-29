import { aujourdhui, estJour } from '../../socle/dates.js';
import { afficherNutrition } from './ecrans/nutrition.js';

/** Module de nutrition. `seancesFaites()` : [{ cle, jour, sport, nom, duree }], de la plus récente à la plus ancienne. Adresses : #nutrition, #nutrition/<jour> ; ouvertes depuis l'accueil. */
export function creerNutrition(racine, { montrer, seancesFaites }) {
  return {
    /** Ouvre l'écran de l'adresse, ou renvoie undefined si elle n'est pas au module. */
    ouvrir([id, texte]) {
      if (id !== 'nutrition') return undefined;
      const jour = estJour(texte) ? texte : aujourdhui();
      return montrer({
        titre: 'Nutrition', adresse: jour === aujourdhui() ? 'nutrition' : `nutrition/${jour}`, onglet: 'nutrition', afficher: () => afficherNutrition(racine, { jour, seancesFaites }),
      });
    },
  };
}
