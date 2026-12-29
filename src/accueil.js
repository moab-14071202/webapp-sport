import { lireSeance } from './modules/musculation/services/seance.js';
import { lienNutrition } from './modules/nutrition/ecrans/nutrition.js';
import { adapterSeance } from './modules/planification/ecrans/adapter.js';
import { carteSeance, nomSeance } from './modules/planification/ecrans/seance.js';
import { coursesAVenir } from './modules/planification/ecrans/objectifs.js';
import { carteActivite, editerActivite, lireRealise, seancesFaites } from './modules/planification/ecrans/realise.js';
import { carteFeu, clicFeu, lireFeu } from './modules/sante/ecrans/feu.js';
import { quandModifie } from './socle/suivi.js';
import { blocDuJour, ecrireChrono, rebours, trier } from './modules/planification/services/planning.js';
import { brancherCompte, panneauCompte } from './socle/compte.js';
import { ajouterJours, aujourdhui, dateLongue, jourLong, majuscule } from './socle/dates.js';
import { activites, blocs, courses, journal, jours, mesures, ravitaillements, repas, ressentis, seancesPrevues, suivis } from './socle/donnees.js';
import { boutonGlucides, cleSeance, editerGlucides } from './socle/ravitaillement.js';
import { reserveComplete } from './socle/horsligne.js';
import { ICONES } from './socle/icones.js';
import { ENTRAINEMENT } from './socle/sports.js';
import { echapper } from './socle/texte.js';

/** Accueil : le feu du jour, la nutrition, la journée, celle de demain, la prochaine course et le compte. `programmes` : programmes complets ; `resumes` : [{ id, nom, duree }]. */
export function afficherAccueil(racine, { programmes, resumes }) {
  let realise;
  let feu;
  const journee = (jour, vide) => {
    const seances = trier(seancesPrevues.lire().filter((s) => s.jour === jour));
    const enPlus = realise.horsPlan.filter((a) => a.jour === jour);
    return seances.length || enPlus.length ? `<ul class="journee">${seances.map((s) => {
      const programme = resumes.some((p) => p.id === s.programme);
      const sansActivite = s.sport !== 'repos' && ['faite', 'partielle'].includes(realise.seances.get(s.id).statut) && !realise.seances.get(s.id).activites.length;
      const adaptable = jour === feu.jour && ['orange', 'rouge'].includes(feu.couleur) && s.sport !== 'repos' && realise.seances.get(s.id).statut === 'prevue';
      return `<li class="carte" style="--sport: var(--${s.sport})">${carteSeance(s, resumes, { complete: true, lien: realise.seances.get(s.id) })}${realise.seances.get(s.id).activites.map((a) => `<button type="button" class="ouvrir" data-activite="${echapper(a.id)}">Voir l’activité${ICONES.suivant}</button>${boutonGlucides(a.id)}`).join('')}${sansActivite ? boutonGlucides(cleSeance(s.id)) : ''}${adaptable ? `<button type="button" class="ouvrir" data-adapter="${s.id}">Alléger ou décaler${ICONES.suivant}</button>` : ''}${programme ? `<a class="ouvrir" href="#${s.programme}">Ouvrir le programme${ICONES.suivant}</a>` : ''}</li>`;
    }).join('')}${enPlus.map((a) => (ENTRAINEMENT.includes(a.sport)
      ? `<li class="carte" style="--sport: var(--${a.sport})">${carteActivite(a)}${boutonGlucides(a.id)}</li>` : `<li>${carteActivite(a)}</li>`)).join('')}</ul>` : `<p>${vide}</p>`;
  };

  function dessiner() {
    const ce = aujourdhui();
    realise = lireRealise();
    feu = lireFeu();
    const demain = ajouterJours(ce, 1);
    const actuel = blocDuJour(blocs.lire(), ce);
    const jour = jours.trouver({ jour: ce });
    const course = coursesAVenir()[0];
    const enCours = programmes.map((p) => [p, lireSeance(p)]).filter(([, etat]) => etat);
    const situation = [
      actuel && `${echapper(actuel.bloc.nom)}, semaine ${actuel.semaine} sur ${actuel.sur}`,
      jour?.lieu && echapper(jour.lieu), jour?.train && 'Train', jour?.note && echapper(jour.note),
    ].filter(Boolean).join(' · ');
    racine.innerHTML = `
      <main class="page accueil">
        <header>
          <h1 tabindex="-1">${majuscule(jourLong(ce))}</h1>
          ${situation ? `<p>${situation}</p>` : ''}
        </header>
        ${enCours.map(([p, etat]) => `
        <a class="vers-journal" href="#${p.id}/seance"><span class="texte"><b>${echapper(p.nom)} en cours</b>
          <span>Reprendre à l’exercice ${Math.min(etat.index + 1, p.exercices.length)} sur ${p.exercices.length}</span></span>${ICONES.suivant}</a>`).join('')}
        ${carteFeu(feu, { lien: true })}
        ${lienNutrition(ce, seancesFaites(realise))}
        <div class="colonnes">
          <section><h2>Aujourd’hui</h2>${journee(ce, 'Rien de prévu.')}</section>
          <section><h2>Demain</h2>${journee(demain, 'Rien de prévu.')}</section>
          <section class="prochaine"><h2>Prochaine course</h2>${course ? `
            <a href="#objectifs"><strong>${rebours(ce, course.jour)}</strong><b>${echapper(course.nom)}</b>
              <span>${dateLongue(course.jour)}</span>${course.objectif ? `<span>Objectif ${ecrireChrono(course.objectif)}</span>` : ''}</a>`
              : '<p><a class="lien" href="#objectifs">Ajouter une course</a></p>'}</section>
        </div>
        <p class="reserve" hidden>Tout est enregistré sur cet appareil\u00a0: l’app marche sans réseau.</p>
        ${panneauCompte()}
      </main>`;
    reserveComplete().then(() => { racine.querySelector('.reserve')?.removeAttribute('hidden'); });
    return brancherCompte(racine);
  }

  const surClic = ({ target }) => {
    const bouton = target.closest('button');
    if (clicFeu(bouton)) return;
    const { activite, adapter, glucides } = bouton?.dataset ?? {};
    if (adapter) adapterSeance(seancesPrevues.trouver({ id: adapter }), resumes, feu.couleur);
    if (glucides) editerGlucides(glucides);
    if (activite) editerActivite(activite, (s) => nomSeance(s, resumes));
  };
  let arreterCompte = dessiner();
  racine.addEventListener('click', surClic);
  const arreterSuivi = quandModifie([seancesPrevues, jours, blocs, courses, activites, suivis, journal, mesures, ressentis, repas, ravitaillements], () => { // par exemple « Annuler », juste après un départ du calendrier
    arreterCompte();
    arreterCompte = dessiner();
  });
  return () => {
    racine.removeEventListener('click', surClic);
    arreterSuivi();
    arreterCompte();
  };
}
