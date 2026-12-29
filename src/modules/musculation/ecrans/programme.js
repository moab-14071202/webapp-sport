import { rangee, retour } from '../../../socle/dessin.js';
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
  const chiffres = [['Exercices', n], ['Séries', programme.exercices.reduce((t, e) => t + e.series, 0)], ['Durée', '<span class="duree"></span>'], ['Effort', programme.effort && typo(echapper(programme.effort)).replace(/ ?sur 10$/, '')]].filter(([, valeur]) => valeur);
  const ecrireDuree = () => { racine.querySelector('.duree').textContent = `${dureeEstimee(programme, donnees)}\u00a0min`; };
  racine.innerHTML = `
    <main class="page programme">
      <div class="barre-retour">${retour('#muscu', 'Retour')}</div>
      <div class="duo"><div>
        <h1 tabindex="-1">${echapper(programme.nom)}</h1>
        <dl class="mesures">${chiffres.map(([nom, valeur]) => `<div><dt>${nom}</dt><dd>${valeur}</dd></div>`).join('')}</dl>
        <ol class="rangees">${programme.exercices.map((p, i) => `<li>${rangee({
          tete: `<canvas class="vignette" data-animation="${exercices[p.exercice].animation}" aria-hidden="true"></canvas>`, titre: exercices[p.exercice].nom, detail: doseCourte(p), href: `#${programme.id}/${i + 1}`,
          droite: enCours && estFini(enCours, programme, i) ? `<span class="statut faite">${ICONES.faite}Fait</span>` : ICONES.suivant,
        })}</li>`).join('')}</ol>
      </div><div class="depart">
        ${choixRepos(lireRepos(programme))}
        <div class="gestes tenir">
          ${enCours ? `
          <button type="button" class="principal" data-depart="reprendre">Reprendre à l’exercice ${Math.min(enCours.index + 1, n)}</button>
          <button type="button" class="lien" data-depart="nouvelle">Recommencer du début</button>`
          : '<button type="button" class="principal" data-depart="nouvelle">Démarrer la séance</button>'}
        </div>
      </div></div>
    </main>`;
  ecrireDuree();

  function surClic(evenement) {
    const { repos, depart } = evenement.target.closest('button')?.dataset ?? {};
    if (repos) {
      enregistrerRepos(programme, Number(repos));
      marquer(racine, 'repos', repos);
      ecrireDuree();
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
