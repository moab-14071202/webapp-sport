// Rapprochement du prévu et du réalisé : fonctions sans effet, sur des lignes déjà lues.
import { ecart } from '../../../socle/dates.js';
import { ecrireDuree, SPORTS } from './planning.js';
import { nombre } from '../../../socle/texte.js';

export const PART_FAITE = 0.8; // part de la durée prévue à partir de laquelle une séance est faite

export const nomSport = (sport) => SPORTS[sport]?.nom ?? 'Autre';
const minutes = (activites) => Math.round(activites.reduce((t, a) => t + a.duree, 0) / 60);

/** Regroupe des lignes par valeur de `cle(ligne)`. */
const grouper = (lignes, cle) => {
  const groupes = new Map();
  for (const l of lignes) groupes.set(cle(l), [...(groupes.get(cle(l)) ?? []), l]);
  return groupes;
};

/**
 * Lie les activités aux séances d'un même jour et d'un même sport. Un lien choisi à la main passe avant tout.
 * `muscuFaite(jour, programme)` : vrai si le journal de musculation contient cette séance ; `aujourdhui` : AAAA-MM-JJ.
 * Renvoie { seances: Map(id → { statut, activites, duree }), horsPlan: activités sans séance } ; `duree` en minutes.
 */
export function rapprocher({ seances, activites, suivis, muscuFaite = () => false, aujourdhui }) {
  const choix = new Map(suivis.map((s) => [s.activite, s]));
  const parId = new Map(seances.map((s) => [s.id, s]));
  const liens = new Map(seances.map((s) => [s.id, []]));
  const horsPlan = [];
  const libres = [];
  for (const a of activites) {
    const { seance, hors_plan: seule } = choix.get(a.id) ?? {};
    if (seule) horsPlan.push(a);
    else if (parId.has(seance)) liens.get(seance).push(a);
    else libres.push(a);
  }

  const cle = (l) => `${l.jour}/${l.sport}`;
  const prevues = grouper(seances.filter((s) => s.sport !== 'repos'), cle);
  for (const [groupe, siennes] of grouper(libres, cle)) {
    const candidates = prevues.get(groupe) ?? [];
    let restantes = [...siennes].sort((a, b) => a.debut - b.debut);
    // D'abord une activité par séance, en commençant par les durées les plus proches.
    const paires = candidates.filter((s) => !liens.get(s.id).length).flatMap((s) => restantes.map((a) => ({
      s, a, distance: s.duree ? Math.abs(s.duree - a.duree / 60) : Infinity,
    }))).sort((x, y) => (x.distance === y.distance ? 0 : x.distance - y.distance) || x.s.ordre - y.s.ordre || x.a.debut - y.a.debut);
    for (const { s, a } of paires) {
      if (liens.get(s.id).length || !restantes.includes(a)) continue;
      liens.get(s.id).push(a);
      restantes = restantes.filter((r) => r !== a);
    }
    // Puis les morceaux d'une même séance, par exemple un échauffement enregistré à part : ils rapprochent du prévu.
    for (const a of restantes) {
      const manque = (s) => s.duree - minutes(liens.get(s.id));
      const s = candidates.filter((c) => c.duree && manque(c) > 0 && Math.abs(manque(c) - a.duree / 60) < manque(c))
        .sort((x, y) => manque(y) - manque(x))[0];
      if (s) liens.get(s.id).push(a);
      else horsPlan.push(a);
    }
  }

  const resultat = new Map();
  for (const s of seances) {
    const siennes = liens.get(s.id).sort((a, b) => a.debut - b.debut);
    resultat.set(s.id, { statut: statutDe(s, siennes, muscuFaite, aujourdhui), activites: siennes, duree: minutes(siennes) });
  }
  return { seances: resultat, horsPlan: horsPlan.sort((a, b) => a.debut - b.debut) };
}

/** Statut : celui choisi à la main, sinon déduit du réalisé. Une séance du jour reste « prévue » jusqu'au lendemain. */
function statutDe(seance, activites, muscuFaite, aujourdhui) {
  if (seance.statut !== 'prevue' || seance.sport === 'repos') return seance.statut;
  if (activites.length) {
    // En musculation, la durée d'un programme n'est qu'une estimation : venir suffit.
    return !seance.duree || seance.sport === 'muscu' || minutes(activites) >= seance.duree * PART_FAITE ? 'faite' : 'partielle';
  }
  if (seance.sport === 'muscu' && muscuFaite(seance.jour, seance.programme)) return 'faite';
  return ecart(seance.jour, aujourdhui) > 0 ? 'manquee' : 'prevue';
}

/** Réalisé d'une période, sous la forme attendue par `volume` : activités, et séances déclarées faites sans activité. */
export function realise(seances, activites, liens) {
  return [
    ...activites.map((a) => ({ sport: a.sport, duree: Math.round(a.duree / 60) })),
    ...seances.filter((s) => liens.get(s.id)?.statut === 'faite' && !liens.get(s.id).activites.length),
  ];
}

const deuxChiffres = (n) => String(n).padStart(2, '0');

/** 725 s → « 12:05 », 3725 s → « 1:02:05 ». */
export function ecrireTemps(secondes) {
  const [h, m, s] = [Math.floor(secondes / 3600), Math.floor(secondes / 60) % 60, Math.round(secondes) % 60];
  return h ? `${h}:${deuxChiffres(m)}:${deuxChiffres(s)}` : `${m}:${deuxChiffres(s)}`;
}

export const ecrireDistance = (metres, sport) => (sport === 'natation' || metres < 1000
  ? `${Math.round(metres)}\u00a0m`
  : `${nombre((metres / 1000).toFixed(metres < 100000 ? 1 : 0))}\u00a0km`);

/** Allure en course (min/km) et en natation (min/100 m), vitesse à vélo ; vide si elle n'a pas de sens. */
export function ecrireAllure({ sport, distance, duree }) {
  if (!distance || !duree) return '';
  if (sport === 'velo') return `${nombre((distance / duree * 3.6).toFixed(1))}\u00a0km/h`;
  if (sport === 'course') return `${ecrireTemps(Math.round(duree / distance * 1000))}/km`;
  if (sport === 'natation') return `${ecrireTemps(Math.round(duree / distance * 100))}/100\u00a0m`;
  return '';
}

/** « 52 min · 10,4 km · 5:00/km » */
export const resumeActivite = (a) => [
  ecrireDuree(Math.max(1, Math.round(a.duree / 60))), a.distance && a.sport !== 'muscu' && ecrireDistance(a.distance, a.sport), ecrireAllure(a),
].filter(Boolean).join(' · ');
