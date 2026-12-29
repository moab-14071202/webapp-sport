import assert from 'node:assert/strict';
import test from 'node:test';
import { ecrireAllure, ecrireDistance, ecrireTemps } from '../src/socle/sports.js';
import { rapprocher, realise, resumeActivite } from '../src/modules/planification/services/rapprochement.js';
import { volume } from '../src/modules/planification/services/planning.js';

const J = '2027-01-05';
const seance = (id, sport, duree, plus = {}) => ({ id, jour: J, ordre: 0, sport, duree, programme: null, statut: 'prevue', ...plus });
const activite = (id, sport, min, plus = {}) => ({ id, jour: J, debut: Date.parse(`${J}T07:00:00Z`) + Number(id) * 1000, sport, duree: min * 60, distance: null, ...plus });
const rapprochement = (seances, activites, plus = {}) => rapprocher({ seances, activites, suivis: [], aujourdhui: '2027-01-06', ...plus });
const bilan = (r) => Object.fromEntries([...r.seances].map(([id, { statut, activites }]) => [id, `${statut} ${activites.map((a) => a.id)}`.trim()]));

test('une sortie se lie à la séance du même jour et du même sport', () => {
  const r = rapprochement([seance('a', 'course', 60), seance('b', 'velo', 90), seance('c', 'natation', 45)], [activite('1', 'velo', 88), activite('2', 'course', 40)]);
  assert.deepEqual(bilan(r), { a: 'partielle 2', b: 'faite 1', c: 'manquee' });
  assert.equal(r.horsPlan.length, 0);
});

test('fait à partir de 80 % de la durée prévue ; sans durée prévue, venir suffit', () => {
  const statut = (prevu, fait) => rapprochement([seance('a', 'course', prevu)], [activite('1', 'course', fait)]).seances.get('a').statut;
  assert.equal(statut(60, 48), 'faite');
  assert.equal(statut(60, 47), 'partielle');
  assert.equal(statut(null, 5), 'faite');
});

test('deux séances du même sport : les durées les plus proches vont ensemble', () => {
  const r = rapprochement([seance('longue', 'course', 90), seance('courte', 'course', 30, { ordre: 1 })], [activite('1', 'course', 31), activite('2', 'course', 85)]);
  assert.deepEqual(bilan(r), { longue: 'faite 2', courte: 'faite 1' });
  const sansDuree = rapprochement([seance('a', 'course', null), seance('b', 'course', null, { ordre: 1 })], [activite('1', 'course', 30), activite('2', 'course', 85)]);
  assert.deepEqual(bilan(sansDuree), { a: 'faite 1', b: 'faite 2' }, 'sinon, dans l’ordre');
});

test('une séance enregistrée en morceaux se recompose, une sortie en trop reste à part', () => {
  const r = rapprochement([seance('a', 'course', 60)], [activite('1', 'course', 15), activite('2', 'course', 40), activite('3', 'course', 50)]);
  assert.deepEqual(bilan(r), { a: 'faite 1,3' });
  assert.deepEqual(r.horsPlan.map((a) => a.id), ['2']);
  assert.equal(r.seances.get('a').duree, 65);
});

test('le choix fait à la main passe avant tout, même un autre jour', () => {
  const seances = [seance('a', 'course', 60), seance('b', 'course', 60, { jour: '2027-01-04' })];
  const activites = [activite('1', 'course', 60), activite('2', 'course', 30)];
  assert.deepEqual(bilan(rapprochement(seances, activites, { suivis: [{ activite: '1', seance: 'b' }] })), { a: 'partielle 2', b: 'faite 1' });
  const seule = rapprochement(seances, activites.slice(0, 1), { suivis: [{ activite: '1', hors_plan: true }] });
  assert.deepEqual([bilan(seule), seule.horsPlan.length], [{ a: 'manquee', b: 'manquee' }, 1]);
  assert.deepEqual(bilan(rapprochement(seances, activites.slice(0, 1), { suivis: [{ activite: '1', seance: 'supprimee' }] })), { a: 'faite 1', b: 'manquee' });
  assert.equal(rapprochement([seance('a', 'course', 60, { statut: 'faite' })], []).seances.get('a').statut, 'faite');
});

test('la musculation compte dès qu’elle est au journal ou sur la montre', () => {
  const s = seance('m', 'muscu', 60, { programme: 'seance-a' });
  assert.equal(rapprochement([s], [], { muscuFaite: (jour, p) => jour === J && p === 'seance-a' }).seances.get('m').statut, 'faite');
  assert.equal(rapprochement([s], [activite('1', 'muscu', 30)]).seances.get('m').statut, 'faite');
  assert.equal(rapprochement([s], []).seances.get('m').statut, 'manquee');
});

test('une séance du jour ou à venir n’est pas manquée, un repos ne se juge pas', () => {
  const r = rapprochement([seance('a', 'course', 60), seance('b', 'repos', null)], [activite('1', 'autre', 40)], { aujourdhui: J });
  assert.deepEqual(bilan(r), { a: 'prevue', b: 'prevue' });
  assert.equal(r.horsPlan.length, 1);
});

test('le volume réalisé additionne la montre et les séances déclarées faites', () => {
  const seances = [seance('a', 'course', 60), seance('b', 'natation', 45, { statut: 'faite' }), seance('c', 'velo', 90)];
  const activites = [activite('1', 'course', 50), activite('2', 'autre', 40)];
  const r = rapprochement(seances, activites);
  assert.deepEqual(volume(realise(seances, activites, r.seances)), { total: 95, sports: [{ sport: 'natation', minutes: 45 }, { sport: 'course', minutes: 50 }] });
});

test('temps, distances et allures', () => {
  assert.deepEqual([725, 3725, 59].map(ecrireTemps), ['12:05', '1:02:05', '0:59']);
  assert.equal(ecrireDistance(10420, 'course'), '10,4\u00a0km');
  assert.equal(ecrireDistance(2500, 'natation'), '2500\u00a0m');
  assert.equal(ecrireAllure({ sport: 'course', distance: 10000, duree: 3000 }), '5:00/km');
  assert.equal(ecrireAllure({ sport: 'natation', distance: 2000, duree: 2100 }), '1:45/100\u00a0m');
  assert.equal(ecrireAllure({ sport: 'velo', distance: 45000, duree: 5400 }), '30,0\u00a0km/h');
  assert.equal(resumeActivite(activite('1', 'course', 50, { distance: 10000 })), '50\u00a0min · 10,0\u00a0km · 5:00/km');
});
