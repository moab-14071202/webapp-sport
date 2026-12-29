import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chargeProposee, derniereFois, progression, resumer, resumerEffort } from '../src/modules/musculation/services/progression.js';

const JOUR = 86400000;
const serie = (jour, n, autres) => ({
  debut: jour * JOUR, position: 1, serie: n, programme: 'seance-a', exercice: 'presse',
  repetitions: 12, charge: null, effort: null, duree: null, distance: null, ...autres,
});
const clair = (texte) => texte.replaceAll('\u00a0', ' ');

test('la dernière fois se cherche avant la séance en cours, dans le même programme d’abord', () => {
  const journal = [serie(1, 1), serie(2, 1, { programme: 'seance-b1' }), serie(5, 1)];
  const ou = (programme, jour) => derniereFois(journal, { exercice: 'presse', programme, debut: jour * JOUR })?.debut / JOUR;
  assert.equal(ou('seance-a', 5), 1);
  assert.equal(ou('seance-b1', 5), 2);
  assert.equal(ou('seance-b2', 5), 2);
  assert.equal(derniereFois(journal, { exercice: 'presse', programme: 'seance-a', debut: JOUR }), null);
});

test('la charge proposée suit la dernière fois, puis la charge du jour dès qu’elle change', () => {
  const derniere = { series: [40, 45, 50].map((charge, i) => serie(1, i + 1, { charge })) };
  assert.equal(chargeProposee(1, [], derniere), 40);
  assert.equal(chargeProposee(2, [serie(2, 1, { charge: 40 })], derniere), 45);
  assert.equal(chargeProposee(2, [serie(2, 1, { charge: 42.5 })], derniere), 42.5);
  assert.equal(chargeProposee(4, [], derniere), 50);
  assert.equal(chargeProposee(1, [], null), null);
  assert.equal(chargeProposee(2, [serie(2, 1, { charge: 30 })], null), 30);
});

test('la progression suit la charge la plus lourde de chaque séance', () => {
  const p = progression([serie(1, 1, { charge: 40 }), serie(1, 2, { charge: 45 }), serie(2, 1, { charge: 50 }), serie(3, 1, { charge: 50 }), serie(4, 1)], 'presse');
  assert.equal(p.unite, 'kg');
  assert.deepEqual(p.points.map((x) => x.valeur), [45, 50, 50]);
  assert.equal(p.meilleur.debut, 2 * JOUR);
});

test('sans charge, elle suit le temps, la distance ou les répétitions de la séance', () => {
  const de = (autres) => { const p = progression([serie(1, 1, autres), serie(1, 2, autres)], 'presse'); return [p.points[0].valeur, p.unite]; };
  assert.deepEqual(de({ duree: 10, repetitions: null }), [20, 's']);
  assert.deepEqual(de({ distance: 30, repetitions: null }), [60, 'm']);
  assert.deepEqual(de({}), [24, 'rép.']);
  assert.deepEqual(de({ distance: 30, repetitions: null, charge: 24 }), [24, 'kg']);
  assert.equal(progression([], 'presse'), null);
});

test('les séries se résument sur une ligne', () => {
  const avec = (...valeurs) => clair(resumer(valeurs.map((v, i) => serie(1, i + 1, v))));
  assert.equal(avec({ charge: 40 }, { charge: 40, repetitions: 10 }, { charge: 42.5, repetitions: 8 }), '40 kg × 12, 10 · 42,5 kg × 8');
  assert.equal(avec({}, { repetitions: 10 }), '12, 10 rép.');
  assert.equal(avec({ repetitions: null, duree: 10 }, { repetitions: null, duree: 10 }), '2 × 10 s');
  assert.equal(avec({ repetitions: null, distance: 30, charge: 24 }, { repetitions: null, distance: 30, charge: 24 }), '24 kg, 2 × 30 m');
  assert.equal(resumerEffort([serie(1, 1, { effort: 8 }), serie(1, 2, { effort: 6 }), serie(1, 3)]), 'effort 6 à 8');
  assert.equal(resumerEffort([serie(1, 1)]), '');
});
