import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleLigne, confirmer, depuisBase, lignesEnAttente, lignesNouvelles, lireProgrammes, modifier, recevoir, reprendreAnciens, versBase } from '../src/socle/fusion.js';

const ligne = (cle, valeur, date) => ({ cle, valeur, modifie_le: new Date(date).toISOString() });

test('une modification attend son envoi, puis sort de l’attente', () => {
  const reglages = modifier({}, 'personnage', 'malo', 1000);
  const envoi = lignesEnAttente(reglages);
  assert.deepEqual(envoi, [ligne('personnage', 'malo', 1000)]);
  assert.deepEqual(lignesEnAttente(confirmer(reglages, envoi)), []);
});

test('une modification faite pendant l’envoi reste en attente', () => {
  const avant = modifier({}, 'personnage', 'malo', 1000);
  const pendant = modifier(avant, 'personnage', 'ines', 1001);
  assert.equal(lignesEnAttente(confirmer(pendant, lignesEnAttente(avant)))[0].valeur, 'ines');
});

test('la date avance même si l’horloge recule', () => {
  assert.equal(modifier(modifier({}, 'a', 1, 5000), 'a', 2, 10).a.date, 5001);
});

test('un réglage effacé est envoyé comme null', () => {
  assert.equal(lignesEnAttente(modifier({}, 'seance-seance-a', undefined, 1000))[0].valeur, null);
});

test('la modification la plus récente l’emporte, dans les deux sens', () => {
  const local = modifier({}, 'a', 'ici', 2000);
  assert.equal(recevoir(local, [ligne('a', 'ailleurs', 1000)]).a.valeur, 'ici');
  assert.equal(recevoir(local, [ligne('a', 'ailleurs', 3000)]).a.valeur, 'ailleurs');
  assert.equal(recevoir(local, [ligne('b', 'nouveau', 1)]).b.valeur, 'nouveau');
});

test('les réglages d’avant la base cèdent devant ceux de la base', () => {
  const anciens = reprendreAnciens({ personnage: 'maya', 'repos-seance-a': 90 });
  assert.equal(lignesEnAttente(anciens).length, 2);
  const fusion = recevoir(anciens, [ligne('personnage', 'nolan', 1)]);
  assert.equal(fusion.personnage.valeur, 'nolan');
  assert.equal(fusion['repos-seance-a'].valeur, 90);
});

test('les programmes de la base reprennent l’ordre et la forme attendus', () => {
  const vide = { repetitions: null, duree: null, distance: null, relache: null, par_cote: false, alterne: false };
  assert.deepEqual(lireProgrammes([
    { id: 'b', ordre: 2, nom: 'B', effort: null, repos: 60, vignette: null, prescriptions: [] },
    { id: 'a', ordre: 1, nom: 'A', effort: '5', repos: 90, vignette: 'x', prescriptions: [
      { ...vide, position: 2, exercice: 'y', series: 2, duree: 10, par_cote: true, point_cle: 'Y' },
      { ...vide, position: 1, exercice: 'x', series: 3, repetitions: 12, point_cle: 'X' },
    ] },
  ]), [
    { id: 'a', vignette: 'x', nom: 'A', effort: '5', repos: 90, exercices: [
      { exercice: 'x', series: 3, repetitions: 12, pointCle: 'X' },
      { exercice: 'y', series: 2, duree: 10, parCote: true, pointCle: 'Y' },
    ] },
    { id: 'b', nom: 'B', repos: 60, exercices: [] },
  ]);
});

test('une série fait l’aller-retour avec la base sans changer', () => {
  const locale = { debut: 1767000000123, position: 2, serie: 3, programme: 'seance-a', exercice: 'presse', charge: 42.5, supprime: false, date: 1767000100456 };
  const ligne = versBase({ ...locale, attente: true }, ['debut']);
  assert.equal('attente' in ligne, false);
  assert.deepEqual(depuisBase({ ...ligne, user_id: 'x', recu_le: 'y' }, ['debut']), locale);
});

test('le journal ne prend que les lignes plus récentes', () => {
  const cles = ['debut', 'position', 'serie'];
  const l = (s, date) => ({ debut: 1, position: 1, serie: s, date });
  const journal = new Map([l(1, 10), l(2, 10)].map((x) => [cleLigne(x, cles), x]));
  assert.deepEqual(lignesNouvelles(journal, [l(1, 5), l(2, 20), l(3, 1)], cles).map((x) => x.serie), [2, 3]);
});
