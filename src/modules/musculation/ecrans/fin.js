import { lireJournal } from '../../../socle/journal.js';
import { echapper } from '../../../socle/texte.js';
import { aFaire, effacerSeance, estFini } from '../services/seance.js';
import { resumer } from '../services/progression.js';
import { doseCourte } from './commun.js';

/** Bilan de fin de séance. S'il reste des exercices, propose de les finir. */
export function afficherFin(racine, { donnees, programme, etat, reprendre }) {
  const restants = programme.exercices.map((_, i) => i).filter((i) => !estFini(etat, programme, i));
  const minutes = Math.max(1, Math.round((Date.now() - etat.debut) / 60000));
  if (!restants.length) effacerSeance(programme);
  const n = programme.exercices.length;
  const series = lireJournal().filter((s) => s.debut === etat.debut);
  const fait = (i) => series.filter((s) => s.position === i + 1);
  const faits = n - restants.length;
  racine.innerHTML = `
    <main class="page programme fin">
      <header>
        <h1 tabindex="-1">${restants.length ? 'Il te reste des séries' : 'Séance terminée'}</h1>
        <p>${echapper(programme.nom)}, ${faits} exercice${faits > 1 ? 's' : ''} sur ${n}${minutes < 240 ? `, ${minutes}\u00a0min` : ''}</p>
        <div class="depart">${restants.length ? `
          <button type="button" class="principal" data-fin="reprendre">Finir ce qui reste</button>
          <button type="button" class="secondaire" data-fin="quitter">Terminer la séance</button>` : `
          <button type="button" class="principal" data-fin="quitter">Retour à l’accueil</button>`}
          ${series.length ? '<a class="secondaire" href="#journal">Voir le journal</a>' : ''}
        </div>
      </header>
      <ol class="liste bilan">${programme.exercices.map((p, i) => {
        const total = aFaire(p);
        const quoi = p.duree ? 'maintiens' : p.distance ? 'trajets' : 'séries';
        return `
        <li><span class="texte"><b>${donnees.exercices[p.exercice].nom}</b><span class="dose">${fait(i).length ? resumer(fait(i)) : doseCourte(p)}</span></span>
          ${etat.faites[i] >= total ? '<strong>Fait</strong>' : `<span class="reste">${etat.faites[i]} sur ${total} ${quoi}</span>`}</li>`;
      }).join('')}
      </ol>
    </main>`;

  function surClic(evenement) {
    const { fin } = evenement.target.closest('button')?.dataset ?? {};
    if (fin === 'reprendre') reprendre(restants[0]);
    if (fin === 'quitter') {
      effacerSeance(programme);
      location.hash = '';
    }
  }
  racine.addEventListener('click', surClic);
  return () => racine.removeEventListener('click', surClic);
}
