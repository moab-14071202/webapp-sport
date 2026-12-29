import { lireJournal, supprimerSeance } from '../../../socle/journal.js';
import { echapper } from '../../../socle/texte.js';
import { parSeance, progression, resumer, resumerEffort } from '../services/progression.js';
import { ICONES, nombre } from './commun.js';
import { tracer } from './graphique.js';

const PAGE = 20; // séances montrées à la fois
const jour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const majuscule = (texte) => texte[0].toUpperCase() + texte.slice(1);
const ouvertes = new Set(); // séances dépliées, gardées quand l'écran se redessine
let montrees = PAGE;

const nomExercice = ({ exercices }, id) => echapper(exercices[id]?.nom ?? id);
const nomProgramme = ({ programmes }, id) => echapper(programmes.find((p) => p.id === id)?.nom ?? id);

/** Séries d'une séance, regroupées par exercice dans l'ordre du programme. */
const parExercice = (series) => [...new Set(series.map((s) => s.position))].map((position) => series.filter((s) => s.position === position));

const detail = (series) => {
  const effort = resumerEffort(series);
  return `${resumer(series)}${effort ? `, ${effort}` : ''}`;
};

/** Journal : séances de la plus récente à la plus ancienne, et exercices suivis. */
export function afficherJournal(racine, { donnees }) {
  function dessiner() {
    const journal = lireJournal();
    const seances = parSeance(journal).reverse();
    const suivis = [...new Set(journal.map((s) => s.exercice))]
      .map((id) => ({ id, nom: nomExercice(donnees, id) }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    racine.innerHTML = `
      <main class="page journal">
        <header>
          <a class="retour" href="#muscu">${ICONES.precedent}Musculation</a>
          <h1 tabindex="-1">Journal</h1>
          ${seances.length ? '' : '<p>Aucune séance pour l’instant. Tes séries s’enregistrent ici quand tu démarres une séance.</p>'}
        </header>
        ${seances.length ? `
        <section>
          <h2>Séances</h2>
          ${seances.slice(0, montrees).map(({ debut, programme, series }) => `
          <details data-debut="${debut}"${ouvertes.has(debut) ? ' open' : ''}>
            <summary><span class="texte"><b>${majuscule(jour.format(debut))}</b>
              <span>${nomProgramme(donnees, programme)}, ${series.length}\u00a0série${series.length > 1 ? 's' : ''}</span></span>${ICONES.suivant}</summary>
            <dl>${parExercice(series).map((s) => `
              <dt><a href="#journal/${encodeURIComponent(s[0].exercice)}">${nomExercice(donnees, s[0].exercice)}</a></dt><dd>${detail(s)}</dd>`).join('')}
            </dl>
            <button type="button" class="secondaire" data-supprimer="${debut}">Supprimer cette séance</button>
          </details>`).join('')}
          ${seances.length > montrees ? '<button type="button" class="secondaire" data-suite>Voir les séances précédentes</button>' : ''}
        </section>
        <section>
          <h2>Progression par exercice</h2>
          <ul class="suivis">${suivis.map(({ id, nom }) => `<li><a href="#journal/${encodeURIComponent(id)}">${nom}${ICONES.suivant}</a></li>`).join('')}</ul>
        </section>` : ''}
      </main>`;
  }

  function surClic({ target }) {
    const { supprimer, suite } = target.closest('button')?.dataset ?? {};
    if (suite !== undefined) {
      montrees += PAGE;
      dessiner();
    } else if (supprimer && confirm(`Supprimer la séance du ${date.format(Number(supprimer))} ? Ses séries seront effacées du journal sur tous tes appareils.`)) {
      supprimerSeance(Number(supprimer));
      dessiner();
    }
  }
  function surPliage({ target }) {
    const debut = Number(target.dataset?.debut);
    if (debut) ouvertes[target.open ? 'add' : 'delete'](debut);
  }
  dessiner();
  racine.addEventListener('click', surClic);
  racine.addEventListener('toggle', surPliage, true); // cet évènement ne remonte pas
  return () => {
    racine.removeEventListener('click', surClic);
    racine.removeEventListener('toggle', surPliage, true);
  };
}

/** Progression d'un exercice : meilleure séance, courbe et détail des séances. */
export function afficherProgression(racine, { donnees, exercice }) {
  const journal = lireJournal().filter((s) => s.exercice === exercice);
  const suivi = progression(journal, exercice);
  racine.innerHTML = `
    <main class="page journal">
      <header>
        <a class="retour" href="#journal">${ICONES.precedent}Journal</a>
        <h1 tabindex="-1">${nomExercice(donnees, exercice)}</h1>
        ${suivi ? `<p>Meilleure séance\u00a0: <b>${nombre(suivi.meilleur.valeur)}\u00a0${suivi.unite}</b>, le ${date.format(suivi.meilleur.debut)}</p>` : '<p>Cet exercice n’est pas encore dans ton journal.</p>'}
      </header>
      ${suivi ? `
      <section>
        <h2>${suivi.nom}</h2>
        ${suivi.points.length > 1 ? '<div class="graphique"></div>' : '<p>La courbe apparaîtra à la deuxième séance.</p>'}
      </section>
      <section>
        <h2>Séances</h2>
        <dl>${parSeance(journal).reverse().map(({ debut, programme, series }) => `
          <dt>${majuscule(jour.format(debut))}<span>${nomProgramme(donnees, programme)}</span></dt><dd>${detail(series)}</dd>`).join('')}
        </dl>
      </section>` : ''}
    </main>`;
  const boite = racine.querySelector('.graphique');
  return boite ? tracer(boite, suivi) : () => {};
}
