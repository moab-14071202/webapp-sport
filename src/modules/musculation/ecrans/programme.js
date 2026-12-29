import { echapper } from '../../../socle/texte.js';
import { remplirVignettes } from '../scene/vignettes.js';
import { preparerSon } from '../services/bip.js';
import { commencerSeance, estFini, lireSeance } from '../services/seance.js';
import { choixRepos, doseCourte, dureeEstimee, enregistrerRepos, ICONES, lireRepos, marquer, typo } from './commun.js';

/** Page d'un programme : ses exercices, son repos et le départ de la séance. */
export function afficherProgramme(racine, { donnees, programme, chargement, ouvrirSeance }) {
  const { exercices, animations } = donnees;
  const enCours = lireSeance(programme);
  const n = programme.exercices.length;
  const resume = () => `${n} exercices, environ ${dureeEstimee(programme, donnees)}\u00a0min`;
  racine.innerHTML = `
    <main class="page programme">
      <header>
        <a class="retour" href="#muscu">${ICONES.precedent}Programmes</a>
        <h1 tabindex="-1">${echapper(programme.nom)}</h1>
        <p class="resume">${resume()}</p>
        ${programme.effort ? `<p>${typo(echapper(`Effort ${programme.effort}`))}</p>` : ''}
        ${choixRepos(lireRepos(programme))}
        <div class="depart">
          ${enCours ? `
          <button type="button" class="principal" data-depart="reprendre">Reprendre à l’exercice ${Math.min(enCours.index + 1, n)}</button>
          <button type="button" class="secondaire" data-depart="nouvelle">Recommencer du début</button>`
          : '<button type="button" class="principal" data-depart="nouvelle">Démarrer la séance</button>'}
        </div>
      </header>
      <ol class="liste">${programme.exercices.map((p, i) => `
        <li><a href="#${programme.id}/${i + 1}">
          <canvas data-animation="${exercices[p.exercice].animation}" aria-hidden="true"></canvas>
          <span class="texte"><b>${exercices[p.exercice].nom}</b><span class="dose">${doseCourte(p)}</span>${enCours && estFini(enCours, programme, i) ? '<strong>Fait</strong>' : ''}</span>
          ${ICONES.suivant}
        </a></li>`).join('')}
      </ol>
    </main>`;

  function surClic(evenement) {
    const { repos, depart } = evenement.target.closest('button')?.dataset ?? {};
    if (repos) {
      enregistrerRepos(programme, Number(repos));
      marquer(racine, 'repos', repos);
      racine.querySelector('.resume').textContent = resume();
    } else if (depart) {
      preparerSon(); // le navigateur n'autorise le son qu'après un appui
      if (depart === 'nouvelle') commencerSeance(programme);
      ouvrirSeance();
    }
  }
  racine.addEventListener('click', surClic);
  const arreterVignettes = remplirVignettes(racine, animations, chargement);
  return () => {
    arreterVignettes();
    racine.removeEventListener('click', surClic);
  };
}
