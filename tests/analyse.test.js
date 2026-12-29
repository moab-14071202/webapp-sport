import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cssDepuis, efficacites, evolution, ftpDepuis, resultats, semaines, tempsParZone, volumes,
} from '../src/modules/analyse/services/calculs.js';
import { chargesParJour, enReprise, situation, suivreCharge } from '../src/socle/charge.js';
import { ajouterJours, joursDepuis } from '../src/socle/dates.js';
import { graduer } from '../src/socle/graphique.js';

let numero = 0;
const activite = (jour, sport, min, plus = {}) => ({
  id: String(++numero), jour, debut: Date.parse(`${jour}T08:00:00Z`), sport, type: null, nom: sport, duree: min * 60, distance: null,
  fc_moyenne: null, puissance_moyenne: null, puissance_normalisee: null, charge: null, zones_fc: null, zones_puissance: null, ...plus,
});
const proche = (a, b, marge = 1e-6) => assert.ok(Math.abs(a - b) < marge, `${a} au lieu de ${b}`);
const sansEffort = () => null;

test('les semaines commencent le lundi et finissent par celle du jour', () => {
  assert.deepEqual(semaines('2027-01-03', 3), ['2026-12-14', '2026-12-21', '2026-12-28']); // un dimanche
  assert.deepEqual(semaines('2027-01-04', 2), ['2026-12-28', '2027-01-04']);
});

test('volume d’une semaine type, par sport', () => {
  const v = volumes([
    activite('2026-12-28', 'velo', 52.8, { distance: 20310 }), activite('2026-12-29', 'natation', 45, { distance: 2000 }),
    activite('2026-12-30', 'course', 50, { distance: 10000 }), activite('2027-01-03', 'course', 90, { distance: 17500 }),
    activite('2027-01-01', 'muscu', 40), activite('2027-01-01', 'autre', 60, { distance: 5000 }), activite('2027-01-04', 'course', 30),
  ], ['2026-12-21', '2026-12-28']);
  assert.deepEqual(v[0], { lundi: '2026-12-21', minutes: 0, sports: {} });
  assert.equal(v[1].minutes, 53 + 45 + 140 + 40, 'une marche et la semaine suivante ne comptent pas');
  assert.deepEqual(v[1].sports.course, { minutes: 140, metres: 27500, seances: 2 });
  assert.deepEqual(v[1].sports.velo, { minutes: 53, metres: 20310, seances: 1 });
});

test('temps par zone : les séances sans mesure ne comptent pas', () => {
  const liste = [activite('2027-01-04', 'course', 60, { zones_fc: [600, 1800, 900, 300, 0] }), activite('2027-01-05', 'velo', 60, { zones_fc: [0, 3000, 600, 0, 0] }), activite('2027-01-06', 'course', 60)];
  assert.deepEqual(tempsParZone(liste, 'zones_fc'), { temps: [600, 4800, 1500, 300, 0], total: 7200, seances: 2 });
  assert.equal(tempsParZone(liste, 'zones_puissance'), null);
});

test('charge aiguë, chronique et ratio', () => {
  const debut = '2026-12-01';
  const jours = new Map(joursDepuis(debut, 28).map((j) => [j, 50])); // 50 par jour pendant 4 semaines
  for (const j of joursDepuis('2026-12-29', 7)) jours.set(j, 100); // puis une semaine double
  const suivi = suivreCharge(jours, '2026-12-27', '2027-01-04');
  assert.deepEqual(suivi[0], { jour: '2026-12-27', aigue: 350, chronique: null, ratio: null }, 'pas encore 28 jours');
  assert.deepEqual(suivi[1], { jour: '2026-12-28', aigue: 350, chronique: 350, ratio: 1 });
  const fin = suivi.at(-1);
  assert.equal(fin.aigue, 700);
  assert.equal(fin.chronique, (21 * 50 + 700) / 4);
  proche(fin.ratio, 1.6);
  assert.equal(suivreCharge(new Map(), debut, debut)[0].ratio, null);
});

test('reprise : une semaine sans charge dans les 28 derniers jours', () => {
  const jours = new Map([...joursDepuis('2026-10-01', 60), ...joursDepuis('2026-12-08', 10)].map((j) => [j, 50])); // arrêt du 30 novembre au 7 décembre
  assert.equal(enReprise(suivreCharge(jours, '2026-10-20', '2026-11-29')), false);
  assert.equal(enReprise(suivreCharge(jours, '2026-10-20', '2026-12-17')), true);
  assert.equal(enReprise(suivreCharge(jours, '2026-10-20', '2027-01-04')), true);
});

test('situation d’après le ratio', () => {
  assert.deepEqual([0, 0.79, 0.8, 1, 1.3, 1.31, 1.5, 2, null].map(situation), ['allegee', 'allegee', 'habituelle', 'habituelle', 'habituelle', 'hausse', 'forte', 'forte', null]);
});

test('charge absente : estimée avec la durée et l’effort, à l’échelle de la personne', () => {
  const effort = (a) => a.effort ?? null;
  const connues = joursDepuis('2027-01-04', 5).map((j) => activite(j, 'course', 60, { charge: 120, effort: 4 })); // 0,5 par minute et par point
  const { jours, estimees } = chargesParJour([...connues, activite('2027-01-10', 'natation', 40, { effort: 6 }), activite('2027-01-11', 'autre', 60)], effort);
  assert.equal(jours.get('2027-01-04'), 120);
  proche(jours.get('2027-01-10'), 40 * 6 * 0.5);
  assert.equal(jours.has('2027-01-11'), false, 'une marche sans charge ne compte pas');
  assert.equal(estimees.length, 1);
  proche(chargesParJour([activite('2027-01-10', 'natation', 50)], sansEffort).jours.get('2027-01-10'), 50 * 4 * 0.3);
});

test('une charge de zéro donnée par la montre n’est pas remplacée ; deux séances d’un jour s’ajoutent', () => {
  const { jours, estimees } = chargesParJour([activite('2027-01-04', 'course', 60, { charge: 0 }), activite('2027-01-04', 'velo', 60, { charge: 54 })], sansEffort);
  assert.equal(jours.get('2027-01-04'), 54);
  assert.equal(estimees.length, 0);
});

test('efficacité aérobie : mètres par battement en course, watts par battement à vélo', () => {
  const [course] = efficacites([activite('2027-01-04', 'course', 50, { distance: 10000, fc_moyenne: 150 })], 'course');
  proche(course.valeur, 200 / 150); // 200 m par minute
  const [velo] = efficacites([activite('2027-01-04', 'velo', 60, { puissance_moyenne: 79, puissance_normalisee: 92, fc_moyenne: 147 })], 'velo');
  proche(velo.valeur, 92 / 147);
});

test('efficacité : seules les sorties régulières et assez longues sont comparées', () => {
  const base = { distance: 10000, fc_moyenne: 150 };
  const retenues = efficacites([
    activite('2027-01-04', 'course', 50, { ...base, zones_fc: [500, 1500, 500, 500, 0] }),
    activite('2027-01-05', 'course', 50, { ...base, zones_fc: [500, 500, 500, 1000, 500] }), // fractionné
    activite('2027-01-06', 'course', 29, base), // trop courte
    activite('2027-01-07', 'course', 50, { ...base, type: 'trail_running' }),
    activite('2027-01-08', 'course', 50, { distance: 10000 }), // sans cardio
  ], 'course');
  assert.deepEqual(retenues.map((p) => p.jour), ['2027-01-04']);
});

test('tendance sur 28 jours et évolution sur la période', () => {
  const sorties = joursDepuis('2027-01-04', 84).filter((_, i) => i % 7 === 0)
    .map((j, i) => activite(j, 'velo', 60, { puissance_normalisee: i < 6 ? 140 : 154, fc_moyenne: 140 }));
  const points = efficacites(sorties, 'velo');
  proche(points[0].tendance, 1);
  proche(points[7].tendance, (1 + 1 + 1.1 + 1.1) / 4);
  const fin = ajouterJours('2027-01-04', 83);
  proche(evolution(points, '2027-01-04', fin), 0.1);
  assert.equal(evolution(points.slice(0, 5), '2027-01-04', fin), null, 'pas assez de sorties récentes');
  assert.equal(evolution(points, '2027-01-04', '2027-02-20'), null, 'période trop courte');
});

test('tests de forme : calculs et 10 km de course officielle', () => {
  assert.equal(cssDepuis(420, 200), 110);
  assert.equal(cssDepuis(200, 420), null);
  assert.equal(ftpDepuis(220), 209);
  const liste = resultats('10km', [{ id: 'a', type: '10km', jour: '2027-02-01', valeur: '2700.0', note: null }, { id: 'b', type: 'ftp', jour: '2027-01-01', valeur: 200, note: null }],
    [{ nom: 'Corrida', jour: '2026-12-20', format: '10 km', resultat: 2760 }, { nom: 'Semi', jour: '2026-11-01', format: 'Semi-marathon', resultat: 6000 }, { nom: 'À venir', jour: '2027-05-01', format: '10 km', resultat: null }]);
  assert.deepEqual(liste.map((r) => [r.jour, r.valeur, r.id]), [['2026-12-20', 2760, undefined], ['2027-02-01', 2700, 'a']]);
});

test('graduations rondes', () => {
  assert.deepEqual(graduer(0, 7.4), [0, 2.5, 5, 7.5]);
  assert.deepEqual(graduer(0, 420), [0, 200, 400, 600]);
});
