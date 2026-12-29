import { ronds, tracer } from '../../../socle/courbes.js';
import { ajouterJours, aujourdhui, dateLongue, ecart, jourLong, majuscule } from '../../../socle/dates.js';
import { activites, produits, ravitaillements, repas, repasHabituels, seancesPrevues } from '../../../socle/donnees.js';
import { ecrireObjectif, objectifGlucides } from '../../../socle/glucides.js';
import { ICONES } from '../../../socle/icones.js';
import { ecrireDuree, nomSport } from '../../../socle/sports.js';
import { quandModifie } from '../../../socle/suivi.js';
import { echapper, nombre } from '../../../socle/texte.js';
import { lireTable, mesProduits } from '../services/aliments.js';
import { totaliser } from '../services/calculs.js';
import { activiteLongue, ecrireEffort, ecrireVentre, editerEffort, editerReperes, lireEffort } from './effort.js';
import { editerProduit } from './produit.js';
import { editerHabituel, editerRepas, MOMENTS } from './repas.js';

const DERNIERES = 8; // séances longues listées
const LARGEUR = 14; // px, pavé d'un objectif

/** Total d'un jour : repas, et ce qui est pris à l'effort ; `repas` : nombre de repas notés. */
export function lireJour(jour) {
  const notes = repas.lire().filter((r) => r.jour === jour && r.lignes.length);
  const efforts = activites.lire().filter((a) => a.jour === jour).map((a) => ravitaillements.trouver({ activite: a.id })).filter(Boolean);
  const lignes = [...notes, ...efforts].flatMap((r) => r.lignes);
  return { ...totaliser(lignes), repas: notes.length, vide: !lignes.length };
}

/** Lien de l'accueil vers la page. */
export function lienNutrition(jour) {
  const j = lireJour(jour);
  const detail = [j.repas && `${j.repas}\u00a0repas noté${j.repas > 1 ? 's' : ''}`, `${j.glucides}\u00a0g de glucides`].filter(Boolean).join(', ');
  return `<a class="vers-journal" href="#nutrition"><span class="texte"><b>Nutrition</b><span>${j.vide ? 'Noter un repas' : detail}</span></span>${ICONES.suivant}</a>`;
}

/** Bouton pour noter ou revoir les glucides d'une activité ; vide si elle est trop courte. */
export function boutonEffort(a) {
  if (!activiteLongue(a)) return '';
  const effort = lireEffort(a);
  return `<button type="button" class="ouvrir" data-effort="${echapper(a.id)}">${effort.note ? `${effort.parHeure}\u00a0g de glucides par heure` : 'Noter mes glucides'}${ICONES.suivant}</button>`;
}

const ligneBouton = (attributs, titre, detail, droite = '') => `
  <li><button type="button" ${attributs}><span class="texte"><b>${titre}</b>${detail ? `<span>${detail}</span>` : ''}</span>${droite}</button></li>`;

/** Page Nutrition d'un jour : effort, repas, total, puis progression et listes personnelles. */
export function afficherNutrition(racine, { jour }) {
  let arrets = [];
  const ouverts = new Set(); // listes dépliées, gardées quand la page se redessine

  function dessiner() {
    for (const arreter of arrets) arreter();
    const ce = aujourdhui();
    const total = lireJour(jour);
    const toutes = activites.lire().filter(activiteLongue).sort((a, b) => b.debut - a.debut);
    const faites = toutes.filter((a) => a.jour === jour);
    const prevues = seancesPrevues.lire().filter((s) => s.jour === jour && !faites.some((a) => a.sport === s.sport))
      .map((s) => ({ s, objectif: objectifGlucides(s) })).filter(({ objectif }) => objectif);
    const notees = toutes.filter((a) => ravitaillements.trouver({ activite: a.id })).reverse();
    const produitsConnus = mesProduits();
    const habituels = repasHabituels.lire().sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    const adresse = (j) => (j === ce ? '#nutrition' : `#nutrition/${j}`);
    const nomJour = { 0: 'Aujourd’hui', '-1': 'Hier', 1: 'Demain' }[ecart(ce, jour)];
    const repli = (cle, titre, liste) => `<details data-ouvert="${cle}"${ouverts.has(cle) ? ' open' : ''}><summary>${titre}</summary><ul class="lignes">${liste}</ul></details>`;

    racine.innerHTML = `
      <main class="page objectifs nutrition">
        <header><h1 tabindex="-1">Nutrition</h1>
          <div class="outils">
            <a class="fleche" href="${adresse(ajouterJours(jour, -1))}" aria-label="Jour précédent">${ICONES.precedent}</a>
            <b>${nomJour ? `${nomJour}, ${jourLong(jour)}` : majuscule(jourLong(jour))}</b>
            <a class="fleche" href="${adresse(ajouterJours(jour, 1))}" aria-label="Jour suivant">${ICONES.suivant}</a>
          </div>
        </header>
        ${faites.length || prevues.length ? `<section><h2>Pendant l’effort</h2><ul class="lignes">
          ${faites.map((a) => {
            const effort = lireEffort(a);
            return ligneBouton(`data-effort="${echapper(a.id)}"`, `${nomSport(a.sport)}, ${ecrireDuree(Math.round(a.duree / 60))}`,
              effort.note ? [ecrireEffort(effort), ecrireVentre(effort.note.ventre)].filter(Boolean).join(', ') : `Objectif\u00a0: ${ecrireObjectif(effort.objectif)}`,
              effort.note ? ICONES.suivant : '<strong>Noter</strong>');
          }).join('')}
          ${prevues.map(({ s, objectif }) => `<li><div class="texte"><b>${nomSport(s.sport)} prévu${s.sport === 'course' ? 'e' : ''}, ${ecrireDuree(s.duree)}</b><span>Emporte ${ecrireObjectif(objectif).replace(/^.*, soit /, '')} de glucides (${objectif.bas} à ${objectif.haut}\u00a0g par heure)</span></div></li>`).join('')}
        </ul></section>` : ''}
        <section><h2>Repas</h2><ul class="lignes">${Object.entries(MOMENTS).map(([moment, nom]) => {
          const r = repas.trouver({ jour, moment });
          return ligneBouton(`data-moment="${moment}"`, nom, r?.lignes.length ? echapper(r.lignes.map((l) => l.nom.split(',')[0]).join(', ')) : '',
            r?.lignes.length ? `<strong>${totaliser(r.lignes).glucides}\u00a0g<small>glucides</small></strong>` : `<strong>Noter</strong>`);
        }).join('')}</ul>
          ${total.vide ? '' : `<dl class="mesures">
            <div><dt>Glucides</dt><dd>${total.glucides}\u00a0g</dd></div><div><dt>Protéines</dt><dd>${total.proteines}\u00a0g</dd></div><div><dt>Calories</dt><dd>${total.kcal}\u00a0kcal</dd></div></dl>
          <p class="aide">Total de ce qui est noté ce jour-là, effort compris.${total.inconnus.length ? ' Un aliment n’a pas toutes ses valeurs\u00a0: c’est un minimum.' : ''}</p>`}
        </section>
        <section><h2>Séances longues</h2>
          ${notees.length > 1 ? '<div class="graphique" data-efforts></div><p class="aide">Glucides par heure de tes séances d’au moins 1\u00a0h à vélo ou en course. Pavé gris\u00a0: l’objectif de la séance.</p>' : ''}
          ${toutes.length ? `<ul class="lignes">${toutes.slice(0, DERNIERES).map((a) => {
            const effort = lireEffort(a);
            return ligneBouton(`data-effort="${echapper(a.id)}"`, `${nomSport(a.sport)}, ${ecrireDuree(Math.round(a.duree / 60))}`,
              [majuscule(jourLong(a.jour)), effort.note && ecrireVentre(effort.note.ventre)].filter(Boolean).join(', '),
              `<strong>${effort.note ? `${effort.parHeure}\u00a0g/h` : 'Noter'}</strong>`);
          }).join('')}</ul>` : '<p>Tes prochaines sorties d’au moins 1\u00a0h, à vélo ou en course, apparaîtront ici.</p>'}
          <button type="button" class="secondaire" data-reperes>Mes objectifs de glucides</button>
        </section>
        <section><h2>Mes listes</h2>
          ${habituels.length ? repli('habituels', `Repas habituels (${habituels.length})`, habituels.map((h) => ligneBouton(`data-habituel="${h.id}"`, echapper(h.nom), echapper(h.lignes.map((l) => l.nom.split(',')[0]).join(', ')), ICONES.suivant)).join('')) : ''}
          ${produitsConnus.length ? repli('produits', `Produits (${produitsConnus.length})`, produitsConnus.map((p) => ligneBouton(`data-produit="${p.aliment}"`, echapper(p.nom), `${nombre(p.glucides)}\u00a0g de glucides pour ${p.unite === 'unite' ? 'l’unité' : `100\u00a0${p.unite}`}`, ICONES.suivant)).join('')) : ''}
          ${habituels.length ? '' : '<p>Pour garder un repas habituel, coche la case en bas de sa fenêtre.</p>'}
          <button type="button" class="secondaire" data-produit="">Ajouter un produit</button>
        </section>
        <p class="aide source">Ton poids se suit dans <a class="lien" href="#sante">Ma santé</a>. <span></span></p>
      </main>`;

    const boite = racine.querySelector('[data-efforts]');
    arrets = boite ? [tracerEfforts(boite, notees)] : [];
    const zone = racine.querySelector('.source span');
    lireTable().then(({ source }) => { zone.textContent = `Valeurs des aliments\u00a0: ${source}.`; }).catch(console.error);
  }

  async function surClic({ target }) {
    const { effort, moment, habituel, produit, reperes } = target.closest('button')?.dataset ?? {};
    if (effort) await editerEffort(effort);
    if (moment) await editerRepas(jour, moment);
    if (habituel) await editerHabituel(habituel);
    if (produit !== undefined) await editerProduit(produit ? produits.trouver({ id: produit }) : null);
    if (reperes !== undefined && await editerReperes()) dessiner();
    const viser = moment ? `[data-moment="${moment}"]` : effort ? `[data-effort="${CSS.escape(effort)}"]` : null;
    if (viser) setTimeout(() => { if (document.activeElement === document.body) racine.querySelector(viser)?.focus({ preventScroll: true }); });
  }
  const surBascule = ({ target }) => {
    const cle = target.dataset?.ouvert;
    if (cle) ouverts[target.open ? 'add' : 'delete'](cle);
  };
  dessiner();
  racine.addEventListener('click', surClic);
  racine.addEventListener('toggle', surBascule, true); // cet évènement ne remonte pas
  const arreterSuivi = quandModifie([repas, repasHabituels, produits, ravitaillements, activites, seancesPrevues], dessiner);
  return () => {
    racine.removeEventListener('click', surClic);
    racine.removeEventListener('toggle', surBascule, true);
    arreterSuivi();
    for (const arreter of arrets) arreter();
  };
}

/** Glucides par heure de chaque séance longue notée ; un pavé montre l'objectif de chacune. */
function tracerEfforts(boite, notees) {
  const points = notees.map((a) => ({ jour: a.jour, sport: a.sport, duree: a.duree, ...lireEffort(a) }));
  const valeurDe = (p) => p.parHeure;
  const objectifs = ({ x, y }) => points.map((p) => `<rect class="plage" x="${x(p.jour) - LARGEUR / 2}" y="${y(p.objectif.haut)}" width="${LARGEUR}" height="${y(p.objectif.bas) - y(p.objectif.haut) || 1}" rx="4"/>`).join('');
  const dessins = [objectifs, ronds(points, valeurDe)];
  return tracer(boite, {
    nom: `Glucides par heure, ${points.length} séances`,
    periode: [points[0].jour, points.at(-1).jour],
    points,
    valeurs: points.flatMap((p) => [p.parHeure, p.objectif.haut]),
    aZero: true,
    lecture: (p) => `<span><b>${p.parHeure}\u00a0g/h</b>${nomSport(p.sport)}, ${ecrireDuree(Math.round(p.duree / 60))}, ${dateLongue(p.jour)}</span>`,
    motif: (repere) => dessins.map((d) => d(repere)).join(''),
    hauteurDe: valeurDe,
  });
}
