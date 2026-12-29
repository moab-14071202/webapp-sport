import {
  ajouterJours, ajouterMois, aujourdhui, jourCourt, jourLong, joursDepuis, joursDuMois, lundi, majuscule, nomMois, periode, periodeCourte,
} from '../../../socle/dates.js';
import { montrerAvis, ouvrirDialogue } from '../../../socle/dialogue.js';
import { activites, blocs, courses, journal, jours, modeles, seancesPrevues, suivis } from '../../../socle/donnees.js';
import { embleme, rangee } from '../../../socle/dessin.js';
import { icone, ICONES } from '../../../socle/icones.js';
import { echapper } from '../../../socle/texte.js';
import { nomSport, SPORTS } from '../../../socle/sports.js';
import { blocDuJour, deplacer, trier } from '../services/planning.js';
import { rendreDeplacable } from '../services/glisser.js';
import { resumeActivite } from '../services/rapprochement.js';
import { appliquer, lireModeles, ouvrirModeles, resumeModele, semainePrecedente } from './modeles.js';
import { avertirLieu, dessinSeance, editerSeance, listeLieux, resumeSeance, titreSeance } from './seance.js';
import { ligneStatut, lireRealise } from './realise.js';
import { barreSports, ecrireBilan, faireBilan, legendeSports } from './semaine.js';
import { quandModifie } from '../../../socle/suivi.js';

const partieBilan = (seances, faites, liens) => {
  const bilan = faireBilan(seances, faites, liens);
  return bilan.sports.length ? `<div class="bilan"><b class="chiffre">${ecrireBilan(bilan)}</b>${barreSports(bilan)}${legendeSports(bilan)}</div>` : '';
};

const GRANDE = 180; // min : la barre la plus haute du mois

/** Bloc d'entraînement d'un jour : « Base, semaine 1 sur 6 ». */
const ecrireBloc = (jour) => {
  const actuel = blocDuJour(blocs.lire(), jour);
  return actuel ? `${echapper(actuel.bloc.nom)}, semaine ${actuel.semaine} sur ${actuel.sur}` : '';
};

const epreuves = (jour) => courses.lire().filter((c) => c.jour === jour)
  .map((c) => `<a class="epreuve" href="#objectifs">${ICONES.objectifs}<span>${echapper(c.nom)}</span></a>`).join('');

/** Où l'on est ce jour-là, train et remarque : { texte, html }. */
const contraintes = (jour) => {
  const j = jours.trouver({ jour });
  if (!j) return { texte: '', html: '' };
  const [lieu, note] = [j.lieu, j.note].map((t) => t && echapper(t));
  return {
    texte: [lieu, j.train && 'train', note].filter(Boolean).join(', '),
    html: `<p class="lieu">${[lieu && `${icone('lieu', 16)}<span>${lieu}</span>`, j.train && `${icone('train', 16)}<span>Train</span>`, note && `<span>${note}</span>`].filter(Boolean).join('')}</p>`,
  };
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
    ${partieBilan(seances, faites, liens)}
    ${departs.length ? `<div class="departs"><p class="doux">Semaine vide. Partir de\u00a0:</p><div class="rangees">${departs.map(([id, m]) =>
      rangee({ tete: icone('modeles'), titre: echapper(m.nom), detail: resumeModele(m), attributs: `data-modele="${id}"`, droite: ICONES.plus })).join('')}</div></div>` : ''}
    <div class="semaine">${semaine.map((jour) => {
      const infos = contraintes(jour);
      const siennes = seances.filter((s) => s.jour === jour);
      const enPlus = horsPlan.filter((a) => a.jour === jour);
      const [nom, numero] = jourCourt(jour).split(' ');
      return `
      <section class="jour${jour === ce ? ' ici' : ''}" data-jour="${jour}">
        <button type="button" class="date" data-contrainte="${jour}" aria-label="${majuscule(jourLong(jour))}${infos.texte ? `, ${infos.texte}` : ''}. Lieu et train">
          ${majuscule(nom.replace('.', ''))}<span class="chiffre">${numero}</span></button>
        <div class="dedans">${infos.html}${epreuves(jour)}
          <ul>${siennes.map((s) => `
            <li>${ligneSeance(s, programmes, liens.get(s.id))}</li>`).join('')}</ul>
          ${enPlus.map(ligneActivite).join('')}
          ${siennes.length || enPlus.length ? '' : '<span class="rien">Repos</span>'}
          <button type="button" class="ajout" data-ajout="${jour}" aria-label="Ajouter une séance, ${jourLong(jour)}">${ICONES.plus}</button></div>
      </section>`;
    }).join('')}</div>`;
}

/** Une séance : ligne sur téléphone, colonne sur ordinateur. */
function ligneSeance(seance, programmes, lien) {
  const alerte = !lien.activites.length && avertirLieu(seance);
  return `<button type="button" class="seance-l" data-seance="${seance.id}" data-sport="${seance.sport}">${embleme(seance.sport)}
    <span class="dit"><span class="sorte">${SPORTS[seance.sport].nom}</span><b>${echapper(titreSeance(seance, programmes))}</b><span>${resumeSeance(seance, lien)}</span>${alerte ? `<span class="alerte">${echapper(alerte)}</span>` : ''}</span>
    ${dessinSeance(seance, programmes, { petit: true, classe: 'mini' })}</button>`;
}

const ligneActivite = (a) => `<button type="button" class="seance-l en-plus" data-activite="${echapper(a.id)}" data-sport="${a.sport}">${embleme(a.sport)}
  <span class="dit"><span class="sorte">${nomSport(a.sport)}</span><b>${echapper(a.nom ?? nomSport(a.sport))}</b><span class="statut faite">${ICONES.faite}<span>${resumeActivite(a)}</span></span><span>Non prévue</span></span></button>`;

function vueMois(mois, programmes, { seances: liens, horsPlan }) {
  const ce = aujourdhui();
  const grille = joursDuMois(mois);
  const seances = trier(seancesPrevues.lire().filter((s) => s.jour >= grille[0] && s.jour <= grille.at(-1)));
  const hauteur = (minutes) => `--t:${Math.round(Math.min(100, 20 + (minutes ?? 30) / GRANDE * 80))}%`;
  return `
    ${partieBilan(seances.filter((s) => s.jour.startsWith(mois)), activites.lire().filter((a) => a.jour.startsWith(mois)), liens)}
    <div class="mois">
      ${grille.slice(0, 7).map((j) => `<span class="nom-jour" aria-hidden="true">${majuscule(jourCourt(j)).split(/[ .]/)[0]}</span>`).join('')}
      ${grille.map((jour) => {
        const siennes = seances.filter((s) => s.jour === jour);
        const bloc = blocs.lire().find((b) => b.debut === jour);
        return `
        <section class="case-jour${jour === ce ? ' ici' : ''}${jour.startsWith(mois) ? '' : ' hors-mois'}" data-jour="${jour}">
          <a href="#calendrier/${jour}" aria-label="${majuscule(jourLong(jour))}, ${siennes.length} séance${siennes.length > 1 ? 's' : ''}. Voir la semaine"><b>${Number(jour.slice(8))}</b></a>
          ${bloc ? `<span class="debut-bloc">${echapper(bloc.nom)}</span>` : ''}
          ${epreuves(jour)}
          <ul>${siennes.map((s) => {
            const lien = liens.get(s.id);
            const nom = echapper(titreSeance(s, programmes));
            return `
            <li><button type="button" class="puce ${lien.statut}" data-seance="${s.id}" data-sport="${s.sport}" style="${hauteur(s.duree)}" title="${nom}"><i></i><span class="nom">${nom}</span>${ligneStatut(lien, false)}</button></li>`;
          }).join('')}${horsPlan.filter((a) => a.jour === jour).map((a) => `
            <li><button type="button" class="puce faite" data-activite="${echapper(a.id)}" data-sport="${a.sport}" style="${hauteur(a.duree / 60)}" title="Non prévue : ${echapper(a.nom ?? nomSport(a.sport))}"><i></i><span class="nom">${echapper(a.nom ?? nomSport(a.sport))}</span></button></li>`).join('')}</ul>
        </section>`;
      }).join('')}
    </div>
    <p class="aide telephone">Un trait par séance, plus haut si elle est longue. Plein\u00a0: faite. Clair\u00a0: prévue.</p>`;
}

/** Calendrier : une semaine (`debut`, un lundi) ou un mois (`mois`, AAAA-MM). */
export function afficherCalendrier(racine, { debut, mois, programmes }) {
  const adresse = (pas) => (mois ? `#calendrier/mois/${ajouterMois(mois, pas)}` : `#calendrier/${ajouterJours(debut, 7 * pas)}`);
  const ce = aujourdhui();
  const enCours = mois ? mois === ce.slice(0, 7) : debut === lundi(ce);
  const lundiCourant = lundi(ce);
  const TITRES = { [ajouterJours(lundiCourant, -7)]: 'Semaine passée', [lundiCourant]: 'Cette semaine', [ajouterJours(lundiCourant, 7)]: 'Semaine prochaine' };
  const dates = mois ? '' : periode(debut, ajouterJours(debut, 6));
  const bloc = mois ? '' : ecrireBloc(enCours ? ce : debut);
  // En passant de l'un à l'autre, on reste au même endroit.
  const versSemaine = mois ? (enCours ? lundi(ce) : lundi(ajouterJours(`${mois}-01`, 6))) : debut;
  const versMois = mois ?? (enCours ? ce : ajouterJours(debut, 3)).slice(0, 7);

  function dessiner() {
    const releve = lireRealise();
    racine.innerHTML = `
      <main class="page calendrier">
        <header class="entete">
          <div><h1 tabindex="-1">${mois ? nomMois(mois) : TITRES[debut] ?? majuscule(periodeCourte(debut, ajouterJours(debut, 6)))}</h1>
            ${mois ? '' : `<p class="doux">${[TITRES[debut] ? dates : '', bloc].filter(Boolean).join(' · ')}</p>`}</div>
          <nav class="fleches" aria-label="Période">
            <a class="rondbt" href="${adresse(-1)}" aria-label="${mois ? 'Mois précédent' : 'Semaine précédente'}">${icone('precedent')}</a>
            <a class="rondbt" href="${adresse(1)}" aria-label="${mois ? 'Mois suivant' : 'Semaine suivante'}">${icone('suivant')}</a>
          </nav>
        </header>
        <div class="commandes-cal">
          <nav class="segments" aria-label="Affichage"><a href="#calendrier/${versSemaine}"${mois ? '' : ' aria-current="true"'}>Semaine</a><a href="#calendrier/mois/${versMois}"${mois ? ' aria-current="true"' : ''}>Mois</a></nav>
          ${enCours ? '' : `<a class="lien" href="#calendrier${mois ? `/mois/${ce.slice(0, 7)}` : ''}">Aujourd’hui</a>`}
          <span class="fin-ligne">${mois ? '' : '<button type="button" class="lien" data-modeles>Modèles</button>'}
          <button type="button" class="lien" data-ajout="${enCours ? ce : mois ? `${mois}-01` : debut}">${ICONES.plus}Séance</button></span>
        </div>
        ${mois ? vueMois(mois, programmes, releve) : vueSemaine(debut, programmes, releve)}
      </main>`;
  }

  async function surClic({ target }) {
    const { seance, activite, ajout, contrainte, modele, modeles: ouvrir } = target.closest('button')?.dataset ?? {};
    let viser;
    if (seance) location.hash = `seance/${seance}`;
    else if (activite) location.hash = `activite/${encodeURIComponent(activite)}`;
    else if (ajout) {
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
  const arreterSuivi = quandModifie([seancesPrevues, jours, modeles, suivis, journal], dessiner);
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
