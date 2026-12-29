import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changer, completer } from '../src/socle/apparence.js';
import { barresDe, coeurDe, enMinutes, intensites } from '../src/socle/silhouette.js';

const etape = (repetitions, valeur, unite, consigne = null, recup = null, uniteRecup = null) => ({ repetitions, valeur, unite, consigne, recup, uniteRecup });
const seuil = { sport: 'course', type: 'Seuil', duree: 53, contenu: [etape(1, 15, 'min', 'facile'), etape(5, 4, 'min', 'à 4:15/km', 90, 's'), etape(1, 10, 'min', 'retour au calme')] };

test('l’intensité vient des consignes, puis du type', () => {
  assert.deepEqual(intensites(seuil), [2, 4, 2]);
  assert.deepEqual(intensites({ sport: 'velo', type: 'Endurance', contenu: [etape(1, 60, 'min', 'zone 2'), etape(3, 8, 'min', 'Z3')] }), [2, 3]);
  assert.deepEqual(intensites({ sport: 'natation', type: null, contenu: [etape(1, 200, 'm'), etape(8, 50, 'm'), etape(1, 100, 'm')] }), [2, 4, 2]);
  assert.deepEqual(intensites({ sport: 'course', type: 'Récupération', contenu: [etape(1, 5, 'min'), etape(1, 20, 'min')] }), [1, 1]);
});

test('les barres suivent les étapes, sans récupération après la dernière répétition', () => {
  const barres = barresDe(seuil);
  assert.equal(barres.length, 1 + 5 + 4 + 1);
  assert.deepEqual(barres.slice(0, 3), [{ m: 15, n: 2, pas: 0 }, { m: 4, n: 4, pas: 1 }, { m: 1.5, n: 1, pas: 1 }]);
  assert.equal(barres.at(-2).n, 4);
});

test('sans contenu, une séance est un seul bloc ; un repos n’a pas de dessin', () => {
  assert.deepEqual(barresDe({ sport: 'velo', type: 'Sortie longue', duree: 150, contenu: [] }), [{ m: 150, n: 2, pas: 0 }]);
  assert.deepEqual(barresDe({ sport: 'repos', contenu: [] }), []);
});

test('en petit, des répétitions très courtes deviennent un bloc', () => {
  const vma = { sport: 'course', type: 'VMA', contenu: [etape(1, 20, 'min', 'facile'), etape(20, 30, 's', null, 30, 's'), etape(1, 10, 'min')] };
  assert.equal(barresDe(vma).length, 1 + 39 + 1);
  assert.deepEqual(barresDe(vma, { petit: true }).map((b) => b.m), [20, 20, 10]);
});

test('en musculation, une barre par série et un vide entre deux exercices', () => {
  const seance = { sport: 'muscu', contenu: [], duree: 45 };
  const exercices = [{ series: 3, repetitions: 12 }, { series: 2, repetitions: 6 }, { series: 1, repetitions: null }];
  assert.deepEqual(barresDe(seance, { exercices }).map((b) => (b.pause ? 0 : b.n)), [3, 3, 3, 0, 4, 4, 0, 3]);
  assert.deepEqual(barresDe(seance, { exercices, petit: true }).map((b) => b.m), [3, 2, 1]);
});

test('les distances ont une durée estimée, et le cœur est la partie répétée la plus longue', () => {
  assert.equal(enMinutes(100, 'm', 'natation'), 2);
  assert.equal(enMinutes(10, 'km', 'velo'), 20);
  assert.equal(coeurDe(seuil).valeur, 4);
  assert.equal(coeurDe({ sport: 'course', contenu: [] }), undefined);
});

test('une ambiance apporte ses couleurs de sports, qui se changent ensuite à part', () => {
  const depart = completer(null);
  assert.deepEqual(depart, { ambiance: 'machine', sports: 'rose', mode: 'auto' });
  const prune = changer({ ...depart, mode: 'sombre' }, { ambiance: 'prune' });
  assert.deepEqual(prune, { ambiance: 'prune', sports: 'vert', mode: 'sombre' });
  assert.deepEqual(changer(prune, { sports: 'rose' }), { ambiance: 'prune', sports: 'rose', mode: 'sombre' });
  assert.deepEqual(completer({ ambiance: 'toString', sports: 'bleu', mode: 3 }), depart);
});
