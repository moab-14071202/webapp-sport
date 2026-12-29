import { dernier, ligne, ronds, tracer } from '../../../socle/courbes.js';
import { aujourdhui, dateLongue, majuscule } from '../../../socle/dates.js';
import { rangee, retour } from '../../../socle/dessin.js';
import { lireJournal, supprimerSeance } from '../../../socle/journal.js';
import { echapper } from '../../../socle/texte.js';
import { parSeance, progression, resumer, resumerEffort } from '../services/progression.js';
import { nombre } from './commun.js';

const PAGE = 20; // séances montrées à la fois
const SERRES = 24; // au-delà de ce nombre de séances, la courbe n'a plus un rond par séance
const jour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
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
      <main class="page etroite journal">
        <div class="barre-retour">${retour('#muscu')}</div>
        <h1 tabindex="-1">Journal</h1>
        ${seances.length ? `
        <section class="bloc"><div class="titre"><h2>Séances</h2></div>
          <div class="rangees">${seances.slice(0, montrees).map(({ debut, programme, series }) => `
          <details data-debut="${debut}"${ouvertes.has(debut) ? ' open' : ''}>
            <summary class="rangee"><span class="dit"><b>${majuscule(jour.format(debut))}</b>
              <span>${nomProgramme(donnees, programme)}, ${series.length}\u00a0série${series.length > 1 ? 's' : ''}</span></span></summary>
            <dl>${parExercice(series).map((s) => `
              <dt><a class="lien" href="#journal/${encodeURIComponent(s[0].exercice)}">${nomExercice(donnees, s[0].exercice)}</a></dt><dd>${detail(s)}</dd>`).join('')}
            </dl>
            <button type="button" class="lien danger" data-supprimer="${debut}">Supprimer cette séance</button>
          </details>`).join('')}</div>
          ${seances.length > montrees ? '<button type="button" class="lien" data-suite>Voir les séances précédentes</button>' : ''}
        </section>
        <section class="bloc"><div class="titre"><h2>Progression par exercice</h2></div>
          <div class="rangees">${suivis.map(({ id, nom }) => rangee({ titre: nom, href: `#journal/${encodeURIComponent(id)}` })).join('')}</div>
        </section>` : '<p class="phrase vide">Aucune séance pour l’instant. Tes séries s’enregistrent ici quand tu démarres une séance.</p>'}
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
  const ecrire = (valeur) => `${nombre(valeur)}\u00a0${suivi.unite}`;
  racine.innerHTML = `
    <main class="page etroite journal">
      <div class="barre-retour">${retour('#journal')}</div>
      <h1 tabindex="-1">${nomExercice(donnees, exercice)}</h1>
      ${suivi ? `
      <p class="phrase">Ta meilleure séance\u00a0: <b>${ecrire(suivi.meilleur.valeur)}</b>, le ${date.format(suivi.meilleur.debut)}.</p>
      <section class="bloc" data-sport="tous"><div class="titre"><h2>${suivi.nom}</h2></div>
        ${suivi.points.length > 1 ? '<div class="graphique"></div>' : '<p class="doux">La courbe apparaîtra à la deuxième séance.</p>'}
      </section>
      <section class="bloc"><div class="titre"><h2>Séances</h2></div>
        <ul class="rangees">${parSeance(journal).reverse().map(({ debut, programme, series }) => `
          <li class="rangee"><span class="dit"><b>${detail(series)}</b><span>${majuscule(jour.format(debut))}, ${nomProgramme(donnees, programme)}</span></span></li>`).join('')}
        </ul>
      </section>` : '<p class="phrase vide">Cet exercice n’est pas encore dans ton journal.</p>'}
    </main>`;
  const boite = racine.querySelector('.graphique');
  if (!boite) return () => {};
  const points = suivi.points.map((p) => ({ ...p, jour: aujourdhui(new Date(p.debut)) }));
  const valeurDe = (p) => p.valeur;
  return tracer(boite, {
    nom: `${suivi.nom} : de ${ecrire(points[0].valeur)} à ${ecrire(points.at(-1).valeur)} en ${points.length} séances`,
    periode: [points[0].jour, points.at(-1).jour],
    points,
    valeurs: points.map(valeurDe),
    lecture: (p) => `<span><b>${ecrire(p.valeur)}</b>${dateLongue(p.jour)}</span>`,
    motif: (r) => ligne(points, valeurDe)(r) + (points.length > SERRES ? dernier(points, valeurDe) : ronds(points, valeurDe))(r),
    hauteurDe: valeurDe,
  });
}
