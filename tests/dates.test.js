import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ajouterJours, ajouterMois, ecart, estJour, joursDuMois, lundi, periode } from '../src/socle/dates.js';

test('les jours se calculent sans changement d’heure, de mois ni d’année', () => {
  assert.equal(ajouterJours('2027-03-27', 2), '2027-03-29');
  assert.equal(ajouterJours('2026-12-31', 1), '2027-01-01');
  assert.equal(ajouterJours('2028-02-28', 1), '2028-02-29');
  assert.equal(ecart('2026-12-29', '2027-06-06'), 159);
  assert.equal(ajouterMois('2026-12', 1), '2027-01');
  assert.equal(ajouterMois('2027-01', -1), '2026-12');
});

test('la semaine commence le lundi', () => {
  assert.equal(lundi('2027-01-03'), '2026-12-28'); // un dimanche
  assert.equal(lundi('2026-12-28'), '2026-12-28');
});

test('une semaine se dit simplement', () => {
  assert.equal(periode('2027-01-04', '2027-01-10'), '4 au 10 janvier 2027');
  assert.equal(periode('2026-12-28', '2027-01-03'), '28 décembre au 3 janvier 2027');
});

test('un mois s’affiche en semaines entières', () => {
  const fevrier = joursDuMois('2027-02'); // commence un lundi, finit un dimanche
  assert.deepEqual([fevrier[0], fevrier.at(-1), fevrier.length], ['2027-02-01', '2027-02-28', 28]);
  const mai = joursDuMois('2027-05');
  assert.deepEqual([mai[0], mai.at(-1), mai.length], ['2027-04-26', '2027-06-06', 42]);
});

test('une adresse ne donne qu’un jour qui existe', () => {
  assert.equal(estJour('2027-02-28'), true);
  for (const faux of ['2027-02-30', '2027-13-01', 'mois', '', undefined]) assert.equal(estJour(faux), false);
});
