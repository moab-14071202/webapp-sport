import { lireJournal } from '../../../socle/journal.js';
import { ecrireDuree } from '../../../socle/sports.js';
import { echapper } from '../../../socle/texte.js';
import { aFaire, effacerSeance, estFini } from '../services/seance.js';
import { resumer } from '../services/progression.js';
import { choixEffort, doseCourte, icone, ICONES } from './commun.js';

const LONGUE = 240; // min : au-delà, la séance a été interrompue et sa durée ne dit rien

/** Bilan de fin de séance. S'il reste des exercices, propose de les finir. `effort` : celui de la dernière série, à noter. */
export function afficherFin(racine, { donnees, programme, etat, effort, reprendre }) {
  const restants = programme.exercices.map((_, i) => i).filter((i) => !estFini(etat, programme, i));
  const minutes = Math.max(1, Math.round((Date.now() - etat.debut) / 60000));
  if (!restants.length) effacerSeance(programme);
  const n = programme.exercices.length;
  const series = lireJournal().filter((s) => s.debut === etat.debut);
  const fait = (i) => series.filter((s) => s.position === i + 1);
  const chiffres = [['Exercices', `${n - restants.length} sur ${n}`], ['Séries', series.length], ['Durée', minutes < LONGUE && ecrireDuree(minutes)]].filter(([, valeur]) => valeur);
  racine.innerHTML = `
    <main class="page etroite fin">
      <div class="annonce"><span class="rond">${icone(restants.length ? 'pause' : 'faite', 40)}</span>
        <h1 tabindex="-1">${restants.length ? 'Il te reste des séries' : 'Séance terminée'}</h1>
        <p class="doux">${echapper(programme.nom)}</p>
        <dl class="mesures">${chiffres.map(([nom, valeur]) => `<div><dt>${nom}</dt><dd>${valeur}</dd></div>`).join('')}</dl></div>
      ${effort ? `<div class="ressenti"><p>Effort de la dernière série, sur 10</p>${choixEffort(effort.valeur)}</div>` : ''}
      <div class="gestes">${restants.length ? `
        <button type="button" class="principal" data-fin="reprendre">Finir ce qui reste</button>
        <button type="button" class="second" data-fin="quitter">Terminer la séance</button>` : `
        <button type="button" class="principal" data-fin="quitter">Retour à l’accueil</button>`}
        ${series.length ? '<a class="lien" href="#journal">Voir le journal</a>' : ''}
      </div>
      <ol class="rangees">${programme.exercices.map((p, i) => {
        const total = aFaire(p);
        const quoi = p.duree ? 'maintiens' : p.distance ? 'trajets' : 'séries';
        const fini = etat.faites[i] >= total;
        return `<li class="rangee"><span class="dit"><b>${donnees.exercices[p.exercice].nom}</b><span>${fait(i).length ? resumer(fait(i)) : doseCourte(p)}</span></span>
          ${fini ? `<span class="statut faite">${ICONES.faite}Fait</span>` : `<span class="statut manquee">${etat.faites[i]} sur ${total} ${quoi}</span>`}</li>`;
      }).join('')}
      </ol>
    </main>`;

  function surClic({ target }) {
    const bouton = target.closest('button');
    const { fin, effort: choisi } = bouton?.dataset ?? {};
    if (choisi) {
      const valeur = bouton.getAttribute('aria-pressed') === 'true' ? null : Number(choisi);
      effort.noter(valeur);
      racine.querySelector('.efforts').outerHTML = choixEffort(valeur);
    }
    if (fin === 'reprendre') reprendre(restants[0]);
    if (fin === 'quitter') {
      effacerSeance(programme);
      location.hash = '';
    }
  }
  racine.addEventListener('click', surClic);
  return () => racine.removeEventListener('click', surClic);
}
