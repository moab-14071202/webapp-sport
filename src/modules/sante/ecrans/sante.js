import { ligne, plage, ronds, tracer } from '../../../socle/courbes.js';
import { ajouterJours, aujourdhui, dateLongue, jourCourtMois } from '../../../socle/dates.js';
import { activites, mesures, ressentis, suivis } from '../../../socle/donnees.js';
import { etatGarmin } from '../../../socle/garmin.js';
import { ICONES } from '../../../socle/icones.js';
import { moyenne } from '../../../socle/nombres.js';
import { ecrireDuree } from '../../../socle/sports.js';
import { quandModifie } from '../../../socle/suivi.js';
import { echapper, nombre } from '../../../socle/texte.js';
import { lirePoids, lisser } from '../services/recuperation.js';
import { carteFeu, clicFeu, lireFeu, SIGNAUX } from './feu.js';
import { ecrireZone, editerRessenti } from './ressenti.js';

const PERIODES = [[28, '4 semaines'], [91, '3 mois'], [364, '1 an']];
const POINTS = 62; // au-delà, les points se touchent : la ligne suffit
const RUPTURE = 10; // jours sans mesure à partir desquels la ligne s'interrompt
const LISSAGE = 7; // jours
const DOULEURS = 5; // montrées avant de déplier
const ETATS = { bon: ['faite', 'Rien à signaler'], alerte: ['prudence', 'Signal de fatigue'], inconnu: ['inconnu', 'Pas de mesure aujourd’hui'], absent: ['inconnu', 'Pas assez de mesures pour connaître ton habitude'] };
const SOURCES = { sommeil: 'le sommeil', vfc: 'la VFC', fc_repos: 'la FC au repos', poids: 'le poids' };

// Choix gardés tant que l'app est ouverte.
const choix = { jours: 28, ouverts: new Set() };

const kilos = (v) => `${nombre(v.toFixed(1))}\u00a0kg`;
const ms = (v) => `${Math.round(v)}\u00a0ms`;
const bpm = (v) => `${Math.round(v)}\u00a0bpm`;
const minutes = (v) => ecrireDuree(Math.round(v));

/** Les quatre courbes. `points` : [{ jour, valeur, tendance }] sur la période ; `constat` : phrase au-dessus. */
function preparerCourbes(debut, ce) {
  const lignes = mesures.lire().filter((m) => m.jour <= ce).sort((a, b) => a.jour.localeCompare(b.jour));
  const serie = (colonne) => lisser(lignes.filter((m) => m[colonne]).map((m) => ({ jour: m.jour, valeur: m[colonne], mesure: m })), LISSAGE).filter((p) => p.jour >= debut);
  const poids = lisser(lirePoids(lignes, ressentis.lire().filter((r) => r.jour <= ce)), LISSAGE).filter((p) => p.jour >= debut);
  const enMoyenne = (ecrire) => (points) => `<b>${ecrire(moyenne(points.map((p) => p.valeur)))}</b> en moyenne sur la période`;
  return [
    {
      id: 'sommeil', titre: 'Sommeil', points: serie('sommeil'), ecrire: minutes, unite: 60,
      constat: enMoyenne(minutes), aide: 'La ligne est la moyenne des 7 dernières nuits. Les siestes ne sont pas comptées.',
      detail: (p) => (p.mesure.score_sommeil ? `score ${p.mesure.score_sommeil}` : ''),
    },
    {
      id: 'vfc', titre: 'VFC de la nuit', points: serie('vfc').map((p) => ({ ...p, tendance: p.mesure.vfc_semaine ?? p.tendance })), ecrire: ms,
      constat: (points) => `<b>${ms(points.at(-1).tendance)}</b> sur les 7 dernières nuits`,
      aide: 'La variabilité de la fréquence cardiaque baisse souvent avec la fatigue. Bande : ta zone habituelle, calculée par Garmin.',
      bande: [(p) => p.mesure.vfc_basse, (p) => p.mesure.vfc_haute],
    },
    {
      id: 'fc_repos', titre: 'FC au repos', points: serie('fc_repos'), ecrire: bpm, constat: enMoyenne(bpm),
      aide: 'Une hausse de quelques battements accompagne souvent la fatigue ou un début de maladie.',
    },
    {
      id: 'poids', titre: 'Poids', points: poids, ecrire: kilos, constat: (points) => `<b>${kilos(points.at(-1).valeur)}</b> le ${dateLongue(points.at(-1).jour)}`,
      aide: 'Un poids varie d’un jour à l’autre : c’est la ligne, moyenne des 7 derniers jours, qui compte.',
    },
  ];
}

/** Page Santé : feu du jour, signaux, courbes et douleurs. */
export function afficherSante(racine) {
  let arrets = [];

  function partieSignaux({ signaux }) {
    return `
      <section><h2>Les quatre signaux</h2>
        <ul class="signaux">${signaux.map((s) => {
    const [icone, sens] = ETATS[s.etat];
    return `<li class="${s.etat}"><span class="voyant">${ICONES[icone]}</span><span class="texte"><b>${SIGNAUX[s.id].nom}</b><span>${s.valeur === undefined ? sens : SIGNAUX[s.id].etat(s)}</span></span><span class="cache">${sens}</span></li>`;
  }).join('')}</ul>
        <p class="aide">Deux signaux allumés donnent un feu orange, trois un feu rouge. Une douleur suffit : orange dès 3 sur 10, rouge dès 6.
          C’est un repère pour l’entraînement, pas un avis médical.</p>
      </section>`;
  }

  function partieDouleurs(debut) {
    const notees = ressentis.lire().filter((r) => r.jour >= debut && (r.douleur > 0 || r.note)).sort((a, b) => b.jour.localeCompare(a.jour));
    const element = (r) => `<li><button type="button" data-jour="${r.jour}"><span class="texte"><b>${r.douleur > 0 ? `${ecrireZone(r)}, ${r.douleur} sur 10` : 'Note'}</b>
      <span>${dateLongue(r.jour)}${r.note ? ` · ${echapper(r.note)}` : ''}</span></span>${ICONES.suivant}</button></li>`;
    return `
      <section><h2>Douleurs et notes</h2>
        ${notees.length ? `<ul class="lignes">${notees.slice(0, DOULEURS).map(element).join('')}</ul>` : '<p>Rien de noté sur cette période.</p>'}
        ${notees.length > DOULEURS ? `<details data-ouvert="douleurs"${choix.ouverts.has('douleurs') ? ' open' : ''}><summary>Voir les ${notees.length - DOULEURS} plus anciennes</summary><ul class="lignes">${notees.slice(DOULEURS).map(element).join('')}</ul></details>` : ''}
      </section>`;
  }

  function partieChiffres(debut, ce) {
    const jours = new Map();
    const ranger = (jour, valeurs) => { if (jour >= debut && jour <= ce) jours.set(jour, { ...jours.get(jour), ...valeurs }); };
    for (const m of mesures.lire()) if (m.sommeil || m.vfc || m.fc_repos) ranger(m.jour, { sommeil: m.sommeil, score: m.score_sommeil, vfc: m.vfc, fc: m.fc_repos });
    for (const p of lirePoids(mesures.lire(), ressentis.lire())) ranger(p.jour, { poids: p.valeur });
    for (const r of ressentis.lire()) if (r.douleur !== null) ranger(r.jour, { douleur: r.douleur });
    if (!jours.size) return '';
    const colonnes = [['Sommeil', (l) => l.sommeil && ecrireDuree(l.sommeil)], ['Score', (l) => l.score], ['VFC', (l) => l.vfc], ['FC', (l) => l.fc], ['Poids', (l) => l.poids && nombre(l.poids.toFixed(1))], ['Douleur', (l) => l.douleur]];
    return `
      <details data-ouvert="chiffres"${choix.ouverts.has('chiffres') ? ' open' : ''}><summary>Voir les chiffres</summary><div class="defile"><table>
        <thead><tr><th scope="col">Jour</th>${colonnes.map(([nom]) => `<th scope="col">${nom}</th>`).join('')}</tr></thead>
        <tbody>${[...jours].sort(([a], [b]) => b.localeCompare(a)).map(([jour, l]) => `<tr><th scope="row">${jourCourtMois(jour)}</th>${colonnes.map(([, lire]) => `<td>${lire(l) ?? ''}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div></details>`;
  }

  const tracerCourbe = ({ id, titre, points, ecrire, unite, detail, bande }, debut, ce) => tracer(racine.querySelector(`[data-graphique="${id}"]`), {
    nom: `${titre} : ${points.length} mesures, ${ecrire(points.at(-1).tendance)} en moyenne sur 7 jours`,
    periode: [debut, ce],
    points,
    valeurs: points.flatMap((p) => [p.valeur, p.tendance, ...(bande ? bande.map((lire) => lire(p)).filter(Boolean) : [])]),
    unite,
    ecrire: id === 'sommeil' ? minutes : undefined,
    lecture: (p) => `<span class="entier"><b>${ecrire(p.valeur)}</b>${p.jour === ce ? 'Aujourd’hui' : dateLongue(p.jour)}${detail?.(p) ? `, ${detail(p)}` : ''}</span><span>Moyenne sur 7 jours ${ecrire(p.tendance)}</span>`,
    motif: (r) => (bande ? plage(points, ...bande, RUPTURE)(r) : '')
      + (points.length <= POINTS ? ronds(points, (p) => p.valeur, 'seance')(r) : '') + ligne(points, (p) => p.tendance, '', RUPTURE)(r),
    hauteurDe: (p) => (points.length <= POINTS ? p.valeur : p.tendance),
  });

  function dessiner() {
    for (const arreter of arrets) arreter();
    const ce = aujourdhui();
    const debut = ajouterJours(ce, 1 - choix.jours);
    const feu = lireFeu();
    const courbes = preparerCourbes(debut, ce);
    const { muettes = [], jours } = etatGarmin();
    racine.innerHTML = `
      <main class="page analyse sante">
        <header><h1 tabindex="-1">Santé</h1></header>
        ${carteFeu(feu)}
        ${partieSignaux(feu)}
        <div class="filtre"><div class="choix" role="group" aria-label="Période">${PERIODES
    .map(([n, nom]) => `<button type="button" data-jours="${n}" aria-pressed="${n === choix.jours}">${nom}</button>`).join('')}</div></div>
        <section><div class="fiches deux">${courbes.map(({ id, titre, points, constat, aide }) => `
          <article><h2>${titre}</h2>${points.length ? `
            <p class="constat">${constat(points)}</p>
            <div class="graphique" data-graphique="${id}"></div><p class="aide">${aide}</p>`
      : `<p>${id === 'poids' ? 'Aucun poids sur cette période. Ajoute-le avec le bouton de la carte ci-dessus, ou dans Garmin.' : 'Aucune mesure sur cette période.'}</p>`}</article>`).join('')}</div>
          ${partieChiffres(debut, ce)}
          ${jours ? `<p class="aide">L’historique arrive petit à petit : encore ${jours}\u00a0jours à reprendre.</p>` : ''}
          ${muettes.length ? `<p class="aide">Garmin ne donne pas ${muettes.map((m) => SOURCES[m]).join(', ')} pour ce compte.</p>` : ''}
        </section>
        ${partieDouleurs(debut)}
      </main>`;
    arrets = courbes.filter((c) => c.points.length).map((c) => tracerCourbe(c, debut, ce));
  }

  function surClic({ target }) {
    const bouton = target.closest('button');
    if (clicFeu(bouton)) return;
    const { jours, jour } = bouton?.dataset ?? {};
    if (jour) editerRessenti(jour);
    if (!jours) return;
    choix.jours = Number(jours);
    const hauteur = scrollY;
    dessiner();
    scrollTo(0, hauteur);
    racine.querySelector(`[data-jours="${jours}"]`).focus({ preventScroll: true });
  }
  const surDepli = ({ target }) => {
    const { ouvert } = target.dataset ?? {};
    if (ouvert) choix.ouverts[target.open ? 'add' : 'delete'](ouvert);
  };

  dessiner();
  racine.addEventListener('click', surClic);
  racine.addEventListener('toggle', surDepli, true); // cet évènement ne remonte pas
  const arreterSuivi = quandModifie([ressentis, mesures, activites, suivis], dessiner);
  return () => {
    racine.removeEventListener('click', surClic);
    racine.removeEventListener('toggle', surDepli, true);
    arreterSuivi();
    for (const arreter of arrets) arreter();
  };
}
