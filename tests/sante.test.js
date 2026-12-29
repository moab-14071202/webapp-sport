import assert from 'node:assert/strict';
import test from 'node:test';
import { decider, lireDouleur, lirePoids, lireSignaux, lisser } from '../src/modules/sante/services/recuperation.js';
import { alleger, enRepos, jourLibre } from '../src/modules/planification/services/planning.js';
import { ajouterJours, joursDepuis } from '../src/socle/dates.js';

const CE = '2027-01-20';
const normal = { sommeil: 450, score_sommeil: 80, vfc: 60, vfc_semaine: 60, vfc_basse: 52, vfc_haute: 70, fc_repos: 48 };
/** 29 jours de mesures normales, le dernier complété par `plus`. */
const mois = (plus = {}, base = normal) => joursDepuis(ajouterJours(CE, -28), 29).map((jour) => ({ jour, ...base, ...(jour === CE && plus) }));
const calme = { ratio: 1, reprise: false };
const etats = (mesures, charge = calme) => Object.fromEntries(lireSignaux(mesures, CE, charge).map((s) => [s.id, s.etat]));
const feu = (mesures, { charge = calme, ressentis = [] } = {}) => decider(lireSignaux(mesures, CE, charge), lireDouleur(ressentis, CE));
const douleur = (jour, note, zone = 'Genou', cote = 'droit') => ({ jour, douleur: note, zone, cote });

test('signaux : chaque seuil, juste avant et juste après', () => {
  assert.deepEqual(etats(mois()), { vfc: 'bon', fc_repos: 'bon', sommeil: 'bon', charge: 'bon' });
  assert.equal(etats(mois({ vfc_semaine: 52 })).vfc, 'bon');
  assert.equal(etats(mois({ vfc_semaine: 51 })).vfc, 'alerte');
  assert.equal(etats(mois({ vfc: 30 })).vfc, 'bon', 'une seule mauvaise nuit ne suffit pas');
  assert.equal(etats(mois({ fc_repos: 52 })).fc_repos, 'bon');
  assert.equal(etats(mois({ fc_repos: 53 })).fc_repos, 'alerte');
  assert.equal(etats(mois({ sommeil: 360 })).sommeil, 'bon');
  assert.equal(etats(mois({ sommeil: 359 })).sommeil, 'alerte');
  assert.equal(etats(mois(), { ratio: 1.3, reprise: false }).charge, 'bon');
  assert.equal(etats(mois(), { ratio: 1.31, reprise: false }).charge, 'alerte');
});

test('signaux : inconnu si la mesure manque aujourd’hui, absent si la montre ne la donne jamais', () => {
  const sans = mois({ vfc: null, vfc_semaine: null, vfc_basse: null, fc_repos: null, sommeil: null });
  assert.deepEqual(etats(sans), { vfc: 'inconnu', fc_repos: 'inconnu', sommeil: 'inconnu', charge: 'bon' });
  assert.equal(etats(mois({}, { ...normal, vfc: null, vfc_semaine: null, vfc_basse: null })).vfc, 'absent');
  assert.equal(etats(mois().slice(-4)).fc_repos, 'absent', 'trois jours ne font pas une habitude');
  assert.equal(etats([], { ratio: null, reprise: false }).charge, 'absent');
});

test('feu : deux signaux donnent orange, trois donnent rouge', () => {
  assert.equal(feu(mois()).couleur, 'vert');
  assert.equal(feu(mois({ sommeil: 300 })).couleur, 'vert');
  assert.equal(feu(mois({ sommeil: 300, fc_repos: 56 })).couleur, 'orange');
  assert.equal(feu(mois({ sommeil: 300 }), { charge: { ratio: 1.6, reprise: true } }).couleur, 'orange');
  assert.equal(feu(mois({ sommeil: 300, fc_repos: 56, vfc_semaine: 40 })).couleur, 'rouge');
});

test('feu : une douleur suffit, orange dès 3 et rouge dès 6', () => {
  const avec = (note) => feu(mois(), { ressentis: [douleur(CE, note)] }).couleur;
  assert.deepEqual([0, 2, 3, 5, 6, 10].map(avec), ['vert', 'vert', 'orange', 'orange', 'rouge', 'rouge']);
  assert.equal(feu([], { ressentis: [douleur(CE, 6)] }).couleur, 'rouge', 'même sans aucune mesure');
});

test('feu : gris plutôt que vert quand on ne peut pas savoir', () => {
  assert.deepEqual(feu([]), { couleur: 'gris', raison: 'nuit' });
  assert.deepEqual(feu(mois().slice(0, -1)), { couleur: 'gris', raison: 'nuit' }, 'la nuit n’est pas encore arrivée');
  assert.equal(feu(mois({ vfc_semaine: null })).couleur, 'vert', 'un seul trou ne pourrait pas changer la couleur');
  assert.deepEqual(feu(mois({ vfc_semaine: null, sommeil: 300 })), { couleur: 'gris', raison: 'mesures' });
  assert.equal(feu(mois({}, { ...normal, vfc: null, vfc_semaine: null, vfc_basse: null })).couleur, 'vert', 'une montre sans VFC peut donner un feu vert');
});

test('douleur : redemandée pendant une semaine, puis oubliée', () => {
  const hier = [douleur('2027-01-19', 6)];
  assert.deepEqual(feu(mois(), { ressentis: hier }), { couleur: 'gris', raison: 'douleur' });
  assert.equal(feu(mois(), { ressentis: [...hier, { ...douleur(CE, 0), zone: null, cote: null }] }).couleur, 'vert');
  assert.equal(feu(mois(), { ressentis: [douleur('2027-01-12', 6)] }).couleur, 'vert');
  assert.equal(feu(mois(), { ressentis: [douleur('2027-01-19', 2)] }).couleur, 'vert');
  assert.equal(lireDouleur([{ jour: CE, douleur: null }, ...hier], CE).aConfirmer, true, 'noter son poids ne répond pas à la question');
  assert.equal(lireDouleur([], CE), null);
});

test('douleur durable : au même endroit depuis une semaine', () => {
  const suite = (...lignes) => lireDouleur(lignes, CE).durable;
  assert.equal(suite(douleur('2027-01-13', 3), douleur('2027-01-16', 4), douleur(CE, 3)), true);
  assert.equal(suite(douleur('2027-01-14', 3), douleur(CE, 3)), false);
  assert.equal(suite(douleur('2027-01-13', 3), douleur('2027-01-16', 0, null, null), douleur(CE, 3)), false, 'partie entre-temps');
  assert.equal(suite(douleur('2027-01-13', 3, 'Mollet'), douleur(CE, 3)), false);
  assert.equal(suite(douleur('2027-01-05', 3), douleur(CE, 3)), false, 'plus d’une semaine sans nouvelles');
});

test('poids : la saisie passe avant Garmin ; tendance sur 7 jours', () => {
  const points = lirePoids([{ jour: '2027-01-01', poids: 71 }, { jour: '2027-01-08', poids: 70.4 }, { jour: '2027-01-02', poids: null }],
    [{ jour: '2027-01-08', poids: 70 }, { jour: '2027-01-07', poids: 72 }, { jour: '2027-01-09', poids: null }]);
  assert.deepEqual(points, [{ jour: '2027-01-01', valeur: 71 }, { jour: '2027-01-07', valeur: 72 }, { jour: '2027-01-08', valeur: 70 }]);
  assert.deepEqual(lisser(points, 7).map((p) => p.tendance), [71, 71.5, 71]);
});

test('séance allégée : plus courte, facile, et le prévu reste noté', () => {
  const s = { id: 'x', jour: CE, ordre: 0, sport: 'course', type: 'Seuil', duree: 60, cible: '4:30/km', lieu: null, note: 'Piste', statut: 'prevue', programme: null, contenu: [{ repetitions: 3, valeur: 10, unite: 'min', consigne: null, recup: 2, uniteRecup: 'min' }] };
  const l = alleger(s, 'Seuil');
  assert.deepEqual([l.duree, l.type, l.contenu.length], [35, 'Récupération', 0]);
  assert.equal(l.note, 'Piste\nPrévu au départ : Seuil, 1 h, 4:30/km, 3 × 10 min, récup 2 min');
  assert.equal(alleger(l, 'Récupération').note, l.note, 'une seule trace');
  assert.equal(alleger({ ...s, duree: 10 }, 'Seuil').duree, 10);
  assert.equal(alleger({ ...s, duree: null }, 'Seuil').duree, null);
  assert.equal(alleger({ ...s, sport: 'natation' }, 'Seuil').type, 'Technique');
  assert.deepEqual([enRepos(s, 'Seuil').sport, enRepos(s, 'Seuil').duree], ['repos', null]);
});

test('premier jour libre dans la semaine', () => {
  const s = (jour, sport = 'velo') => ({ jour, sport });
  assert.equal(jourLibre([s('2027-01-21'), s('2027-01-22', 'repos')], CE), '2027-01-22');
  assert.equal(jourLibre(joursDepuis('2027-01-21', 6).map((j) => s(j)), CE), undefined);
});
