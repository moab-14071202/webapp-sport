import { afficherAccueil } from './accueil.js';
import { creerAnalyse } from './modules/analyse/index.js';
import { creerAssistants } from './modules/assistants/index.js';
import { creerMusculation } from './modules/musculation/index.js';
import { creerNutrition } from './modules/nutrition/index.js';
import { seancesFaites } from './modules/planification/ecrans/realise.js';
import { creerPlanification } from './modules/planification/index.js';
import { lireFeu } from './modules/sante/ecrans/feu.js';
import { creerSante } from './modules/sante/index.js';
import { afficherReglages } from './reglages.js';
import { creerNavigation } from './socle/navigation.js';

/** Ouvre l'app : chaque module reconnaît ses adresses, l'accueil prend le reste. */
export async function ouvrirApp(racine, titre) {
  const navigation = creerNavigation(racine, {
    titre,
    ouvrir(parties) {
      musculation.relire();
      if (parties[0] === 'reglages') return montrer({ titre: 'Compte et réglages', adresse: 'reglages', onglet: 'reglages', afficher: () => afficherReglages(racine) });
      return planification.ouvrir(parties) ?? analyse.ouvrir(parties) ?? sante.ouvrir(parties) ?? nutrition.ouvrir(parties) ?? assistants.ouvrir(parties) ?? musculation.ouvrir(parties) ?? montrer({
        adresse: '', onglet: '', afficher: () => afficherAccueil(racine, { programmes: musculation.programmes(), resumes: musculation.resumes() }),
      });
    },
  });
  const { montrer } = navigation;
  const musculation = await creerMusculation(racine, { montrer });
  const planification = creerPlanification(racine, { montrer, programmes: musculation.resumes, couleurDuJour: () => lireFeu().couleur });
  const analyse = creerAnalyse(racine, { montrer });
  const sante = creerSante(racine, { montrer });
  const nutrition = creerNutrition(racine, { montrer, seancesFaites });
  const assistants = creerAssistants(racine, { montrer });
  await navigation.demarrer();
  return navigation;
}
