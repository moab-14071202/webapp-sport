import {
  ajouterJours, ajouterMois, aujourdhui, jourCourt, jourLong, joursDepuis, joursDuMois, lundi, majuscule, nomMois, periode,
} from '../../../socle/dates.js';
import { montrerAvis, ouvrirDialogue } from '../../../socle/dialogue.js';
import { activites, blocs, courses, journal, jours, modeles, seancesPrevues, suivis } from '../../../socle/donnees.js';
import { ICONES } from '../../../socle/icones.js';
import { echapper } from '../../../socle/texte.js';
import { ecrireDuree, nomSport, SPORTS } from '../../../socle/sports.js';
import { blocDuJour, deplacer, trier, volume } from '../services/planning.js';
import { rendreDeplacable } from '../services/glisser.js';
import { realise } from '../services/rapprochement.js';
import { appliquer, lireModeles, ouvrirModeles, resumeModele, semainePrecedente } from './modeles.js';
import { carteSeance, editerSeance, listeLieux, nomSeance } from './seance.js';
import { carteActivite, editerActivite, ligneStatut, lireRealise } from './realise.js';
import { quandModifie } from '../../../socle/suivi.js';

/** Volume réalisé et prévu, au total et par sport. */
const ligneVolume = (seances, faites, liens) => {
  const prevu = volume(seances);
  const fait = volume(realise(seances, faites, liens));
  if (!prevu.total && !fait.total) return '';
  const minutesDe = ({ sports }, sport) => sports.find((s) => s.sport === sport)?.minutes ?? 0;
  const ecrire = (reel, cible) => (fait.total ? `${reel ? ecrireDuree(reel) : '0'}${cible ? ` sur ${ecrireDuree(cible)}` : ''}` : ecrireDuree(cible));
  return `<p class="volume"><b>${ecrire(fait.total, prevu.total)}</b>${Object.keys(SPORTS).map((sport) => [sport, minutesDe(fait, sport), minutesDe(prevu, sport)])
    .filter(([, reel, cible]) => reel || cible)
    .map(([sport, reel, cible]) => `<span class="pastille" style="--sport: var(--${sport})">${SPORTS[sport].nom} ${ecrire(reel, cible)}</span>`).join('')}</p>`;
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

function vueSemaine(debut, programmes, { seances: liens, horsPlan }) {
  const ce = aujourdhui();
  const semaine = joursDepuis(debut, 7);
  const seances = trier(seancesPrevues.lire().filter((s) => semaine.includes(s.jour)));
  const faites = activites.lire().filter((a) => semaine.includes(a.jour));
  const precedente = !seances.length && semainePrecedente(debut);
  const departs = seances.length ? [] : [...(precedente ? [['precedente', precedente]] : []), ...lireModeles().map((m) => [m.id, m])];
  return `
    ${ligneBloc(debut <= ce && ce <= semaine[6] ? ce : debut)}
    ${ligneVolume(seances, faites, liens)}
    ${departs.length ? `<div class="departs"><p>Semaine vide. Partir de\u00a0:</p>${departs.map(([id, m]) =>
      `<button type="button" data-modele="${id}"><b>${echapper(m.nom)}</b><span>${resumeModele(m)}</span></button>`).join('')}</div>` : ''}
    <div class="semaine">${semaine.map((jour) => {
      const infos = contraintes(jour);
      return `
      <section class="jour${jour === ce ? ' ce-jour' : ''}" data-jour="${jour}">
        <button type="button" class="tete" data-contrainte="${jour}" aria-label="${majuscule(jourLong(jour))}${infos.length ? `, ${infos.join(', ')}` : ''}. Lieu et train">
          <b>${majuscule(jourCourt(jour))}</b>${infos.length ? `<span>${infos.join(' · ')}</span>` : '<span class="vide">Lieu\u00a0?</span>'}</button>
        ${epreuves(jour)}
        <ul>${seances.filter((s) => s.jour === jour).map((s) => `
          <li><button type="button" class="carte" data-seance="${s.id}" style="--sport: var(--${s.sport})">${carteSeance(s, programmes, { lien: liens.get(s.id) })}</button></li>`).join('')}</ul>
        ${horsPlan.filter((a) => a.jour === jour).map(carteActivite).join('')}
        <button type="button" class="ajout" data-ajout="${jour}" aria-label="Ajouter une séance, ${jourLong(jour)}">${ICONES.plus}</button>
      </section>`;
    }).join('')}</div>`;
}

function vueMois(mois, programmes, { seances: liens, horsPlan }) {
  const ce = aujourdhui();
  const grille = joursDuMois(mois);
  const seances = trier(seancesPrevues.lire().filter((s) => s.jour >= grille[0] && s.jour <= grille.at(-1)));
  return `
    ${ligneVolume(seances.filter((s) => s.jour.startsWith(mois)), activites.lire().filter((a) => a.jour.startsWith(mois)), liens)}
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
            <li><button type="button" class="puce" data-seance="${s.id}" style="--sport: var(--${s.sport})" title="${echapper(nomSeance(s, programmes))}"><i>${SPORTS[s.sport].nom[0]}</i><span>${echapper(nomSeance(s, programmes))}</span>${ligneStatut(liens.get(s.id), false)}</button></li>`).join('')}${horsPlan.filter((a) => a.jour === jour).map((a) => `
            <li><button type="button" class="puce hors-plan" data-activite="${echapper(a.id)}" style="--sport: var(--${a.sport})" title="Non prévue : ${echapper(a.nom ?? nomSport(a.sport))}"><i>${nomSport(a.sport)[0]}</i><span>${echapper(a.nom ?? nomSport(a.sport))}</span></button></li>`).join('')}</ul>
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

  let releve;
  function dessiner(viser) {
    releve = lireRealise();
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
        <div class="vue-${quoi}">${mois ? vueMois(mois, programmes, releve) : vueSemaine(debut, programmes, releve)}</div>
      </main>`;
    if (viser) racine.querySelector(viser)?.focus();
  }

  const voir = (id) => editerActivite(id, (s) => nomSeance(s, programmes));

  async function surClic({ target }) {
    const { seance, activite, ajout, contrainte, modele, modeles: ouvrir } = target.closest('button')?.dataset ?? {};
    let viser;
    if (seance) {
      await editerSeance(seancesPrevues.trouver({ id: seance }), programmes, { lien: releve.seances.get(seance), voir });
      viser = `[data-seance="${seance}"]`;
    } else if (activite) {
      await voir(activite);
      viser = `[data-activite="${activite}"]`;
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
  const arreterSuivi = quandModifie([seancesPrevues, jours, modeles, suivis, journal], () => dessiner());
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
