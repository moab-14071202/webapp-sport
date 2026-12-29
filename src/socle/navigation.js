import { teinterBarre } from './apparence.js';
import { signalerAccueil } from './horsligne.js';
import { aujourdhui } from './dates.js';
import { icone } from './icones.js';

const ONGLETS = [['', 'Accueil', 'accueil'], ['calendrier', 'Calendrier', 'calendrier'], ['muscu', 'Muscu', 'muscu'], ['analyse', 'Analyse', 'analyse']];
/** Pages de second rang : dans le menu sur ordinateur, ouvertes depuis l'accueil sur téléphone. */
const SUITE = [['sante', 'Santé', 'coeur'], ['nutrition', 'Nutrition', 'repas'], ['objectifs', 'Objectifs', 'objectifs'], ['reglages', 'Compte et réglages', 'reglages']];

/**
 * Affiche les écrans et suit l'adresse. `ouvrir(parties)` ouvre l'écran d'une adresse, découpée à chaque barre.
 * Un écran est une fonction qui remplit la page et renvoie de quoi l'arrêter.
 */
export function creerNavigation(racine, { titre: titreApp, ouvrir }) {
  let nettoyer = null;
  let demande = 0;
  let modifiable = false; // écran qu'on peut redessiner sans gêner
  let enActualisation = false;
  let enRetard = false; // des données sont arrivées pendant une saisie ou un appui
  let appui = false; // doigt posé ou bouton de souris enfoncé
  let auPassage = null; // à faire au prochain accueil
  let jourAffiche = aujourdhui();
  const depart = history.state?.rang ?? 0; // rang du premier écran de cette visite
  let rang = depart;
  const hauteurs = new Map(); // place dans la page, par rang : on la retrouve en revenant en arrière

  const onglets = document.createElement('nav');
  onglets.className = 'onglets';
  onglets.hidden = true;
  onglets.setAttribute('aria-label', 'Écrans');
  const lienVers = (classe) => ([adresse, nom, dessin]) => `<a href="#${adresse}" data-onglet="${adresse}"${classe}>${icone(dessin)}<span>${nom}</span></a>`;
  onglets.innerHTML = `<b class="marque"><img src="${import.meta.env.BASE_URL}icones/horizon.svg" alt="" />${titreApp}</b>${ONGLETS.map(lienVers('')).join('')}${SUITE.map(lienVers(' class="suite"')).join('')}`;
  racine.before(onglets);

  const panne = (erreur) => {
    console.error(erreur);
    racine.innerHTML = '<p class="panne">Cet écran n’a pas pu s’ouvrir. Vérifie ta connexion internet, puis recharge la page.</p>';
  };
  const suivreAdresse = async () => ouvrir(location.hash.slice(1).split('/').map(decodeURIComponent));

  /**
   * Remplace l'écran. `attente` : à charger avant ; si on est parti entre-temps, l'écran ne s'ouvre pas.
   * `onglet` : onglet allumé, absent pour un écran sans onglets. `fixe` : à ne pas redessiner quand des données arrivent.
   */
  async function montrer({ titre, adresse, afficher, attente, onglet, fixe = false }) {
    const numero = ++demande;
    const premier = !nettoyer;
    const charge = await attente;
    if (numero !== demande) return;
    nettoyer?.();
    document.title = titre ? `${titre} · ${titreApp}` : titreApp;
    const connu = history.state?.rang; // déjà visité : on y revient
    if (!enActualisation) rang = connu ?? rang + 1;
    if (connu === undefined || location.hash.slice(1) !== adresse) history.replaceState({ rang }, '', `#${adresse}`);
    onglets.hidden = onglet === undefined;
    document.body.classList.toggle('avec-onglets', onglet !== undefined);
    for (const lien of onglets.querySelectorAll('a')) {
      if (lien.dataset.onglet === onglet) lien.setAttribute('aria-current', 'page');
      else lien.removeAttribute('aria-current');
      lien.classList.toggle('parent', !lien.dataset.onglet && SUITE.some(([page]) => page === onglet)); // allumé sur téléphone
    }
    jourAffiche = aujourdhui();
    nettoyer = afficher(charge) ?? (() => {});
    modifiable = !fixe;
    if (!adresse) auPassage?.();
    signalerAccueil(!adresse);
    teinterBarre();
    if (enActualisation) return;
    if (connu === undefined) hauteurs.delete(rang);
    scrollTo(0, hauteurs.get(rang) ?? 0);
    if (!premier) racine.querySelector('h1')?.focus({ preventScroll: true }); // annonce le nouvel écran
  }

  /** Redessine l'écran avec les données reçues, sauf pendant un exercice, une saisie ou un appui, qui serait perdu. */
  function actualiser() {
    enRetard = appui || Boolean(document.querySelector('dialog[open], .fantome'));
    if (!modifiable || enRetard) return;
    const hauteur = scrollY;
    enActualisation = true;
    suivreAdresse().catch(panne).finally(() => {
      enActualisation = false;
      scrollTo(0, hauteur);
    });
  }

  window.addEventListener('scroll', () => { if (nettoyer) hauteurs.set(rang, scrollY); }, { passive: true });
  history.scrollRestoration = 'manual';
  window.addEventListener('hashchange', () => suivreAdresse().catch(panne));
  document.addEventListener('click', (evenement) => { // « Retour » : l'écran d'avant s'il est dans l'app
    if (!evenement.target.closest('[data-retour]') || rang <= depart + 1) return;
    evenement.preventDefault();
    history.back();
  });
  document.addEventListener('close', () => { if (enRetard) setTimeout(actualiser); }, true); // cet évènement ne remonte pas
  document.addEventListener('pointerdown', () => { appui = true; }, true);
  for (const fin of ['pointerup', 'pointercancel']) {
    document.addEventListener(fin, () => setTimeout(() => { // le clic arrive un peu après
      appui = false;
      if (enRetard) actualiser();
    }, 100), true);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && aujourdhui() !== jourAffiche) actualiser(); // l'app est restée ouverte depuis hier
  });

  return {
    montrer,
    actualiser,
    demarrer: suivreAdresse,
    /** Exécute `fonction` à l'accueil : tout de suite si on y est, sinon à la prochaine visite. */
    auRepos(fonction) {
      if (location.hash.length < 2) fonction();
      else auPassage = fonction;
    },
  };
}
