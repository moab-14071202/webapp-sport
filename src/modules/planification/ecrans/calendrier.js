import {
  ajouterJours, ajouterMois, aujourdhui, jourCourt, jourLong, joursDepuis, joursDuMois, lundi, majuscule, nomMois, periode,
} from '../../../socle/dates.js';
import { montrerAvis, ouvrirDialogue } from '../../../socle/dialogue.js';
import { blocs, courses, jours, modeles, seancesPrevues } from '../../../socle/donnees.js';
import { ICONES } from '../../../socle/icones.js';
import { echapper } from '../../../socle/texte.js';
import { blocDuJour, deplacer, ecrireDuree, SPORTS, trier, volume } from '../services/planning.js';
import { rendreDeplacable } from '../services/glisser.js';
import { appliquer, lireModeles, ouvrirModeles, resumeModele, semainePrecedente } from './modeles.js';
import { carteSeance, editerSeance, listeLieux, nomSeance } from './seance.js';
import { quandModifie } from './suivi.js';

const ligneVolume = (seances) => {
  const { total, sports } = volume(seances);
  if (!total) return '';
  return `<p class="volume"><b>${ecrireDuree(total)}</b>${sports.map(({ sport, minutes }) =>
    `<span class="pastille" style="--sport: var(--${sport})">${SPORTS[sport].nom} ${ecrireDuree(minutes)}</span>`).join('')}</p>`;
};

const ligneBloc = (jour) => {
  const actuel = blocDuJour(blocs.lire(), jour);
  return actuel ? `<p class="bloc-actuel"><b>${echapper(actuel.bloc.nom)}</b>, semaine ${actuel.semaine} sur ${actuel.sur}${actuel.bloc.objectif ? `. ${echapper(actuel.bloc.objectif)}` : ''}</p>` : '';
};

const epreuves = (jour) => courses.lire().filter((c) => c.jour === jour)
  .map((c) => `<a class="epreuve" href="#objectifs">${ICONES.objectifs}<span>${echapper(c.nom)}</span></a>`).join('');

const contraintes = (jour) => {
  const j = jours.trouver({ jour });
  return j ? [j.lieu, j.train && 'Train', j.note].filter(Boolean).map(echapper) : [];
};

/** Fenêtre d'un jour : où l'on est, train, remarque. */
async function editerJour(jour) {
  const j = jours.trouver({ jour }) ?? { jour, lieu: null, train: false, note: null };
  const reponse = await ouvrirDialogue({
    titre: majuscule(jourLong(jour)),
    corps: `
      <label>Où es-tu ce jour-là\u00a0?<input name="lieu" list="lieux" autocomplete="off" value="${echapper(j.lieu ?? '')}"></label>${listeLieux()}
      <label class="case"><input type="checkbox" name="train"${j.train ? ' checked' : ''}>Jour de train</label>
      <label>Remarque<input name="note" autocomplete="off" value="${echapper(j.note ?? '')}" placeholder="Train à 18 h 05, piscine fermée…"></label>`,
    pied: '<button class="principal" value="enregistrer">Enregistrer</button>',
  });
  if (!reponse) return;
  const { lieu, note, train } = reponse.champs;
  const suivant = { jour, lieu: lieu.trim() || null, train: Boolean(train), note: note.trim() || null };
  jours.noter([{ ...j, ...suivant, supprime: !suivant.lieu && !suivant.train && !suivant.note }]);
}

function vueSemaine(debut, programmes) {
  const ce = aujourdhui();
  const semaine = joursDepuis(debut, 7);
  const seances = trier(seancesPrevues.lire().filter((s) => semaine.includes(s.jour)));
  const precedente = !seances.length && semainePrecedente(debut);
  const departs = seances.length ? [] : [...(precedente ? [['precedente', precedente]] : []), ...lireModeles().map((m) => [m.id, m])];
  return `
    ${ligneBloc(debut <= ce && ce <= semaine[6] ? ce : debut)}
    ${ligneVolume(seances)}
    ${departs.length ? `<div class="departs"><p>Semaine vide. Partir de\u00a0:</p>${departs.map(([id, m]) =>
      `<button type="button" data-modele="${id}"><b>${echapper(m.nom)}</b><span>${resumeModele(m)}</span></button>`).join('')}</div>` : ''}
    <div class="semaine">${semaine.map((jour) => {
      const infos = contraintes(jour);
      return `
      <section class="jour${jour === ce ? ' ce-jour' : ''}${jour < ce ? ' passe' : ''}" data-jour="${jour}">
        <button type="button" class="tete" data-contrainte="${jour}" aria-label="${majuscule(jourLong(jour))}${infos.length ? `, ${infos.join(', ')}` : ''}. Lieu et train">
          <b>${majuscule(jourCourt(jour))}</b>${infos.length ? `<span>${infos.join(' · ')}</span>` : '<span class="vide">Lieu\u00a0?</span>'}</button>
        ${epreuves(jour)}
        <ul>${seances.filter((s) => s.jour === jour).map((s) => `
          <li><button type="button" class="carte" data-seance="${s.id}" style="--sport: var(--${s.sport})">${carteSeance(s, programmes)}</button></li>`).join('')}</ul>
        <button type="button" class="ajout" data-ajout="${jour}" aria-label="Ajouter une séance, ${jourLong(jour)}">${ICONES.plus}</button>
      </section>`;
    }).join('')}</div>`;
}

function vueMois(mois, programmes) {
  const ce = aujourdhui();
  const grille = joursDuMois(mois);
  const seances = trier(seancesPrevues.lire().filter((s) => s.jour >= grille[0] && s.jour <= grille.at(-1)));
  return `
    ${ligneVolume(seances.filter((s) => s.jour.startsWith(mois)))}
    <div class="mois">
      ${grille.slice(0, 7).map((j) => `<span class="nom-jour" aria-hidden="true">${majuscule(jourCourt(j)).split(/[ .]/)[0]}</span>`).join('')}
      ${grille.map((jour) => {
        const siennes = seances.filter((s) => s.jour === jour);
        const bloc = blocs.lire().find((b) => b.debut === jour);
        return `
        <section class="case-jour${jour === ce ? ' ce-jour' : ''}${jour.startsWith(mois) ? '' : ' hors-mois'}" data-jour="${jour}">
          <a href="#calendrier/${jour}" aria-label="${majuscule(jourLong(jour))}, ${siennes.length} séance${siennes.length > 1 ? 's' : ''}. Voir la semaine"><b>${Number(jour.slice(8))}</b></a>
          ${bloc ? `<span class="debut-bloc">${echapper(bloc.nom)}</span>` : ''}
          ${epreuves(jour)}
          <ul>${siennes.map((s) => `
            <li><button type="button" class="puce" data-seance="${s.id}" style="--sport: var(--${s.sport})" title="${echapper(nomSeance(s, programmes))}"><i>${SPORTS[s.sport].nom[0]}</i><span>${echapper(nomSeance(s, programmes))}</span></button></li>`).join('')}</ul>
        </section>`;
      }).join('')}
    </div>`;
}

/** Calendrier : une semaine (`debut`, un lundi) ou un mois (`mois`, AAAA-MM). */
export function afficherCalendrier(racine, { debut, mois, programmes }) {
  const adresse = (pas) => (mois ? `#calendrier/mois/${ajouterMois(mois, pas)}` : `#calendrier/${ajouterJours(debut, 7 * pas)}`);
  const ce = aujourdhui();
  const enCours = mois ? mois === ce.slice(0, 7) : debut === lundi(ce);
  const quoi = mois ? 'mois' : 'semaine';
  // En passant de l'un à l'autre, on reste au même endroit.
  const versSemaine = mois ? (enCours ? lundi(ce) : lundi(ajouterJours(`${mois}-01`, 6))) : debut;
  const versMois = mois ?? (enCours ? ce : ajouterJours(debut, 3)).slice(0, 7);

  function dessiner(viser) {
    racine.innerHTML = `
      <main class="page calendrier">
        <header>
          <h1 tabindex="-1">${mois ? nomMois(mois) : periode(debut, ajouterJours(debut, 6))}</h1>
          <nav class="outils" aria-label="Période">
            <a class="fleche" href="${adresse(-1)}" aria-label="${mois ? 'Mois précédent' : 'Semaine précédente'}">${ICONES.precedent}</a>
            <a class="ici" href="#calendrier${mois ? `/mois/${ce.slice(0, 7)}` : ''}"${enCours ? ' aria-current="date"' : ''}>${mois ? 'Ce mois' : 'Cette semaine'}</a>
            <a class="fleche" href="${adresse(1)}" aria-label="${mois ? 'Mois suivant' : 'Semaine suivante'}">${ICONES.suivant}</a>
            <span class="choix"><a href="#calendrier/${versSemaine}"${mois ? '' : ' aria-current="true"'}>Semaine</a><a href="#calendrier/mois/${versMois}"${mois ? ' aria-current="true"' : ''}>Mois</a></span>
            ${mois ? '' : '<button type="button" class="secondaire" data-modeles>Modèles</button>'}
          </nav>
        </header>
        <div class="vue-${quoi}">${mois ? vueMois(mois, programmes) : vueSemaine(debut, programmes)}</div>
      </main>`;
    if (viser) racine.querySelector(viser)?.focus();
  }

  async function surClic({ target }) {
    const { seance, ajout, contrainte, modele, modeles: ouvrir } = target.closest('button')?.dataset ?? {};
    let viser;
    if (seance) {
      await editerSeance(seancesPrevues.trouver({ id: seance }), programmes);
      viser = `[data-seance="${seance}"]`;
    } else if (ajout) {
      await editerSeance({ jour: ajout }, programmes);
      viser = `[data-ajout="${ajout}"]`;
    } else if (contrainte) {
      await editerJour(contrainte);
      viser = `[data-contrainte="${contrainte}"]`;
    } else if (modele) {
      await appliquer(modele === 'precedente' ? semainePrecedente(debut) : modeles.trouver({ id: modele }), debut);
    } else if (ouvrir !== undefined) {
      await ouvrirModeles(debut);
      viser = '[data-modeles]';
    }
    if (viser) setTimeout(() => { if (document.activeElement === document.body) racine.querySelector(viser)?.focus(); }); // l'écran a pu être redessiné
  }

  dessiner();
  racine.addEventListener('click', surClic);
  const arreterSuivi = quandModifie([seancesPrevues, jours, modeles], dessiner);
  const arreterGlisser = rendreDeplacable(racine, (id, jour, rang) => {
    const changees = deplacer(seancesPrevues.lire(), id, jour, rang);
    if (!changees.length) return;
    const annuler = seancesPrevues.noter(changees);
    montrerAvis(`Séance placée ${jourLong(jour)}.`, annuler);
  });
  return () => {
    racine.removeEventListener('click', surClic);
    arreterSuivi();
    arreterGlisser();
  };
}
