import { ajouterJours, aujourdhui, ecart, jourLong } from '../../../socle/dates.js';
import { etincelle, rangee } from '../../../socle/dessin.js';
import { seancesPrevues } from '../../../socle/donnees.js';
import { lireJournal } from '../../../socle/journal.js';
import { echapper } from '../../../socle/texte.js';
import { remplirVignettes } from '../scene/vignettes.js';
import { progression } from '../services/progression.js';
import { lireSeance } from '../services/seance.js';
import { dureeEstimee, ICONES, nombre, typo } from './commun.js';

const HORIZON = 14; // jours où chercher la prochaine séance
const SUIVIS = 6; // exercices montrés

/** Séance à mettre en avant : celle en cours, sinon la prochaine du calendrier. { programme, quand, lien, action }, ou null. */
function aLaUne(programmes) {
  const enCours = programmes.find(lireSeance);
  if (enCours) {
    const n = enCours.exercices.length;
    return { programme: enCours, quand: `En cours, exercice ${Math.min(lireSeance(enCours).index + 1, n)} sur ${n}`, lien: `#${enCours.id}/seance`, action: 'Reprendre la séance' };
  }
  const ce = aujourdhui();
  const seance = seancesPrevues.lire()
    .filter((s) => s.jour >= ce && s.jour <= ajouterJours(ce, HORIZON) && s.statut !== 'faite' && programmes.some((p) => p.id === s.programme))
    .sort((a, b) => a.jour.localeCompare(b.jour))[0];
  if (!seance) return null;
  const programme = programmes.find((p) => p.id === seance.programme);
  return { programme, quand: `Prévue ${{ 0: 'aujourd’hui', 1: 'demain' }[ecart(ce, seance.jour)] ?? jourLong(seance.jour)}`, lien: `#${programme.id}`, action: 'Voir la séance' };
}

/** Musculation : la prochaine séance, les programmes et l'évolution des exercices récents. */
export function afficherProgrammes(racine, { donnees, chargement }) {
  const { programmes, exercices, animations } = donnees;
  const journal = lireJournal();
  const derniers = new Map(journal.map((s) => [s.exercice, s])); // dernière série de chaque exercice
  const recents = [...derniers.values()].sort((a, b) => b.debut - a.debut || a.position - b.position)
    .map(({ exercice: id }) => ({ id, suivi: exercices[id] && progression(journal, id) })).filter(({ suivi }) => suivi).slice(0, SUIVIS);
  const resume = (p) => `${p.exercices.length} exercices, ${dureeEstimee(p, donnees)}\u00a0min`;
  const image = (p) => exercices[p.vignette ?? p.exercices[0].exercice].animation;
  const une = aLaUne(programmes);
  racine.innerHTML = `
    <main class="page muscu">
      <h1 tabindex="-1">Muscu</h1>
      ${une ? `<section class="affiche"><div><p class="doux">${une.quand}</p><h2>${echapper(une.programme.nom)}</h2>
        <p class="doux">${resume(une.programme)}${une.programme.effort ? `, effort ${typo(echapper(une.programme.effort))}` : ''}</p></div>
        <canvas data-animation="${image(une.programme)}" aria-hidden="true"></canvas>
        <a class="principal" href="${une.lien}">${une.action}</a></section>` : ''}
      <div class="duo">
        <section class="bloc"><div class="titre"><h2>Programmes</h2></div><div class="rangees">${programmes.map((p) => rangee({
          tete: `<canvas class="vignette" data-animation="${image(p)}" aria-hidden="true"></canvas>`, titre: echapper(p.nom), detail: resume(p), href: `#${p.id}`,
        })).join('')}</div></section>
        <section class="bloc"><div class="titre"><h2>Tes progrès</h2>${recents.length ? '<a class="lien" href="#journal">Journal</a>' : ''}</div>
          ${recents.length ? `<div class="rangees">${recents.map(({ id, suivi: { points, unite } }) => rangee({
            titre: echapper(exercices[id].nom), detail: `${points.length} séance${points.length > 1 ? 's' : ''}`, href: `#journal/${encodeURIComponent(id)}`,
            droite: `${etincelle(points.map((p) => p.valeur))}<span class="droite"><span class="chiffre">${nombre(points.at(-1).valeur)}\u00a0${unite}</span></span>`,
          })).join('')}</div>` : `<p class="doux">Tes charges apparaîtront ici après ta première séance.</p><a class="lien" href="#journal">Journal${ICONES.suivant}</a>`}</section>
      </div>
    </main>`;
  return remplirVignettes(racine, animations, chargement, 1.12);
}
