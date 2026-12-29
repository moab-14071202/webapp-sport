import assert from 'node:assert/strict';
import { test } from 'node:test';
import { semainesPreparation } from '../src/modules/planification/services/preparation.js';

const blocs = [
  { nom: 'B2', debut: '2030-01-21', fin: '2030-02-03' },
  { nom: 'B1', debut: '2030-01-07', fin: '2030-01-20' },
  { nom: 'Ancien', debut: '2029-10-01', fin: '2029-11-01' },
];
const donnees = {
  course: '2030-02-10', blocs, precedente: '2029-12-01', jour: '2030-01-23',
  faites: new Map([['2030-01-07', 300], ['2030-01-21', 60]]),
  prevues: new Map([['2030-01-14', 400], ['2030-01-21', 420], ['2030-01-28', 360]]),
};

test('la frise va du premier bloc à la semaine de la course', () => {
  const { blocs: siens, semaines } = semainesPreparation(donnees);
  assert.deepEqual(siens.map((b) => b.nom), ['B1', 'B2']); // l'ancien précède la dernière course
  assert.deepEqual(semaines.map((s) => s.lundi), ['2030-01-07', '2030-01-14', '2030-01-21', '2030-01-28', '2030-02-04']);
  assert.deepEqual(semaines.map((s) => s.etat), ['fait', 'fait', 'ici', 'reste', 'reste']);
  assert.deepEqual(semaines.map((s) => s.bloc), [0, 0, 1, 1, null]);
  assert.deepEqual(semaines.map((s) => s.debut), [true, false, true, false, false]);
});

test('le passé montre le fait, la semaine en cours et la suite montrent le prévu', () => {
  assert.deepEqual(semainesPreparation(donnees).semaines.map((s) => s.minutes), [300, 0, 420, 360, 0]);
});

test('sans bloc, pas de frise', () => {
  assert.deepEqual(semainesPreparation({ ...donnees, blocs: [] }), { blocs: [], semaines: [] });
});
