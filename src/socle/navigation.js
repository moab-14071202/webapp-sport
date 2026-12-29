import { signalerAccueil } from './horsligne.js';
import { aujourdhui } from './dates.js';
import { ICONES } from './icones.js';

const ONGLETS = [['', 'Accueil', 'accueil'], ['calendrier', 'Calendrier', 'calendrier'], ['analyse', 'Analyse', 'analyse'], ['objectifs', 'Objectifs', 'objectifs'], ['muscu', 'Muscu', 'muscu']];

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

  const onglets = document.createElement('nav');
  onglets.className = 'onglets';
  onglets.hidden = true;
  onglets.setAttribute('aria-label', 'Écrans');
  onglets.innerHTML = ONGLETS.map(([adresse, nom, icone]) => `<a href="#${adresse}" data-onglet="${adresse}">${ICONES[icone]}<span>${nom}</span></a>`).join('');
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
    if (location.hash.slice(1) !== adresse) history.replaceState(null, '', `#${adresse}`);
    onglets.hidden = onglet === undefined;
    document.body.classList.toggle('avec-onglets', onglet !== undefined);
    for (const lien of onglets.children) {
      if (lien.dataset.onglet === onglet) lien.setAttribute('aria-current', 'page');
      else lien.removeAttribute('aria-current');
    }
    jourAffiche = aujourdhui();
    nettoyer = afficher(charge) ?? (() => {});
    modifiable = !fixe;
    if (!adresse) auPassage?.();
    signalerAccueil(!adresse);
    if (enActualisation) return;
    scrollTo(0, 0);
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

  window.addEventListener('hashchange', () => suivreAdresse().catch(panne));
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
