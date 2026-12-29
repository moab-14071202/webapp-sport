import { lireSeance } from './modules/musculation/services/seance.js';
import { rangeeNutrition } from './modules/nutrition/ecrans/nutrition.js';
import { adapterSeance } from './modules/planification/ecrans/adapter.js';
import { coursesAVenir } from './modules/planification/ecrans/objectifs.js';
import { lireRealise, seancesFaites } from './modules/planification/ecrans/realise.js';
import { avertirLieu, dessinSeance, resumeSeance, titreSeance } from './modules/planification/ecrans/seance.js';
import { ecrireBilan, faireBilan, legendeSports } from './modules/planification/ecrans/semaine.js';
import { blocDuJour, ecrireChrono, trier } from './modules/planification/services/planning.js';
import { semainesPreparation } from './modules/planification/services/preparation.js';
import { resumeActivite } from './modules/planification/services/rapprochement.js';
import { bandeauFeu, clicFeu, lireFeu } from './modules/sante/ecrans/feu.js';
import { ajouterJours, aujourdhui, dateLongue, ecart, jourCourt, jourLong, joursDepuis, lundi, majuscule } from './socle/dates.js';
import { embleme, rangee } from './socle/dessin.js';
import { activites, blocs, courses, journal, jours, mesures, ravitaillements, repas, ressentis, seancesPrevues, suivis } from './socle/donnees.js';
import { etatGarmin, panneGarmin, surGarmin } from './socle/garmin.js';
import { icone, ICONES } from './socle/icones.js';
import { editerGlucides, lireGlucides, rangeeGlucides } from './socle/ravitaillement.js';
import { ecrireDuree, nomSport, SPORTS } from './socle/sports.js';
import { quandModifie } from './socle/suivi.js';
import { echapper } from './socle/texte.js';

const HORIZON = 14; // jours où l'on cherche la prochaine séance
const HAUTE = 90; // min : une semaine légère ne remplit pas toute la hauteur

/** « Aujourd'hui », « Demain », ou le jour. */
const quand = (jour, ce) => ({ 0: 'Aujourd’hui', 1: 'Demain' })[ecart(ce, jour)] ?? majuscule(jourLong(jour));

/** Accueil : comment je vais, ma prochaine séance, ma semaine, ma préparation. `programmes` : programmes complets ; `resumes` : [{ id, nom, duree, exercices }]. */
export function afficherAccueil(racine, { programmes, resumes }) {
  let feu;

  const ligne = (seance, lien, titre) => rangee({
    tete: embleme(seance.sport), href: `#seance/${seance.id}`,
    titre: `${titre ? `${titre}, ` : ''}${echapper(titreSeance(seance, resumes))}`,
    detail: [SPORTS[seance.sport].nom, resumeSeance(seance, lien)].filter(Boolean).join(' · '),
    droite: dessinSeance(seance, resumes, { petit: true, classe: 'mini' }) || ICONES.suivant,
  });

  /** La séance à faire, en grand. */
  const vedette = (seance, lien, ce) => {
    const alerte = avertirLieu(seance);
    const adaptable = seance.jour === ce && ['orange', 'rouge'].includes(feu.couleur);
    const programme = resumes.find((p) => p.id === seance.programme);
    const dessin = dessinSeance(seance, resumes);
    return `
      <section class="bloc vedette" data-sport="${seance.sport}">
        <div class="qui">${embleme(seance.sport)}<span class="dit"><b>${quand(seance.jour, ce)}</b><span>${SPORTS[seance.sport].nom}${seance.lieu ? `, ${echapper(seance.lieu)}` : ''}</span></span></div>
        <h2>${echapper(titreSeance(seance, resumes))}</h2>
        <p class="doux">${resumeSeance(seance, lien) || (programme ? `${programme.exercices.length} exercices` : '')}</p>
        ${alerte ? `<p class="alerte">${ICONES.prudence}${echapper(alerte)}</p>` : ''}
        ${dessin ? `${dessin}<div class="socle"><span>${programme ? `${programme.exercices.reduce((t, e) => t + e.series, 0)} séries` : 'Départ'}</span><span>${seance.duree ? ecrireDuree(seance.duree) : ''}</span></div>` : ''}
        <a class="principal" href="#seance/${seance.id}">Voir la séance</a>
        ${adaptable ? `<button type="button" class="second" data-adapter="${seance.id}">Alléger ou décaler</button>` : ''}
      </section>`;
  };

  /** Une colonne par jour : plein pour le fait, clair pour le prévu. */
  function partieSemaine(ce, { seances: liens, horsPlan }) {
    const semaine = joursDepuis(lundi(ce), 7);
    const seances = trier(seancesPrevues.lire().filter((s) => semaine.includes(s.jour)));
    const bilan = faireBilan(seances, activites.lire().filter((a) => semaine.includes(a.jour)), liens);
    if (!bilan.sports.length) {
      return `<section class="bloc"><div class="titre"><h2>Ta semaine</h2></div><p class="doux">Rien de prévu pour l’instant.</p><a class="lien" href="#calendrier">Remplir ma semaine${ICONES.suivant}</a></section>`;
    }
    const parJour = semaine.map((jour) => [
      ...seances.filter((s) => s.jour === jour && s.sport !== 'repos').map((s) => {
        const lien = liens.get(s.id);
        const fait = ['faite', 'partielle'].includes(lien.statut);
        return { sport: s.sport, minutes: (fait && lien.duree) || s.duree || 30, fait, nom: titreSeance(s, resumes) };
      }),
      ...horsPlan.filter((a) => a.jour === jour && SPORTS[a.sport]).map((a) => ({ sport: a.sport, minutes: Math.round(a.duree / 60), fait: true, nom: a.nom ?? nomSport(a.sport) })),
    ]);
    const maxi = Math.max(HAUTE, ...parJour.map((l) => l.reduce((t, s) => t + s.minutes, 0)));
    return `
      <section class="bloc"><div class="titre"><h2>Ta semaine</h2><a class="total" href="#calendrier"><b class="chiffre">${ecrireBilan(bilan)}</b></a></div>
        <div class="colonnes7">${semaine.map((jour, i) => `<a href="#calendrier"${jour === ce ? ' class="ici"' : ''} aria-label="${jourLong(jour)}\u00a0: ${
          parJour[i].map((s) => `${echapper(s.nom)}, ${ecrireDuree(s.minutes)}${s.fait ? ', faite' : ''}`).join(' ; ') || 'repos'}"><span class="pile">${
          parJour[i].map((s) => `<i data-sport="${s.sport}"${s.fait ? ' class="fait"' : ''} style="--t:${(s.minutes / maxi * 5.8).toFixed(2)}rem"></i>`).join('') || '<i class="vide"></i>'}</span>${jourCourt(jour)[0].toUpperCase()}</a>`).join('')}</div>
        ${legendeSports(bilan)}</section>`;
  }

  /** La prochaine course, et le chemin semaine par semaine. */
  function partiePreparation(ce, liens) {
    const course = coursesAVenir()[0];
    if (!course) {
      return `<section class="bloc"><div class="titre"><h2>Ta préparation</h2></div><p class="doux">Ajoute ta prochaine course pour voir le chemin qui y mène.</p><a class="lien" href="#objectifs">Ajouter une course${ICONES.suivant}</a></section>`;
    }
    const additionner = (lignes) => {
      const total = new Map();
      for (const l of lignes) total.set(lundi(l.jour), (total.get(lundi(l.jour)) ?? 0) + (l.duree ?? 0));
      return total;
    };
    const toutes = seancesPrevues.lire().filter((s) => s.sport !== 'repos');
    const sansMontre = toutes.filter((s) => liens.get(s.id).statut === 'faite' && !liens.get(s.id).activites.length);
    const passees = courses.lire().filter((c) => c.jour < ce).map((c) => c.jour).sort();
    const { blocs: siens, semaines } = semainesPreparation({
      course: course.jour, blocs: blocs.lire(), precedente: passees.at(-1), jour: ce, prevues: additionner(toutes),
      faites: additionner([...activites.lire().filter((a) => SPORTS[a.sport]).map((a) => ({ jour: a.jour, duree: Math.round(a.duree / 60) })), ...sansMontre]),
    });
    const maxi = Math.max(1, ...semaines.map((s) => s.minutes));
    const actuel = blocDuJour(blocs.lire(), ce);
    const n = ecart(ce, course.jour);
    return `
      <section class="bloc prepa"><div class="titre"><h2>${echapper(course.nom)}</h2><a class="lien" href="#objectifs">Objectifs</a></div>
        <div class="jours"><span class="chiffre">${n || 'Jour J'}</span><span class="doux">${n ? `jour${n > 1 ? 's' : ''}, ` : ''}le ${dateLongue(course.jour)}${course.objectif ? `<br>Objectif ${ecrireChrono(course.objectif)}` : ''}</span></div>
        ${semaines.length ? `<div class="frise" role="img" aria-label="Semaine ${semaines.filter((s) => s.etat !== 'reste').length} sur ${semaines.length} de ta préparation">${semaines
          .map((s, i) => `<i class="${s.etat}${s.debut && i ? ' debut' : ''}"${s.minutes ? ` style="--t:${Math.round(12 + s.minutes / maxi * 88)}%"` : ''}></i>`).join('')}${ICONES.objectifs}</div>` : ''}
        <p class="doux">${actuel ? `<b class="present">${echapper(actuel.bloc.nom)}, semaine ${actuel.semaine} sur ${actuel.sur}</b>${siens.length > 1 ? `, puis ${siens.filter((b) => b.debut > ce).slice(0, 2).map((b) => echapper(b.nom)).join(' et ') || 'la course'}` : ''}` : siens.length ? '' : '<a class="lien" href="#objectifs">Découper ma préparation en blocs</a>'}</p>
      </section>`;
  }

  function dessiner() {
    const ce = aujourdhui();
    const releve = lireRealise();
    feu = lireFeu();
    const { seances: liens, horsPlan } = releve;
    const demain = ajouterJours(ce, 1);
    const jour = jours.trouver({ jour: ce });
    const toutes = trier(seancesPrevues.lire());
    const duJour = (j) => toutes.filter((s) => s.jour === j);
    const prochaine = toutes.find((s) => s.jour >= ce && s.jour <= ajouterJours(ce, HORIZON) && s.sport !== 'repos' && liens.get(s.id).statut === 'prevue');
    const autres = duJour(ce).filter((s) => s !== prochaine);
    const suite = prochaine?.jour === ce ? duJour(demain) : [];
    const enCours = programmes.map((p) => [p, lireSeance(p)]).filter(([, etat]) => etat);
    const faites = seancesFaites(releve);
    // Glucides : les séances du jour, et celles d'hier où il en fallait et où rien n'est noté.
    const aNoter = faites.filter((s) => s.jour === ce || (s.jour === ajouterJours(ce, -1) && lireGlucides(s).objectif && !lireGlucides(s).note));
    const situation = [jour?.lieu && echapper(jour.lieu), jour?.train && 'train', jour?.note && echapper(jour.note)].filter(Boolean).join(', ');
    const panne = panneGarmin(etatGarmin().arret);
    racine.innerHTML = `
      <main class="accueil">
        ${bandeauFeu(feu, {
          resume: true,
          haut: `<div class="haut"><span>${majuscule(jourLong(ce))}${situation ? `<br>${situation}` : ''}</span><a class="rondbt telephone" href="#reglages" aria-label="Compte et réglages">${icone('profil', 28)}</a></div>`,
        })}
        <div class="feuille"><div class="cadre duo"><div>
          ${enCours.map(([p, etat]) => `<section class="bloc serre rangees">${rangee({
            tete: icone('lecture'), titre: `${echapper(p.nom)} en cours`, href: `#${p.id}/seance`, detail: `Reprendre à l’exercice ${Math.min(etat.index + 1, p.exercices.length)} sur ${p.exercices.length}`,
          })}</section>`).join('')}
          ${prochaine ? vedette(prochaine, liens.get(prochaine.id), ce)
            : `<section class="bloc vedette"><h2>Rien de prévu</h2><p class="doux">Aucune séance dans les deux prochaines semaines.</p><a class="principal" href="#calendrier">Prévoir une séance</a></section>`}
          ${autres.length || horsPlan.some((a) => a.jour === ce) || suite.length ? `<section class="bloc serre rangees">
            ${autres.map((s) => ligne(s, liens.get(s.id), 'Aujourd’hui')).join('')}
            ${horsPlan.filter((a) => a.jour === ce).map((a) => rangee({
              tete: embleme(a.sport), titre: `Aujourd’hui, ${echapper(a.nom ?? nomSport(a.sport))}`, detail: resumeActivite(a), href: `#activite/${encodeURIComponent(a.id)}`,
            })).join('')}
            ${suite.map((s) => ligne(s, liens.get(s.id), 'Demain')).join('')}</section>` : ''}
        </div><div>
          ${partieSemaine(ce, releve)}
          ${partiePreparation(ce, liens)}
          <section class="bloc serre rangees">
            ${rangeeNutrition(ce, faites)}
            ${aNoter.map((s) => rangeeGlucides(s.cle, `Glucides, ${nomSport(s.sport).toLowerCase()} ${s.jour === ce ? 'd’aujourd’hui' : 'd’hier'}`)).join('')}
            ${panne ? rangee({ tete: icone('prudence'), titre: 'Import Garmin', detail: panne, href: '#reglages' }) : ''}
          </section>
        </div></div></div>
      </main>`;
  }

  const surClic = ({ target }) => {
    const bouton = target.closest('button');
    if (clicFeu(bouton)) return;
    const { adapter, glucides } = bouton?.dataset ?? {};
    if (adapter) adapterSeance(seancesPrevues.trouver({ id: adapter }), resumes, feu.couleur);
    if (glucides) editerGlucides(glucides);
  };
  dessiner();
  racine.addEventListener('click', surClic);
  // Par exemple « Annuler », juste après un départ du calendrier.
  const arrets = [quandModifie([seancesPrevues, jours, blocs, courses, activites, suivis, journal, mesures, ressentis, repas, ravitaillements], dessiner), surGarmin(dessiner)];
  return () => {
    racine.removeEventListener('click', surClic);
    for (const arreter of arrets) arreter();
  };
}
