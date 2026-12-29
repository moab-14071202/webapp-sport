import { lireJournal, lireSerie, noterSerie } from '../../socle/journal.js';
import { lireReglages } from '../../socle/reglages.js';
import { lireReserve } from '../../socle/reserve.js';
import { doseCourte, dureeEstimee } from './ecrans/commun.js';
import { afficherExercice } from './ecrans/exercice.js';
import { afficherFin } from './ecrans/fin.js';
import { afficherJournal, afficherProgression } from './ecrans/journal.js';
import { afficherProgramme } from './ecrans/programme.js';
import { afficherProgrammes } from './ecrans/programmes.js';
import { chargerPersonnage, PERSONNAGES } from './mannequin/personnage.js';
import { programmesUtilisables } from './services/programmes.js';
import { chargeProposee, derniereFois } from './services/progression.js';
import { enregistrerSeance, estFini, lireSeance } from './services/seance.js';

/** Personnage choisi lors de la dernière visite, Maya la première fois. */
function personnageActuel() {
  const { personnage } = lireReglages();
  return chargerPersonnage(PERSONNAGES[personnage] ? personnage : 'maya');
}

/** Module de musculation : programmes, exercices animés, mode séance et journal. */
export async function creerMusculation(racine, { montrer }) {
  personnageActuel().catch(() => {}); // commence en même temps que les données
  const reponse = await fetch(`${import.meta.env.BASE_URL}exercises.json`);
  if (!reponse.ok) throw new Error(`exercises.json : ${reponse.status}`);
  const catalogue = await reponse.json();
  let donnees = null;
  let derniereNotee = null; // place, dans le journal, de la série qui vient d'être faite : son effort se note pendant le repos
  const relire = () => { donnees = { ...catalogue, programmes: programmesUtilisables(lireReserve().programmes, catalogue) }; };
  relire();

  /** Effort de la série qui vient d'être faite : { valeur, noter(effort) }, ou null. */
  const effortRecent = () => {
    const serie = derniereNotee && lireSerie(derniereNotee);
    return serie ? { valeur: serie.effort, noter: (effort) => noterSerie({ ...serie, effort }) } : null;
  };

  const ouvrirProgrammes = () => montrer({
    titre: 'Musculation', adresse: 'muscu', onglet: 'muscu', afficher: () => afficherProgrammes(racine, { donnees, chargement: personnageActuel() }),
  });

  const ouvrirProgramme = (programme) => montrer({
    titre: programme.nom,
    adresse: programme.id,
    onglet: 'muscu',
    afficher: () => afficherProgramme(racine, {
      donnees,
      programme,
      chargement: personnageActuel(),
      ouvrirSeance: () => { location.hash = `${programme.id}/seance`; },
    }),
  });

  function ouvrirExercice(programme, index, seance) {
    const prescription = programme.exercices[index];
    if (!prescription) return;
    const exercice = donnees.exercices[prescription.exercice];
    return montrer({
      titre: exercice.nom,
      adresse: `${programme.id}/${seance ? 'seance' : index + 1}`,
      fixe: true,
      attente: personnageActuel(),
      afficher: (personnage) => afficherExercice(racine, {
        programme,
        prescription,
        exercice,
        animation: donnees.animations[exercice.animation],
        personnage,
        index,
        seance,
        suivi: !seance && lireJournal().some((s) => s.exercice === prescription.exercice),
        voisin: seance ? (pas) => seance.aller(index + pas) : (pas) => ouvrirExercice(programme, index + pas),
      }),
    });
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
      return montrer({ titre: 'Fin de séance', adresse: `${programme.id}/seance`, fixe: true, afficher: () => afficherFin(racine, { donnees, programme, etat, effort: effortRecent(), reprendre: aller }) });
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
      consigner(serie, valeurs) {
        if (!lireSerie(repere(serie))) derniereNotee = valeurs.duree ? null : repere(serie); // une correction ne compte pas
        noterSerie({ ...repere(serie), programme: programme.id, exercice, distance, ...valeurs });
      },
      effortRecent,
      aller,
      /** Exercice suivant à faire, précédé d'un repos, ou bilan. */
      avancer: () => aller(suivant(), true),
    });
  }

  const ouvrirJournal = (exercice) => montrer(exercice ? {
    titre: donnees.exercices[exercice]?.nom ?? 'Progression',
    adresse: `journal/${encodeURIComponent(exercice)}`,
    onglet: 'muscu',
    afficher: () => afficherProgression(racine, { donnees, exercice }),
  } : { titre: 'Journal', adresse: 'journal', onglet: 'muscu', afficher: () => afficherJournal(racine, { donnees }) });

  return {
    /** Reprend les programmes de la réserve, après une synchronisation. */
    relire,
    programmes: () => donnees.programmes,
    /** Ce qu'il faut pour prévoir une séance et la dessiner : [{ id, nom, duree, exercices }], durée en minutes. */
    resumes: () => donnees.programmes.map((p) => ({
      id: p.id,
      nom: p.nom,
      duree: dureeEstimee(p, donnees),
      exercices: p.exercices.map((e) => ({ nom: donnees.exercices[e.exercice].nom, dose: doseCourte(e).replace(/<\/?b>/g, ''), series: e.series, repetitions: e.repetitions })),
    })),
    /**
     * Ouvre l'écran de l'adresse, ou renvoie undefined si elle n'est pas au module.
     * Adresses : #muscu, #seance-a (programme), #seance-a/3 (exercice), #seance-a/seance (mode séance), #journal, #journal/presse.
     */
    ouvrir([id, partie]) {
      if (id === 'muscu') return ouvrirProgrammes();
      if (id === 'journal') return ouvrirJournal(partie);
      const programme = donnees.programmes.find((p) => p.id === id);
      if (!programme) return undefined;
      if (partie === 'seance') return ouvrirSeance(programme);
      return programme.exercices[partie - 1] ? ouvrirExercice(programme, partie - 1) : ouvrirProgramme(programme);
    },
  };
}
