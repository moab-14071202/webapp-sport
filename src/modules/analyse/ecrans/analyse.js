import { chargesParJour, enReprise, lireEfforts, situation, suivreCharge } from '../../../socle/charge.js';
import { aire, dernier, ligne, plage, ronds, tracer } from '../../../socle/courbes.js';
import { ajouterJours, aujourdhui, dateLongue, jourCourtMois, lundi, majuscule, periodeCourte } from '../../../socle/dates.js';
import { activites, courses, suivis, tests } from '../../../socle/donnees.js';
import { zones, ZONES_FC, ZONES_PUISSANCE } from '../../../socle/dessin.js';
import { icone } from '../../../socle/icones.js';
import { ecrireDuree, ENTRAINEMENT, nomSport } from '../../../socle/sports.js';
import { quandModifie } from '../../../socle/suivi.js';
import { echapper, nombre } from '../../../socle/texte.js';
import { efficacites, evolution, semaines, tempsParZone, volumes } from '../services/calculs.js';
import { editerTest, partieTests, tracerTests } from './tests.js';

const PERIODES = [[12, '12 semaines'], [26, '6 mois'], [52, '1 an']];
const FILTRES = [['', 'Tout'], ['natation', 'Natation'], ['velo', 'Vélo'], ['course', 'Course'], ['muscu', 'Muscu']];
/** Ce que l'on suit. `lire(v)` prend la valeur d'une semaine, `unite` celle de l'axe. */
const MESURES = {
  temps: { nom: 'Temps', lire: (v) => v.minutes / 60, ecrire: (v) => (v ? ecrireDuree(Math.round(v * 60)) : '0'), axe: (v) => `${nombre(v)}\u00a0h` },
  distance: { nom: 'Distance', lire: (v) => v.metres / 1000, ecrire: (v) => (v ? `${nombre(v < 100 ? v.toFixed(1) : Math.round(v))}\u00a0km` : '0'), axe: (v) => `${nombre(v)}\u00a0km` },
  charge: { nom: 'Charge', lire: (v) => v.charge, ecrire: (v) => String(Math.round(v)), axe: nombre },
};
const [BAS, HAUT] = [0.8, 1.3]; // bornes courantes du rapport entre la charge récente et l'habitude
const DERNIERS = { 12: '12 dernières semaines', 26: '6 derniers mois', 52: '12 derniers mois' };
const SITUATIONS = {
  allegee: ['Semaine allégée', 'Tu fais moins que d’habitude.'],
  habituelle: ['Dans tes habitudes', 'La fatigue récente suit ton rythme.'],
  hausse: ['En hausse', 'Tu fais nettement plus que d’habitude\u00a0: garde un œil sur la récupération.'],
  forte: ['Forte hausse', 'Tu fais bien plus que d’habitude\u00a0: pense à alléger.'],
  reprise: ['Reprise', 'Tu repars après une pause, donc le rapport grimpe vite. Augmente petit à petit.'],
};
const EFFICACITE = {
  course: { titre: 'Course', unite: 'mètres par battement', vide: 'une sortie en course avec la fréquence cardiaque' },
  velo: { titre: 'Vélo', unite: 'watts par battement par minute', vide: 'une sortie à vélo avec puissance et fréquence cardiaque' },
};

// Choix gardés tant que l'app est ouverte.
const choix = { semaines: 12, sport: '', mesure: 'temps', ouverts: new Set() };

const pourcent = (part) => `${Math.round(part * 100)}\u00a0%`;
const signe = (part) => `${part < 0 ? '−' : '+'}${nombre(Math.abs(part * 100).toFixed(1))}\u00a0%`;
const chiffres = (id, entetes, lignes) => `
  <details data-ouvert="${id}"${choix.ouverts.has(id) ? ' open' : ''}><summary>Voir les chiffres</summary><div class="defile"><table>
    <thead><tr>${entetes.map((e) => `<th scope="col">${e}</th>`).join('')}</tr></thead>
    <tbody>${lignes.map(([titre, ...cases]) => `<tr><th scope="row">${titre}</th>${cases.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div></details>`;

/** Écran d'analyse : suivi par semaine, charge, zones, efficacité et tests. */
export function afficherAnalyse(racine) {
  let arrets = [];

  function preparer() {
    const ce = aujourdhui();
    const toutes = activites.lire();
    const lundis = semaines(ce, choix.semaines);
    const debut = lundis[0];
    const dedans = toutes.filter((a) => a.jour >= debut && a.jour <= ce);
    const filtrees = dedans.filter((a) => (choix.sport ? a.sport === choix.sport : ENTRAINEMENT.includes(a.sport)));
    return { ce, toutes, lundis, debut, filtrees };
  }

  /* Suivi : une mesure, semaine par semaine, comparée à la même durée juste avant */
  function partieSuivi({ toutes, lundis, debut, ce }) {
    const n = choix.semaines;
    if (choix.mesure === 'distance' && ['', 'muscu'].includes(choix.sport)) choix.mesure = 'temps'; // des kilomètres de sports différents ne s'ajoutent pas
    const { lire, ecrire, axe } = MESURES[choix.mesure];
    const compter = (lignes, semainesVues) => {
      const { jours } = chargesParJour(lignes, lireEfforts(suivis.lire()));
      const parSemaine = new Map();
      for (const [jour, charge] of jours) parSemaine.set(lundi(jour), (parSemaine.get(lundi(jour)) ?? 0) + charge);
      return volumes(lignes, semainesVues).map((v) => ({
        jour: v.lundi, minutes: v.minutes, metres: Object.values(v.sports).reduce((t, s) => t + s.metres, 0), charge: parSemaine.get(v.lundi) ?? 0,
      }));
    };
    const sports = choix.sport ? [choix.sport] : ENTRAINEMENT;
    const decalage = -7 * n;
    const avantLundis = lundis.map((l) => ajouterJours(l, decalage));
    const retenues = toutes.filter((a) => sports.includes(a.sport) && a.jour <= ce);
    const semainesDe = (lignes) => compter(lignes.filter((a) => a.jour >= debut), lundis);
    const points = semainesDe(retenues);
    // Même nombre de jours des deux côtés : la semaine en cours n'est pas finie.
    const anciennes = retenues.filter((a) => a.jour >= avantLundis[0] && a.jour <= ajouterJours(ce, decalage));
    const comparable = toutes.some((a) => a.jour < avantLundis[1]) && anciennes.length > 0;
    const avant = comparable ? compter(anciennes, avantLundis) : null;
    const parSport = choix.sport ? [] : ENTRAINEMENT.map((sport) => ({ sport, points: semainesDe(retenues.filter((a) => a.sport === sport)) })).filter((s) => s.points.some(lire));
    const total = (liste) => liste.reduce((t, v) => t + lire(v), 0);
    const nomSemaine = (l) => (l === lundi(ce) ? 'Cette semaine' : majuscule(periodeCourte(l, ajouterJours(l, 6))));
    const vides = !points.some(lire);

    /** Les chiffres au-dessus de la courbe : le total, ou la semaine touchée. */
    const ecrireLecture = (p, vise) => {
      const i = points.indexOf(p);
      const [valeur, ancienne] = vise ? [lire(p), avant && lire(avant[i])] : [total(points), avant && total(avant)];
      const part = ancienne ? valeur / ancienne - 1 : null;
      return `<span class="lue"><span class="cle">${vise ? nomSemaine(p.jour) : DERNIERS[n]}</span><span class="chiffre">${ecrire(valeur)}${part === null ? '' : `<small class="${part < 0 ? 'baisse' : 'hausse'}">${part < 0 ? '−' : '+'}${Math.abs(Math.round(part * 100))}\u00a0%</small>`}</span></span>
        ${avant ? `<span class="lue avant"><span class="cle">${vise ? 'Avant' : 'Période d’avant'}</span><span class="chiffre">${ecrire(ancienne)}</span></span>` : ''}`;
    };
    const ecrireParts = (i) => {
      const valeurs = parSport.map((s) => ({ sport: s.sport, valeur: i === null ? total(s.points) : lire(s.points[i]) }));
      const maxi = Math.max(...valeurs.map((v) => v.valeur)) || 1;
      return valeurs.map(({ sport, valeur }) => `<li data-sport="${sport}">${icone(sport, 20)}<span>${nomSport(sport)}</span><span class="rail"><i style="--l:${(valeur / maxi * 100).toFixed(1)}%"></i></span><b>${ecrire(valeur)}</b></li>`).join('');
    };
    const colonnes = Object.values(MESURES).filter((m) => m !== MESURES.distance || !['', 'muscu'].includes(choix.sport));
    const lignesChiffres = choix.sport
      ? { entetes: ['Semaine', ...colonnes.map((m) => m.nom)], cases: (p) => colonnes.map((m) => m.ecrire(m.lire(p))) }
      : { entetes: ['Semaine', ...parSport.map((s) => nomSport(s.sport)), 'Total'], cases: (p, i) => [...parSport.map((s) => ecrire(lire(s.points[i]))), ecrire(lire(p))] };
    return {
      html: `
        <section class="suivi" data-sport="${choix.sport || 'tous'}">
          ${vides ? '<p class="doux vide">Aucune séance sur cette période.</p>' : `<div class="graphique" data-graphique="suivi"></div>
          ${parSport.length > 1 ? `<ul class="parts">${ecrireParts(null)}</ul>` : ''}
          ${chiffres('suivi', lignesChiffres.entetes, points.map((p, i) => [jourCourtMois(p.jour), ...lignesChiffres.cases(p, i)]).reverse())}`}
          ${toutes.some((a) => a.jour >= debut && !ENTRAINEMENT.includes(a.sport)) && !choix.sport ? '<p class="aide">Marche, vélo électrique et petits trajets ne sont pas comptés.</p>' : ''}
        </section>`,
      tracer: () => {
        const boite = racine.querySelector('[data-graphique="suivi"]');
        if (!boite) return () => {};
        const decales = avant?.map((v, i) => ({ ...v, jour: points[i].jour }));
        const parts = racine.querySelector('.parts');
        return tracer(boite, {
          nom: `${MESURES[choix.mesure].nom} par semaine, ${DERNIERS[n]} : ${ecrire(total(points))}`,
          periode: [lundis[0], lundis.at(-1)],
          points,
          valeurs: [...points, ...(decales ?? [])].map(lire),
          aZero: true,
          ecrire: axe,
          lecture: (p, vise) => {
            if (parts) parts.innerHTML = ecrireParts(vise ? points.indexOf(p) : null);
            return ecrireLecture(p, vise);
          },
          // La semaine en cours n'est pas finie : elle est en pointillé, pour ne pas ressembler à une chute.
          motif: (r) => aire(points.slice(0, -1), lire)(r) + (decales ? ligne(decales, lire, 'ancienne')(r) : '') + ligne(points.slice(0, -1), lire)(r) + ligne(points.slice(-2), lire, 'encours')(r) + dernier(points, lire)(r),
          hauteurDe: lire,
        });
      },
    };
  }

  /* Charge : fatigue des 7 derniers jours, face à l'habitude */
  function partieCharge({ toutes, debut, ce, lundis }) {
    const { jours, estimees } = chargesParJour(toutes, lireEfforts(suivis.lire()));
    const suivi = suivreCharge(jours, debut, ce);
    const { aigue, chronique, ratio } = suivi.at(-1);
    const reprise = ratio > HAUT && enReprise(suivi);
    const [titre, conseil] = SITUATIONS[reprise ? 'reprise' : situation(ratio)] ?? ['Pas encore de repère', 'Il faut 28 jours d’activités pour connaître tes habitudes.'];
    const recentes = estimees.filter((a) => a.jour >= debut).length;
    const parJour = new Map(suivi.map((s) => [s.jour, s]));
    const bornes = [(s) => (s.chronique === null ? null : s.chronique * BAS), (s) => (s.chronique === null ? null : s.chronique * HAUT)];
    return {
      html: `
        <section class="bloc" data-sport="tous"><div class="titre"><h2>Fatigue et habitude</h2></div>
          <p class="phrase${ratio > HAUT && !reprise ? ' attention' : ''}"><b>${titre}.</b> ${conseil}</p>
          <div class="graphique" data-graphique="charge"></div>
          <p class="aide">La ligne\u00a0: ta charge des 7 derniers jours. La bande\u00a0: ce que tu fais d’habitude, d’après les 28 derniers. En rester proche est un repère courant, pas une garantie contre la blessure.${recentes ? ` ${recentes > 1 ? `${recentes} séances n’avaient` : 'Une séance n’avait'} pas de charge Garmin\u00a0: elle est estimée avec la durée et l’effort ressenti.` : ''}</p>
          ${chiffres('charge', ['Semaine', '7 jours', 'Habitude', 'Rapport'], [...lundis].reverse().map((l) => {
    const s = parJour.get(ajouterJours(l, 6)) ?? suivi.at(-1);
    return [jourCourtMois(l), Math.round(s.aigue), s.chronique === null ? '' : Math.round(s.chronique), s.ratio === null ? '' : nombre(s.ratio.toFixed(2))];
  }))}
        </section>`,
      tracer: () => tracer(racine.querySelector('[data-graphique="charge"]'), {
        nom: `Charge : ${Math.round(aigue)} sur 7 jours${chronique === null ? '' : `, ${Math.round(chronique)} d’habitude`}`,
        periode: [debut, ce],
        points: suivi,
        valeurs: suivi.flatMap((s) => [s.aigue, bornes[1](s) ?? 0]),
        aZero: true,
        lecture: (s) => `<span><b>${s.jour === ce ? 'Aujourd’hui' : dateLongue(s.jour)}</b>${Math.round(s.aigue)} sur 7 jours${s.chronique === null ? '' : `, ${Math.round(s.chronique)} d’habitude`}${s.ratio === null ? '' : ` (rapport ${nombre(s.ratio.toFixed(2))})`}</span>`,
        motif: (r) => plage(suivi, ...bornes)(r) + ligne(suivi, (s) => s.aigue)(r) + dernier(suivi, (s) => s.aigue)(r),
        hauteurDe: (s) => s.aigue,
      }),
    };
  }

  /* Zones */
  function partieZones({ filtrees }) {
    const fc = tempsParZone(filtrees, 'zones_fc');
    const puissance = !choix.sport || choix.sport === 'velo' ? tempsParZone(filtrees.filter((a) => a.sport === 'velo'), 'zones_puissance') : null;
    const facile = fc?.total ? (fc.temps[0] + fc.temps[1]) / fc.total : null;
    return `
      <section class="bloc"><div class="titre"><h2>Intensité${choix.sport ? `, ${nomSport(choix.sport).toLowerCase()}` : ''}</h2></div>
        ${facile === null ? '<p class="doux">Aucune fréquence cardiaque sur cette période.</p>' : `
        <p class="phrase"><b>${pourcent(facile)} du temps à intensité facile.</b> En endurance, on vise souvent autour de 80\u00a0%.</p>
        ${zones(fc.temps, ZONES_FC)}`}
        ${puissance?.total ? `<h3 class="partie">Puissance à vélo</h3>${zones(puissance.temps, ZONES_PUISSANCE)}` : ''}
        <p class="aide">Zones réglées dans Garmin Connect. Facile\u00a0: zones cardiaques 1 et 2.</p>
      </section>`;
  }

  /* Efficacité */
  function partieEfficacite({ toutes, debut, ce }) {
    const series = Object.keys(EFFICACITE).map((sport) => [sport, efficacites(toutes, sport)]).map(([sport, tous]) => ({
      sport, points: tous.filter((p) => p.jour >= debut), ecart: evolution(tous, debut, ce),
    }));
    return {
      html: `
        <section class="bloc"><div class="titre"><h2>Efficacité</h2></div>
          <p class="phrase">À effort cardiaque égal, avances-tu plus vite\u00a0? Plus la courbe monte, mieux c’est.</p>
          <div class="petits">${series.map(({ sport, points, ecart: e }) => {
    const { titre, unite, vide } = EFFICACITE[sport];
    return `
            <article data-sport="${sport}"><h3>${icone(sport, 20)}${titre}</h3>${points.length ? `
              <p class="constat">${e === null ? 'Pas encore assez de sorties pour mesurer une évolution' : `<b>${signe(e)}</b> depuis le début de la période`}</p>
              <div class="graphique" data-graphique="${sport}"></div><p class="aide">En ${unite}. La ligne est la moyenne des 28 jours précédents.</p>` : `<p class="doux">Il faut ${vide}.</p>`}</article>`;
  }).join('')}</div>
          <p class="aide">Seules les sorties régulières d’au moins 30 minutes comptent\u00a0: fractionnés et trails sont écartés. La chaleur, le vent et le relief jouent aussi.</p>
        </section>`,
      tracer: () => series.filter((s) => s.points.length).map(({ sport, points }) => {
        const { titre, unite } = EFFICACITE[sport];
        const ecrire = (v) => nombre(v.toFixed(2));
        return tracer(racine.querySelector(`[data-graphique="${sport}"]`), {
          nom: `Efficacité, ${titre} : ${points.length} sorties, ${ecrire(points.at(-1).tendance)} ${unite} en moyenne récente`,
          periode: [debut, ce],
          points,
          valeurs: points.flatMap((p) => [p.valeur, p.tendance]),
          ecrire,
          lecture: (p) => `<span class="entier"><b>${ecrire(p.valeur)}</b>${dateLongue(p.jour)}, ${echapper(p.nom ?? titre)}</span><span>Moyenne sur 28 jours ${ecrire(p.tendance)}</span>`,
          motif: (r) => ronds(points, (p) => p.valeur, 'seance')(r) + ligne(points, (p) => p.tendance, '', 28)(r),
          hauteurDe: (p) => p.valeur,
        });
      }),
    };
  }

  function dessiner() {
    for (const arreter of arrets) arreter();
    const donnees = preparer();
    if (!donnees.toutes.length) {
      racine.innerHTML = `<main class="page analyse"><h1 tabindex="-1">Analyse</h1>
        <p class="phrase vide">Tes graphiques apparaîtront ici après le premier import Garmin.</p>${partieTests((id) => choix.ouverts.has(id))}</main>`;
      arrets = tracerTests(racine);
      return;
    }
    const suivi = partieSuivi(donnees); // d'abord : il peut changer la mesure choisie
    const [charge, efficacite] = [partieCharge(donnees), partieEfficacite(donnees)];
    racine.innerHTML = `
      <main class="page analyse">
        <h1 tabindex="-1">Analyse</h1>
        <div class="choix-sport" role="group" aria-label="Sport">${FILTRES.map(([sport, nom]) => `<button type="button" data-filtre="${sport}" data-sport="${sport || 'tous'}" aria-pressed="${sport === choix.sport}">${icone(sport || 'analyse')}${nom}</button>`).join('')}</div>
        <div class="onglets-mesure"><span role="group" aria-label="Mesure">${Object.entries(MESURES).filter(([m]) => m !== 'distance' || !['', 'muscu'].includes(choix.sport)).map(([m, { nom }]) => `<button type="button" data-mesure="${m}" aria-pressed="${m === choix.mesure}">${nom}</button>`).join('')}</span>
          <select name="semaines" aria-label="Période">${PERIODES.map(([n, nom]) => `<option value="${n}"${n === choix.semaines ? ' selected' : ''}>${nom}</option>`).join('')}</select></div>
        ${suivi.html}
        <div class="duo egal">${charge.html}${partieZones(donnees)}</div>
        ${efficacite.html}
        ${partieTests((id) => choix.ouverts.has(id))}
      </main>`;
    arrets = [suivi.tracer(), charge.tracer(), ...efficacite.tracer(), ...tracerTests(racine)];
  }

  /** Redessine sans bouger la page, et rend le focus au bouton touché. */
  function changer(viser) {
    const hauteur = scrollY;
    dessiner();
    scrollTo(0, hauteur);
    racine.querySelector(viser)?.focus({ preventScroll: true });
  }

  function surClic({ target }) {
    const { filtre, mesure, nouveau, modifier } = target.closest('button')?.dataset ?? {};
    if (nouveau) editerTest(null, nouveau);
    else if (modifier) editerTest(tests.trouver({ id: modifier }));
    else if (filtre !== undefined) {
      choix.sport = filtre;
      changer(`[data-filtre="${filtre}"]`);
    } else if (mesure) {
      choix.mesure = mesure;
      changer(`[data-mesure="${mesure}"]`);
    }
  }
  function surChangement({ target }) {
    if (target.name !== 'semaines') return;
    choix.semaines = Number(target.value);
    changer('[name=semaines]');
  }
  const surDepli = ({ target }) => {
    const { ouvert } = target.dataset ?? {};
    if (ouvert) choix.ouverts[target.open ? 'add' : 'delete'](ouvert);
  };

  dessiner();
  racine.addEventListener('click', surClic);
  racine.addEventListener('change', surChangement);
  racine.addEventListener('toggle', surDepli, true); // cet évènement ne remonte pas
  const arreterSuivi = quandModifie([suivis, tests, courses], dessiner);
  return () => {
    racine.removeEventListener('click', surClic);
    racine.removeEventListener('change', surChangement);
    racine.removeEventListener('toggle', surDepli, true);
    arreterSuivi();
    for (const arreter of arrets) arreter();
  };
}
