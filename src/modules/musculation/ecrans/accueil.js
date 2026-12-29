import { remplirVignettes } from '../scene/vignettes.js';
import { brancherCompte, panneauCompte } from '../../../socle/compte.js';
import { reserveComplete } from '../../../socle/horsligne.js';
import { echapper } from '../../../socle/texte.js';
import { lireSeance } from '../services/seance.js';
import { dureeEstimee, ICONES, typo } from './commun.js';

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
            <b>${echapper(p.nom)}</b>
            <span>${n} exercices, <span class="bloc">environ ${dureeEstimee(p, donnees)}\u00a0min</span></span>
            ${p.effort ? `<span>${typo(echapper(`Effort ${p.effort}`))}</span>` : ''}
            ${enCours ? `<strong>En cours, ${Math.min(enCours.index + 1, n)} sur ${n}</strong>` : ''}
          </span>
          <canvas data-animation="${exercices[p.vignette ?? p.exercices[0].exercice].animation}" aria-hidden="true"></canvas>
        </a></li>`;
      }).join('')}
      </ul>
      <a class="vers-journal" href="#journal"><span class="texte"><b>Journal</b><span>Tes séances et ta progression</span></span>${ICONES.suivant}</a>
      <p class="reserve" hidden>Tout est enregistré sur cet appareil\u00a0: l’app marche sans réseau.</p>
      ${panneauCompte()}
    </main>`;
  reserveComplete().then(() => { racine.querySelector('.reserve')?.removeAttribute('hidden'); });
  const arreterCompte = brancherCompte(racine);
  const arreterVignettes = remplirVignettes(racine, animations, chargement, 1.12);
  return () => {
    arreterCompte();
    arreterVignettes();
  };
}
