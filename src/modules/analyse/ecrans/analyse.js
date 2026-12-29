import { chargesParJour, enReprise, lireEfforts, situation, suivreCharge } from '../../../socle/charge.js';
import { barres, ligne, ronds, tracer } from '../../../socle/courbes.js';
import { ajouterJours, aujourdhui, dateLongue, jourCourtMois, lundi, periode as ecrirePeriode } from '../../../socle/dates.js';
import { activites, courses, suivis, tests } from '../../../socle/donnees.js';
import { moyenne } from '../../../socle/nombres.js';
import { ecrireDistance, ecrireDuree, ENTRAINEMENT, nomSport } from '../../../socle/sports.js';
import { quandModifie } from '../../../socle/suivi.js';
import { echapper, nombre } from '../../../socle/texte.js';
import { efficacites, evolution, semaines, tempsParZone, volumes } from '../services/calculs.js';
import { editerTest, partieTests, tracerTests } from './tests.js';

const PERIODES = [[12, '12 semaines'], [26, '6 mois'], [52, '1 an']];
const FILTRES = [['', 'Tous'], ['natation', 'Natation'], ['velo', 'Vélo'], ['course', 'Course']];
const ZONES_FC = ['Échauffement', 'Facile', 'Aérobie', 'Seuil', 'Maximum'];
const ZONES_PUISSANCE = ['Récupération', 'Endurance', 'Tempo', 'Seuil', 'VO2max', 'Anaérobie', 'Sprint'];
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
const choix = { semaines: 12, sport: '', ouverts: new Set() };

const boutons = (nom, legende, options, actif) => `<div class="choix" role="group" aria-label="${legende}">${options
  .map(([valeur, texte]) => `<button type="button" data-${nom}="${valeur}" aria-pressed="${valeur === actif}">${texte}</button>`).join('')}</div>`;
const pourcent = (part) => (part > 0 && part < 0.01 ? '<\u00a01\u00a0%' : `${Math.round(part * 100)}\u00a0%`);
const signe = (part) => `${part < 0 ? '−' : '+'}${nombre(Math.abs(part * 100).toFixed(1))}\u00a0%`;
const cle = (couleur, texte) => `<span class="pastille" style="--sport: ${couleur}">${texte}</span>`;
const heures = (minutes) => ecrireDuree(Math.round(minutes));
const chiffres = (id, entetes, lignes) => `
  <details data-ouvert="${id}"${choix.ouverts.has(id) ? ' open' : ''}><summary>Voir les chiffres</summary><div class="defile"><table>
    <thead><tr>${entetes.map((e) => `<th scope="col">${e}</th>`).join('')}</tr></thead>
    <tbody>${lignes.map(([titre, ...cases]) => `<tr><th scope="row">${titre}</th>${cases.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div></details>`;

/** Écran d'analyse : charge, volume, zones, efficacité et tests. */
export function afficherAnalyse(racine) {
  let arrets = [];

  function preparer() {
    const ce = aujourdhui();
    const toutes = activites.lire();
    const lundis = semaines(ce, choix.semaines);
    const debut = lundis[0];
    const dedans = toutes.filter((a) => a.jour >= debut && a.jour <= ce);
    const filtrees = dedans.filter((a) => (choix.sport ? a.sport === choix.sport : ENTRAINEMENT.includes(a.sport)));
    return { ce, toutes, lundis, debut, dedans, filtrees };
  }

  /* Charge */
  function partieCharge({ toutes, debut, ce, lundis }) {
    const { jours, estimees } = chargesParJour(toutes, lireEfforts(suivis.lire()));
    const suivi = suivreCharge(jours, debut, ce);
    const { aigue, chronique, ratio } = suivi.at(-1);
    const reprise = ratio > 1.3 && enReprise(suivi);
    const [titre, conseil] = SITUATIONS[reprise ? 'reprise' : situation(ratio)] ?? ['Pas encore de repère', 'Il faut 28 jours d’activités pour connaître tes habitudes.'];
    const recentes = estimees.filter((a) => a.jour >= debut).length;
    const parJour = new Map(suivi.map((s) => [s.jour, s]));
    return {
      html: `
        <section><h2>Charge d’entraînement</h2>
          <p class="constat${ratio > 1.3 && !reprise ? ' attention' : ''}"><b>${titre}</b> ${conseil}</p>
          <div class="graphique" data-graphique="charge"></div>
          <p class="aide">7 derniers jours comparés à une semaine moyenne des 28 derniers. Un rapport entre 0,8 et 1,3 est un repère courant, pas une garantie contre la blessure.${recentes ? ` ${recentes > 1 ? `${recentes} séances n’avaient` : 'Une séance n’avait'} pas de charge Garmin\u00a0: elle est estimée avec la durée et l’effort ressenti.` : ''}</p>
          ${chiffres('charge', ['Semaine', '7 jours', 'Habitude', 'Rapport'], [...lundis].reverse().map((l) => {
    const s = parJour.get(ajouterJours(l, 6)) ?? suivi.at(-1);
    return [jourCourtMois(l), Math.round(s.aigue), s.chronique === null ? '' : Math.round(s.chronique), s.ratio === null ? '' : nombre(s.ratio.toFixed(2))];
  }))}
        </section>`,
      tracer: () => tracer(racine.querySelector('[data-graphique="charge"]'), {
        nom: `Charge : ${Math.round(aigue)} sur 7 jours${chronique === null ? '' : `, ${Math.round(chronique)} d’habitude`}`,
        periode: [debut, ce],
        points: suivi,
        valeurs: suivi.flatMap((s) => [s.aigue, s.chronique ?? 0]),
        aZero: true,
        lecture: (s) => `<span class="entier"><b>${s.jour === ce ? 'Aujourd’hui' : dateLongue(s.jour)}</b></span>${cle('var(--accent)', `7 jours ${Math.round(s.aigue)}`)}${s.chronique === null ? '' : `${cle('var(--discret)', `Habitude ${Math.round(s.chronique)}`)}<span>Rapport ${nombre(s.ratio?.toFixed(2) ?? 0)}</span>`}`,
        motif: (r) => ligne(suivi, (s) => s.chronique, 'neutre')(r) + ligne(suivi, (s) => s.aigue)(r),
        hauteurDe: (s) => s.aigue,
      }),
    };
  }

  /* Volume */
  function partieVolume({ filtrees, dedans, lundis, ce, toutes }) {
    const ecartees = !choix.sport && dedans.some((a) => !ENTRAINEMENT.includes(a.sport));
    const liste = volumes(filtrees, lundis);
    const sports = ENTRAINEMENT.filter((s) => liste.some((v) => v.sports[s]));
    const premiere = toutes.map((a) => a.jour).sort()[0];
    const pleines = liste.filter((v) => v.lundi < lundi(ce) && v.lundi >= lundi(premiere)); // la semaine en cours fausserait la moyenne
    const total = (v) => sports.reduce((t, s) => t + (v.sports[s]?.metres ?? 0), 0);
    const metres = choix.sport && moyenne(pleines.map(total));
    const nomSemaine = (l) => (l === lundi(ce) ? 'Cette semaine' : ecrirePeriode(l, ajouterJours(l, 6)));
    const detail = (s, sport) => (s ? `${heures(s.minutes)}${s.metres && sport !== 'muscu' ? `<br>${ecrireDistance(s.metres, sport)}` : ''}` : '');
    return {
      html: `
        <section${choix.sport ? '' : ' class="volumes"'}><h2>Volume</h2>
          ${sports.length ? `
          <p class="constat">${pleines.length ? `<b>${heures(moyenne(pleines.map((v) => v.minutes)))}</b> par semaine en moyenne${metres ? `, ${ecrireDistance(metres, choix.sport)}` : ''}` : 'Première semaine en cours'}</p>
          <div class="graphique" data-graphique="volume"></div>
          ${chiffres('volume', ['Semaine', ...sports.map(nomSport), ...(sports.length > 1 ? ['Total'] : [])], [...liste].reverse().map((v) => [
    jourCourtMois(v.lundi), ...sports.map((s) => detail(v.sports[s], s)), ...(sports.length > 1 ? [v.minutes ? heures(v.minutes) : ''] : []),
  ]))}` : '<p>Aucune séance sur cette période.</p>'}
          ${ecartees ? '<p class="aide">Marche, vélo électrique et petits trajets ne sont pas comptés.</p>' : ''}
        </section>`,
      tracer: () => {
        const boite = racine.querySelector('[data-graphique="volume"]');
        if (!boite) return () => {};
        const points = liste.map((v) => ({ ...v, jour: v.lundi }));
        return tracer(boite, {
          nom: `Volume des ${lundis.length} dernières semaines`,
          periode: [lundis[0], lundis.at(-1)],
          points,
          valeurs: liste.map((v) => v.minutes / 60),
          aZero: true,
          ecrire: (v) => `${nombre(v)}\u00a0h`,
          lecture: (v) => `<span class="entier"><b>${nomSemaine(v.lundi)}</b>${v.minutes ? heures(v.minutes) : 'Aucune séance'}${choix.sport && total(v) ? `, ${ecrireDistance(total(v), choix.sport)}` : ''}</span>${choix.sport ? '' : sports.map((s) => cle(`var(--${s})`, `${nomSport(s)} ${v.sports[s] ? heures(v.sports[s].minutes) : '0'}`)).join('')}`,
          motif: barres(points, (v) => sports.map((s) => [`var(--${s})`, (v.sports[s]?.minutes ?? 0) / 60])),
        });
      },
    };
  }

  /* Zones */
  function partieZones({ filtrees }) {
    const bloc = (titre, noms, z) => `
      <h3>${titre}</h3>
      <table class="zones"><tbody>${z.temps.map((t, i) => `
        <tr><th scope="row"><b>Z${i + 1}</b> ${noms[i] ?? ''}</th><td class="barre"><i style="width: ${(t / Math.max(...z.temps, 1) * 100).toFixed(1)}%"></i></td><td>${heures(t / 60)}</td><td>${pourcent(z.total ? t / z.total : 0)}</td></tr>`).join('')}</tbody></table>`;
    const fc = tempsParZone(filtrees, 'zones_fc');
    const puissance = !choix.sport || choix.sport === 'velo' ? tempsParZone(filtrees.filter((a) => a.sport === 'velo'), 'zones_puissance') : null;
    const facile = fc?.total ? (fc.temps[0] + fc.temps[1]) / fc.total : null;
    return `
      <section><h2>Zones d’intensité</h2>
        ${facile === null ? '<p>Aucune fréquence cardiaque sur cette période.</p>' : `
        <p class="constat"><b>${pourcent(facile)}</b> du temps en zones 1 et 2</p>
        ${bloc('Fréquence cardiaque', ZONES_FC, fc)}`}
        ${puissance?.total ? bloc('Puissance à vélo', ZONES_PUISSANCE, puissance) : ''}
        <p class="aide">Zones réglées dans Garmin Connect. En endurance, on vise souvent autour de 80 % du temps à intensité facile.</p>
      </section>`;
  }

  /* Efficacité */
  function partieEfficacite({ toutes, debut, ce }) {
    const series = Object.keys(EFFICACITE).map((sport) => [sport, efficacites(toutes, sport)]).map(([sport, tous]) => ({
      sport, points: tous.filter((p) => p.jour >= debut), ecart: evolution(tous, debut, ce),
    }));
    return {
      html: `
        <section><h2>Efficacité aérobie</h2>
          <p>À effort cardiaque égal, avances-tu plus vite\u00a0? Plus la courbe monte, mieux c’est.</p>
          <div class="fiches deux">${series.map(({ sport, points, ecart: e }) => {
    const { titre, unite, vide } = EFFICACITE[sport];
    return `
            <article style="--sport: var(--${sport})"><h3>${titre}</h3>${points.length ? `
              <p class="constat">${e === null ? 'Pas encore assez de sorties pour mesurer une évolution' : `<b>${signe(e)}</b> depuis le début de la période`}</p>
              <div class="graphique" data-graphique="${sport}"></div><p class="aide">En ${unite}. La ligne est la moyenne des 28 jours précédents.</p>` : `<p>Il faut ${vide}.</p>`}</article>`;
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
      racine.innerHTML = `<main class="page analyse"><header><h1 tabindex="-1">Analyse</h1></header>
        <p>Tes graphiques apparaîtront ici après le premier import Garmin.</p>${partieTests((id) => choix.ouverts.has(id))}</main>`;
      arrets = tracerTests(racine);
      return;
    }
    const [charge, volume, efficacite] = [partieCharge(donnees), partieVolume(donnees), partieEfficacite(donnees)];
    racine.innerHTML = `
      <main class="page analyse">
        <header><h1 tabindex="-1">Analyse</h1>${boutons('semaines', 'Période', PERIODES, choix.semaines)}</header>
        ${charge.html}
        <div class="filtre">${boutons('sport', 'Sport du volume et des zones', FILTRES, choix.sport)}</div>
        ${volume.html}
        ${partieZones(donnees)}
        ${efficacite.html}
        ${partieTests((id) => choix.ouverts.has(id))}
      </main>`;
    arrets = [charge.tracer(), volume.tracer(), ...efficacite.tracer(), ...tracerTests(racine)];
  }

  async function surClic({ target }) {
    const { semaines: n, sport, nouveau, modifier } = target.closest('button')?.dataset ?? {};
    let viser;
    if (n) {
      choix.semaines = Number(n);
      viser = `[data-semaines="${n}"]`;
    } else if (sport !== undefined) {
      choix.sport = sport;
      viser = `[data-sport="${sport}"]`;
    } else if (nouveau) {
      return editerTest(null, nouveau);
    } else if (modifier) {
      return editerTest(tests.trouver({ id: modifier }));
    } else return;
    const hauteur = scrollY;
    dessiner();
    scrollTo(0, hauteur);
    racine.querySelector(viser).focus({ preventScroll: true });
  }
  const surDepli = ({ target }) => {
    const { ouvert } = target.dataset ?? {};
    if (ouvert) choix.ouverts[target.open ? 'add' : 'delete'](ouvert);
  };

  dessiner();
  racine.addEventListener('click', surClic);
  racine.addEventListener('toggle', surDepli, true); // cet évènement ne remonte pas
  const arreterSuivi = quandModifie([suivis, tests, courses], dessiner);
  return () => {
    racine.removeEventListener('click', surClic);
    racine.removeEventListener('toggle', surDepli, true);
    arreterSuivi();
    for (const arreter of arrets) arreter();
  };
}
