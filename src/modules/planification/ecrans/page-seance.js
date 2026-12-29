import { aujourdhui, jourLong, majuscule } from '../../../socle/dates.js';
import { embleme, rangee, retour } from '../../../socle/dessin.js';
import { montrerAvis } from '../../../socle/dialogue.js';
import { activites, jours, journal, ravitaillements, seancesPrevues, suivis } from '../../../socle/donnees.js';
import { ecrireObjectif, objectifGlucides } from '../../../socle/glucides.js';
import { icone, ICONES } from '../../../socle/icones.js';
import { cleSeance, editerGlucides, rangeeGlucides } from '../../../socle/ravitaillement.js';
import { barresDe, intensites } from '../../../socle/silhouette.js';
import { ecrireDuree, nomSport, SPORTS } from '../../../socle/sports.js';
import { quandModifie } from '../../../socle/suivi.js';
import { echapper, nombre } from '../../../socle/texte.js';
import { ecrireEtape } from '../services/planning.js';
import { adapterSeance } from './adapter.js';
import { detailActivite, editerActivite, lignesActivite, lireRealise } from './realise.js';
import { avertirLieu, dessinSeance, editerSeance, nomSeance, titreSeance } from './seance.js';

const NOMS_STATUT = { faite: 'Faite', partielle: 'Partielle', manquee: 'Manquée' };
const SOURCES = [seancesPrevues, activites, suivis, jours, journal, ravitaillements];
const ecrire = (valeur, unite) => `${nombre(valeur)}\u00a0${unite}`;
const premiere = (texte) => (texte ? majuscule(echapper(texte)) : '');

/** La séance n'existe plus, par exemple après « Supprimer » : retour à l'écran d'avant. */
function partir(racine) {
  const lien = racine.querySelector('.seance [data-retour]');
  racine.innerHTML = '';
  if (!lien) return location.replace('#calendrier');
  document.body.append(lien);
  lien.click();
  return lien.remove();
}

/** Le prévu, étape par étape. L'épaisseur de couleur reprend l'intensité de la silhouette. */
const listeEtapes = (seance) => {
  const niveaux = intensites(seance);
  return `<ol class="pas-liste">${seance.contenu.map((e, i) => `
    <li><button type="button" data-etape="${i}"><span class="palier" style="--n:${niveaux[i]}"><span><b>${ecrire(e.valeur, e.unite)}</b><span>${premiere(e.consigne)}</span></span></span>${e.recup ? `<span class="palier" style="--n:1"><span><b>${ecrire(e.recup, e.uniteRecup)}</b><span>Récupération</span></span></span>` : ''}</button>${e.repetitions > 1 ? `<span class="fois" aria-label="${e.repetitions} fois">${icone('repeter', 18)}${e.repetitions}</span>` : ''}</li>`).join('')}</ol>`;
};

const listeExercices = (programme) => `<ol class="pas-liste">${programme.exercices.map((e, i) => `
  <li><a class="rangee" href="#${programme.id}/${i + 1}" data-etape="${i}"><span class="dit"><b>${echapper(e.nom)}</b><span>${echapper(e.dose)}</span></span>${ICONES.suivant}</a></li>`).join('')}</ol>`;

/**
 * Page d'une séance prévue : ce qu'il y a à faire, puis ce qui a été fait.
 * `programmes` : [{ id, nom, duree, exercices }] ; `couleurDuJour()` : feu du jour, pour l'ordre des propositions.
 */
export function afficherSeance(racine, { id, programmes, couleurDuJour }) {
  let cote = null; // prévu ou réalisé, une fois choisi

  function dessiner() {
    const seance = seancesPrevues.trouver({ id });
    if (!seance) return partir(racine);
    const lien = lireRealise().seances.get(id);
    const { statut } = lien;
    const faites = lien.activites.map((a) => [a, detailActivite(a)]);
    const vu = faites.length ? cote ?? 'fait' : 'prevu';
    const programme = programmes.find((p) => p.id === seance.programme);
    const repos = seance.sport === 'repos';
    const alerte = !faites.length && avertirLieu(seance);
    const objectif = objectifGlucides(seance);
    const barres = barresDe(seance, { exercices: programme?.exercices });
    const aVenir = statut === 'prevue' && !repos;
    const sansMontre = !faites.length && ['faite', 'partielle'].includes(statut);
    const chiffres = [
      ['Durée', seance.duree && ecrireDuree(seance.duree)],
      ['Cible', seance.cible && echapper(seance.cible)],
      ['Exercices', programme?.exercices.length],
      ['Séries', programme?.exercices.reduce((t, e) => t + e.series, 0)],
    ].filter(([, valeur]) => valeur);

    const prevu = `
      ${chiffres.length && !repos ? `<dl class="mesures">${chiffres.map(([nom, valeur]) => `<div><dt>${nom}</dt><dd>${valeur}</dd></div>`).join('')}</dl>` : ''}
      ${barres.length && (barres.length > 1 || seance.duree) ? `${dessinSeance(seance, programmes, { classe: 'grand-profil' })}
      <div class="socle"><span class="lu" role="status">${programme ? 'Une barre par série' : seance.contenu.length ? 'Touche une barre pour lire l’étape' : 'Départ'}</span><span>${seance.duree ? ecrireDuree(seance.duree) : ''}</span></div>` : ''}
      ${programme ? listeExercices(programme) : seance.contenu.length ? listeEtapes(seance) : ''}
      ${seance.note ? `<p class="note">${echapper(seance.note)}</p>` : ''}`;
    const realise = faites.map(([a, d]) => `${faites.length > 1 ? `<h2 class="partie">${echapper(a.nom ?? nomSport(a.sport))}</h2>` : ''}${d.mesures}${d.tours}`).join('');

    racine.innerHTML = `
      <main class="page seance" data-sport="${seance.sport}">
        <div class="barre-retour">${retour('#calendrier')}<button type="button" class="rondbt" data-modifier aria-label="Modifier la séance">${icone('modifier', 22)}</button></div>
        <div class="duo"><div>
          <div class="qui">${embleme(seance.sport)}<span class="dit"><b>${SPORTS[seance.sport].nom}</b><span>${majuscule(jourLong(seance.jour))}${seance.lieu ? `, ${echapper(seance.lieu)}` : ''}</span></span>${NOMS_STATUT[statut] ? `<span class="statut ${statut}">${ICONES[statut]}<b>${NOMS_STATUT[statut]}</b></span>` : ''}</div>
          <h1 tabindex="-1">${echapper(titreSeance(seance, programmes))}</h1>
          ${alerte ? `<p class="alerte">${ICONES.prudence}${echapper(alerte)}</p>` : ''}
          ${faites.length ? `<div class="segments" role="group" aria-label="Prévu ou réalisé">${[['prevu', 'Prévu'], ['fait', 'Réalisé']].map(([v, nom]) => `<button type="button" data-cote="${v}" aria-pressed="${vu === v}">${nom}</button>`).join('')}</div>` : ''}
          ${vu === 'fait' ? realise : prevu}
        </div><div>
          ${vu === 'fait' ? faites.map(([, d]) => d.zones).join('') : ''}
          <section class="bloc serre rangees">
            ${faites.map(([a]) => lignesActivite(a)).join('')}
            ${sansMontre ? rangeeGlucides(cleSeance(id)) : ''}
            ${aVenir && objectif ? rangee({ tete: icone('glucides'), titre: 'Glucides à emporter', detail: ecrireObjectif(objectif), href: '#nutrition' }) : ''}
            ${aVenir && seance.jour >= aujourdhui() ? rangee({ tete: icone('deplacer'), titre: 'Alléger ou décaler', detail: 'Plus facile, un autre jour, ou du repos', attributs: 'data-adapter' }) : ''}
            ${statut === 'manquee' ? rangee({ tete: icone('deplacer'), titre: 'Changer de jour', detail: 'Pour la refaire plus tard', attributs: 'data-modifier' }) : ''}
          </section>
          ${programme && statut !== 'faite' ? `<div class="gestes tenir"><a class="principal" href="#${programme.id}">Ouvrir le programme</a></div>`
    : !programme && !repos && ['prevue', 'manquee'].includes(statut) && seance.jour <= aujourdhui() ? '<div class="gestes"><button type="button" class="second" data-faite>Marquer comme faite</button></div>' : ''}
        </div></div>
      </main>`;
  }

  /** Montre une étape, sur la silhouette et en mots. */
  function choisirEtape(rang) {
    const seance = seancesPrevues.trouver({ id });
    const programme = programmes.find((p) => p.id === seance.programme);
    const profil = racine.querySelector('.grand-profil');
    const element = programme?.exercices[rang] ?? seance.contenu[rang];
    if (!profil || !element) return;
    profil.classList.add('choisi');
    for (const barre of profil.children) barre.classList.toggle('ici', barre.dataset.etape === String(rang));
    racine.querySelector('.lu').textContent = programme ? `${element.nom}, ${element.dose}` : ecrireEtape(element);
  }

  async function surClic({ target }) {
    const barre = target.closest('.grand-profil i');
    const bouton = target.closest('button');
    const d = bouton?.dataset ?? {};
    const seance = seancesPrevues.trouver({ id });
    if (barre?.dataset.etape) choisirEtape(Number(barre.dataset.etape));
    else if (d.etape) choisirEtape(Number(d.etape));
    else if (d.modifier !== undefined) editerSeance(seance, programmes);
    else if (d.adapter !== undefined) adapterSeance(seance, programmes, couleurDuJour());
    else if (d.faite !== undefined) montrerAvis('Séance faite, bravo.', seancesPrevues.noter([{ ...seance, statut: 'faite' }]));
    else if (d.glucides) editerGlucides(d.glucides);
    else if (d.activite) editerActivite(d.activite, (s) => nomSeance(s, programmes));
    else if (d.cote) {
      cote = d.cote;
      dessiner();
      racine.querySelector(`[data-cote="${cote}"]`).focus();
    }
  }

  dessiner();
  racine.addEventListener('click', surClic);
  const arreterSuivi = quandModifie(SOURCES, dessiner);
  return () => {
    racine.removeEventListener('click', surClic);
    arreterSuivi();
  };
}

/** Page d'une activité qui n'était pas prévue. */
export function afficherActivite(racine, { id, programmes }) {
  function dessiner() {
    const a = activites.trouver({ id });
    if (!a) return partir(racine);
    const d = detailActivite(a);
    racine.innerHTML = `
      <main class="page seance" data-sport="${a.sport}">
        <div class="barre-retour">${retour('#calendrier')}</div>
        <div class="duo"><div>
          <div class="qui">${embleme(a.sport)}<span class="dit"><b>${nomSport(a.sport)}</b><span>${majuscule(jourLong(a.jour))} à ${new Date(a.debut).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span></span></div>
          <h1 tabindex="-1">${echapper(a.nom ?? nomSport(a.sport))}</h1>
          ${d.mesures}${d.tours}
        </div><div>
          ${d.zones}
          <section class="bloc serre rangees">${lignesActivite(a)}${rangee({ tete: icone('lien'), titre: 'Relier à une séance prévue', detail: 'Cette activité n’était pas prévue', attributs: `data-activite="${echapper(id)}"` })}</section>
        </div></div>
      </main>`;
  }
  function surClic({ target }) {
    const { glucides, activite } = target.closest('button')?.dataset ?? {};
    if (glucides) editerGlucides(glucides);
    if (activite) editerActivite(activite, (s) => nomSeance(s, programmes));
  }
  dessiner();
  racine.addEventListener('click', surClic);
  const arreterSuivi = quandModifie(SOURCES, dessiner);
  return () => {
    racine.removeEventListener('click', surClic);
    arreterSuivi();
  };
}
