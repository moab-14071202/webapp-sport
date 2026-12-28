import { remplirVignettes } from '../scene/vignettes.js';
import { reserveComplete } from '../services/horsligne.js';
import { lireSeance } from '../services/seance.js';
import { dureeEstimee, typo } from './commun.js';

/** Accueil : les programmes. */
export function afficherAccueil(racine, { donnees, chargement }) {
  const { programmes, exercices, animations } = donnees;
  racine.innerHTML = `
    <main class="page accueil">
      <header>
        <h1 tabindex="-1">Muscu 3D</h1>
        <p>Choisis ta séance.</p>
      </header>
      <ul class="programmes">${programmes.map((p) => {
        const enCours = lireSeance(p);
        const n = p.exercices.length;
        return `
        <li><a href="#${p.id}">
          <span class="texte">
            <b>${p.nom}</b>
            <span>${n} exercices, <span class="bloc">environ ${dureeEstimee(p, donnees)}\u00a0min</span></span>
            ${p.effort ? `<span>${typo(`Effort ${p.effort}`)}</span>` : ''}
            ${enCours ? `<strong>En cours, ${Math.min(enCours.index + 1, n)} sur ${n}</strong>` : ''}
          </span>
          <canvas data-animation="${exercices[p.vignette ?? p.exercices[0].exercice].animation}" aria-hidden="true"></canvas>
        </a></li>`;
      }).join('')}
      </ul>
      <p class="reserve" hidden>Tout est enregistré sur cet appareil\u00a0: l’app marche sans connexion.</p>
    </main>`;
  reserveComplete().then(() => { racine.querySelector('.reserve')?.removeAttribute('hidden'); });
  return remplirVignettes(racine, animations, chargement, 1.12);
}
