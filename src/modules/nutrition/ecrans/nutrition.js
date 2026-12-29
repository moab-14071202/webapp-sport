import { ronds, tracer } from '../../../socle/courbes.js';
import { ajouterJours, aujourdhui, dateLongue, ecart, jourLong, majuscule } from '../../../socle/dates.js';
import { activites, produits, ravitaillements, repas, repasHabituels, seancesPrevues } from '../../../socle/donnees.js';
import { ecrireObjectif, objectifGlucides } from '../../../socle/glucides.js';
import { embleme, rangee, retourTelephone } from '../../../socle/dessin.js';
import { icone, ICONES } from '../../../socle/icones.js';
import { editerProduit, mesProduits } from '../../../socle/produit.js';
import { ecrireGlucides, editerGlucides, lireGlucides } from '../../../socle/ravitaillement.js';
import { ecrireDuree, nomSport } from '../../../socle/sports.js';
import { quandModifie } from '../../../socle/suivi.js';
import { echapper, nombre } from '../../../socle/texte.js';
import { lireTable } from '../services/aliments.js';
import { totaliser } from '../services/calculs.js';
import { editerHabituel, editerRepas, MOMENTS } from './repas.js';
import { editerReperes } from './reperes.js';

const DERNIERES = 8; // séances listées
const LARGEUR = 14; // px, pavé d'un objectif
const ouverts = new Set(); // listes dépliées, gardées quand la page se redessine

/** Total d'un jour : repas, et ce qui est pris à l'effort. `faites` : séances faites ; `repas` : nombre de repas notés. */
function lireJour(jour, faites) {
  const notes = repas.lire().filter((r) => r.jour === jour && r.lignes.length);
  const efforts = new Set(faites.filter((s) => s.jour === jour).map((s) => lireGlucides(s).note).filter(Boolean));
  const lignes = [...notes, ...efforts].flatMap((r) => r.lignes);
  return { ...totaliser(lignes), repas: notes.length, vide: !lignes.length };
}

/** Ligne de l'accueil vers la page. */
export function rangeeNutrition(jour, faites) {
  const j = lireJour(jour, faites);
  const detail = [j.repas && `${j.repas}\u00a0repas noté${j.repas > 1 ? 's' : ''}`, `${j.glucides}\u00a0g de glucides`].filter(Boolean).join(', ');
  return rangee({ tete: icone('repas'), titre: j.vide ? 'Noter un repas' : 'Nutrition', detail: j.vide ? 'Rien de noté aujourd’hui' : detail, href: '#nutrition' });
}

const titreSeance = (s) => `${nomSport(s.sport)}${s.duree ? `, ${ecrireDuree(Math.round(s.duree / 60))}` : ''}`;

const agir = (texte) => `<span class="agir">${texte}</span>`;
const grammes = (n) => `<span class="droite"><span class="chiffre">${n}\u00a0g</span><span>glucides</span></span>`;

/** Page Nutrition d'un jour : séances, repas, total, puis progression et listes personnelles. `seancesFaites()` : de la plus récente à la plus ancienne. */
export function afficherNutrition(racine, { jour, seancesFaites }) {
  let arrets = [];

  function dessiner() {
    for (const arreter of arrets) arreter();
    const ce = aujourdhui();
    const toutes = seancesFaites();
    const total = lireJour(jour, toutes);
    const faites = toutes.filter((a) => a.jour === jour);
    const prevues = seancesPrevues.lire().filter((s) => s.jour === jour && !faites.some((a) => a.sport === s.sport))
      .map((s) => ({ s, objectif: objectifGlucides(s) })).filter(({ objectif }) => objectif);
    const notees = toutes.map((s) => ({ ...s, ...lireGlucides(s) })).filter((s) => s.note && s.objectif).reverse();
    const produitsConnus = mesProduits();
    const habituels = repasHabituels.lire().sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    const adresse = (j) => (j === ce ? '#nutrition' : `#nutrition/${j}`);
    const nomJour = { 0: 'Aujourd’hui', '-1': 'Hier', 1: 'Demain' }[ecart(ce, jour)];
    const repli = (cle, titre, liste) => `<details data-ouvert="${cle}"${ouverts.has(cle) ? ' open' : ''}><summary>${titre}</summary><div class="rangees">${liste}</div></details>`;

    racine.innerHTML = `
      <main class="page etroite nutrition">
        ${retourTelephone('#', 'Accueil')}
        <header class="entete"><div><h1 tabindex="-1">Nutrition</h1><p class="doux">${nomJour ? `${nomJour}, ${jourLong(jour)}` : majuscule(jourLong(jour))}</p></div>
          <nav class="fleches" aria-label="Jour">
            <a class="rondbt" href="${adresse(ajouterJours(jour, -1))}" aria-label="Jour précédent">${icone('precedent')}</a>
            <a class="rondbt" href="${adresse(ajouterJours(jour, 1))}" aria-label="Jour suivant">${icone('suivant')}</a>
          </nav>
        </header>
        ${total.vide ? '' : `<dl class="mesures total-jour">
          <div><dt>Glucides</dt><dd>${total.glucides}\u00a0g</dd></div><div><dt>Protéines</dt><dd>${total.proteines}\u00a0g</dd></div><div><dt>Calories</dt><dd>${total.kcal}\u00a0kcal</dd></div></dl>
        <p class="aide">Total de ce qui est noté ce jour-là, effort compris.${total.inconnus.length ? ' Un aliment n’a pas toutes ses valeurs\u00a0: c’est un minimum.' : ''}</p>`}
        ${faites.length || prevues.length ? `<section class="bloc"><div class="titre"><h2>Pendant la séance</h2></div><div class="rangees">
          ${faites.map((s) => {
            const g = lireGlucides(s);
            return rangee({
              tete: embleme(s.sport), titre: titreSeance(s), attributs: `data-glucides="${echapper(s.cle)}"`,
              detail: g.note ? ecrireGlucides(g) : g.objectif ? `Objectif\u00a0: ${ecrireObjectif(g.objectif)}` : '', droite: g.note ? ICONES.suivant : agir('Ajouter'),
            });
          }).join('')}
          ${prevues.map(({ s, objectif }) => `<div class="rangee">${embleme(s.sport)}<span class="dit"><b>${nomSport(s.sport)} prévu${s.sport === 'course' ? 'e' : ''}, ${ecrireDuree(s.duree)}</b><span>Emporte ${ecrireObjectif(objectif).replace(/^.*, soit /, '')} de glucides (${objectif.bas} à ${objectif.haut}\u00a0g par heure)</span></span></div>`).join('')}
        </div></section>` : ''}
        <section class="bloc"><div class="titre"><h2>Repas</h2></div><div class="rangees">${Object.entries(MOMENTS).map(([moment, nom]) => {
          const r = repas.trouver({ jour, moment });
          return rangee({
            titre: nom, attributs: `data-moment="${moment}"`,
            detail: r?.lignes.length ? echapper(r.lignes.map((l) => l.nom.split(',')[0]).join(', ')) : '',
            droite: r?.lignes.length ? grammes(totaliser(r.lignes).glucides) : agir('Noter'),
          });
        }).join('')}</div></section>
        <section class="bloc"><div class="titre"><h2>Glucides de mes séances</h2><button type="button" class="lien" data-reperes>Objectifs</button></div>
          ${notees.length > 1 ? '<div class="graphique" data-efforts></div><p class="aide">Glucides par heure de tes séances d’au moins 1\u00a0h à vélo ou en course. Pavé gris\u00a0: l’objectif de la séance.</p>' : ''}
          ${toutes.length ? `<div class="rangees">${toutes.slice(0, DERNIERES).map((s) => {
            const g = lireGlucides(s);
            return rangee({
              tete: embleme(s.sport), titre: titreSeance(s), detail: majuscule(jourLong(s.jour)), attributs: `data-glucides="${echapper(s.cle)}"`,
              droite: g.note ? `<span class="droite"><span class="chiffre">${g.total}\u00a0g</span></span>` : agir('Ajouter'),
            });
          }).join('')}</div><p class="aide">Pour une séance plus ancienne, ouvre-la dans le calendrier.</p>` : '<p class="doux">Tes séances faites apparaîtront ici.</p>'}
        </section>
        <section class="bloc"><div class="titre"><h2>Mes listes</h2><button type="button" class="lien" data-produit="">${ICONES.plus}Produit</button></div>
          ${habituels.length ? repli('habituels', `Repas habituels (${habituels.length})`, habituels.map((h) => rangee({ titre: echapper(h.nom), detail: echapper(h.lignes.map((l) => l.nom.split(',')[0]).join(', ')), attributs: `data-habituel="${h.id}"` })).join('')) : ''}
          ${produitsConnus.length ? repli('produits', `Produits (${produitsConnus.length})`, produitsConnus.map((p) => rangee({ titre: echapper(p.nom), detail: `${nombre(p.glucides)}\u00a0g de glucides pour ${p.unite === 'unite' ? 'l’unité' : `100\u00a0${p.unite}`}`, attributs: `data-produit="${p.aliment}"` })).join('')) : ''}
          ${habituels.length ? '' : '<p class="doux">Pour garder un repas habituel, coche la case en bas de sa fenêtre.</p>'}
        </section>
        <p class="aide source">Ton poids se suit dans <a class="lien" href="#sante">Santé</a>. <span></span></p>
      </main>`;

    const boite = racine.querySelector('[data-efforts]');
    arrets = boite ? [tracerEfforts(boite, notees)] : [];
    const zone = racine.querySelector('.source span');
    lireTable().then(({ source }) => { zone.textContent = `Valeurs des aliments\u00a0: ${source}.`; }).catch(console.error);
  }

  async function surClic({ target }) {
    const { glucides, moment, habituel, produit, reperes } = target.closest('button')?.dataset ?? {};
    if (glucides) await editerGlucides(glucides);
    if (moment) await editerRepas(jour, moment);
    if (habituel) await editerHabituel(habituel);
    if (produit !== undefined) await editerProduit(produit ? produits.trouver({ id: produit }) : null);
    if (reperes !== undefined && await editerReperes()) dessiner();
    const viser = moment ? `[data-moment="${moment}"]` : glucides ? `[data-glucides="${CSS.escape(glucides)}"]` : null;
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
function tracerEfforts(boite, points) {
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
