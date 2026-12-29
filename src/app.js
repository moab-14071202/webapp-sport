import { afficherAccueil } from './accueil.js';
import { creerMusculation } from './modules/musculation/index.js';
import { creerPlanification } from './modules/planification/index.js';
import { creerNavigation } from './socle/navigation.js';

/** Ouvre l'app : chaque module reconnaît ses adresses, l'accueil prend le reste. */
export async function ouvrirApp(racine, titre) {
  const navigation = creerNavigation(racine, {
    titre,
    ouvrir(parties) {
      musculation.relire();
      return planification.ouvrir(parties) ?? musculation.ouvrir(parties) ?? montrer({
        adresse: '', onglet: '', afficher: () => afficherAccueil(racine, { programmes: musculation.programmes(), resumes: musculation.resumes() }),
      });
    },
  });
  const { montrer } = navigation;
  const musculation = await creerMusculation(racine, { montrer });
  const planification = creerPlanification(racine, { montrer, programmes: musculation.resumes });
  await navigation.demarrer();
  return navigation;
}
