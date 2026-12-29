import { signalerAccueil } from '../../socle/horsligne.js';
import { lireJournal, lireSerie, noterSerie } from '../../socle/journal.js';
import { lireReglages } from '../../socle/reglages.js';
import { lireReserve } from '../../socle/reserve.js';
import { afficherAccueil } from './ecrans/accueil.js';
import { afficherExercice } from './ecrans/exercice.js';
import { afficherFin } from './ecrans/fin.js';
import { afficherJournal, afficherProgression } from './ecrans/journal.js';
import { afficherProgramme } from './ecrans/programme.js';
import { chargerPersonnage, PERSONNAGES } from './mannequin/personnage.js';
import { programmesUtilisables } from './services/programmes.js';
import { chargeProposee, derniereFois } from './services/progression.js';
import { enregistrerSeance, estFini, lireSeance } from './services/seance.js';

/** Personnage choisi lors de la dernière visite, Maya la première fois. */
function personnageActuel() {
  const { personnage } = lireReglages();
  return chargerPersonnage(PERSONNAGES[personnage] ? personnage : 'maya');
}

/** Ouvre le module et suit l'adresse. */
export async function ouvrirMusculation(racine) {
  personnageActuel().catch(() => {}); // commence en même temps que les données
  const reponse = await fetch(`${import.meta.env.BASE_URL}exercises.json`);
  if (!reponse.ok) throw new Error(`exercises.json : ${reponse.status}`);
  const catalogue = await reponse.json();
  let donnees = null;
  let nettoyer = null;
  let demande = 0;
  let modifiable = false; // vrai hors d'un exercice : écrans qu'on peut redessiner sans gêner
  let enActualisation = false;
  let auPassage = null; // à faire au prochain accueil

  const panne = (erreur) => {
    console.error(erreur);
    racine.innerHTML = '<p class="panne">Les exercices n’ont pas pu être chargés. Vérifie ta connexion internet, puis recharge la page.</p>';
  };
  const lireDonnees = () => { donnees = { ...catalogue, programmes: programmesUtilisables(lireReserve().programmes, catalogue) }; };

  /** Remplace l'écran. Un écran 3D attend le personnage ; si on est parti entre-temps, il ne s'ouvre pas. */
  async function montrer(titre, adresse, afficher, attente) {
    const numero = ++demande;
    const premier = !nettoyer;
    const personnage = await attente;
    if (numero !== demande) return;
    nettoyer?.();
    document.title = titre ? `${titre} · Muscu 3D` : 'Muscu 3D';
    if (location.hash.slice(1) !== adresse) history.replaceState(null, '', `#${adresse}`);
    nettoyer = afficher(personnage);
    modifiable = !adresse.includes('/') || adresse.startsWith('journal/');
    if (!adresse) auPassage?.();
    signalerAccueil(!adresse);
    if (enActualisation) return;
    scrollTo(0, 0);
    if (!premier) racine.querySelector('h1')?.focus({ preventScroll: true }); // annonce le nouvel écran
  }

  const accueil = () => montrer('', '', () => afficherAccueil(racine, { donnees, chargement: personnageActuel() }));

  const ouvrirProgramme = (programme) => montrer(programme.nom, programme.id, () => afficherProgramme(racine, {
    donnees,
    programme,
    chargement: personnageActuel(),
    ouvrirSeance: () => { location.hash = `${programme.id}/seance`; },
  }));

  function ouvrirExercice(programme, index, seance) {
    const prescription = programme.exercices[index];
    if (!prescription) return;
    const exercice = donnees.exercices[prescription.exercice];
    return montrer(exercice.nom, `${programme.id}/${seance ? 'seance' : index + 1}`, (personnage) => afficherExercice(racine, {
      programme,
      prescription,
      exercice,
      animation: donnees.animations[exercice.animation],
      personnage,
      index,
      seance,
      suivi: !seance && lireJournal().some((s) => s.exercice === prescription.exercice),
      voisin: seance ? (pas) => seance.aller(index + pas) : (pas) => ouvrirExercice(programme, index + pas),
    }), personnageActuel());
  }

  /** Mode séance : l'état est enregistré à chaque pas, pour reprendre où on s'est arrêté. */
  function ouvrirSeance(programme, repos = false) {
    const etat = lireSeance(programme);
    if (!etat) return ouvrirProgramme(programme);
    const n = programme.exercices.length;
    const aller = (index, avecRepos = false) => {
      if (index < 0) return;
      enregistrerSeance(programme, { ...lireSeance(programme) ?? etat, index: Math.min(index, n) });
      ouvrirSeance(programme, avecRepos);
    };
    const { index } = etat;
    if (index >= n) {
      return montrer('Fin de séance', `${programme.id}/seance`, () => afficherFin(racine, { donnees, programme, etat, reprendre: aller }));
    }
    const suivant = () => {
      const e = lireSeance(programme) ?? etat;
      const i = programme.exercices.findIndex((_, k) => k > index && !estFini(e, programme, k));
      return i < 0 ? n : i;
    };
    const apres = programme.exercices[suivant()];
    const { exercice, repetitions, distance = null } = programme.exercices[index];
    const { debut } = etat;
    const repere = (serie) => ({ debut, position: index + 1, serie });
    const derniere = derniereFois(lireJournal(), { exercice, programme: programme.id, debut });
    return ouvrirExercice(programme, index, {
      repos,
      faites: etat.faites[index],
      cote: etat.cotes[index],
      finis: programme.exercices.map((_, k) => estFini(etat, programme, k)),
      apres: apres && donnees.exercices[apres.exercice].nom,
      noter(faites, cote) {
        const e = lireSeance(programme) ?? etat;
        enregistrerSeance(programme, { ...e, faites: e.faites.map((f, k) => (k === index ? faites : f)), cotes: { ...e.cotes, [index]: cote } });
      },
      derniere,
      /** Série déjà notée, ou undefined. */
      relire: (serie) => lireSerie(repere(serie)),
      /** Valeurs à proposer pour une série : la charge de la dernière fois, les répétitions prévues. */
      proposer(serie) {
        const duJour = lireJournal().filter((s) => s.debut === debut && s.position === index + 1);
        return { charge: chargeProposee(serie, duJour, derniere), repetitions, effort: null };
      },
      /** Note une série dans le journal. */
      consigner: (serie, valeurs) => noterSerie({ ...repere(serie), programme: programme.id, exercice, distance, ...valeurs }),
      aller,
      /** Exercice suivant à faire, précédé d'un repos, ou bilan. */
      avancer: () => aller(suivant(), true),
    });
  }

  const ouvrirJournal = (exercice) => (exercice
    ? montrer(donnees.exercices[exercice]?.nom ?? 'Progression', `journal/${encodeURIComponent(exercice)}`, () => afficherProgression(racine, { donnees, exercice }))
    : montrer('Journal', 'journal', () => afficherJournal(racine, { donnees })));

  /** Adresses : # (accueil), #seance-a (programme), #seance-a/3 (exercice), #seance-a/seance (mode séance), #journal, #journal/presse. */
  function ouvrirAdresse() {
    const [id, partie] = location.hash.slice(1).split('/');
    if (id === 'journal') return ouvrirJournal(partie && decodeURIComponent(partie));
    const programme = donnees.programmes.find((p) => p.id === id);
    if (!programme) return accueil();
    if (partie === 'seance') return ouvrirSeance(programme);
    return programme.exercices[partie - 1] ? ouvrirExercice(programme, partie - 1) : ouvrirProgramme(programme);
  }
  window.addEventListener('hashchange', () => {
    lireDonnees();
    ouvrirAdresse().catch(panne);
  });
  lireDonnees();
  await ouvrirAdresse();

  return {
    /** Redessine l'écran avec les données reçues, sauf pendant un exercice : elles serviront à l'écran suivant. */
    actualiser() {
      if (!modifiable) return;
      const hauteur = scrollY;
      enActualisation = true;
      lireDonnees();
      ouvrirAdresse().catch(panne).finally(() => {
        enActualisation = false;
        scrollTo(0, hauteur);
      });
    },
    /** Exécute `fonction` à l'accueil : tout de suite si on y est, sinon à la prochaine visite. */
    auRepos(fonction) {
      if (location.hash.length < 2) fonction();
      else auPassage = fonction;
    },
  };
}
