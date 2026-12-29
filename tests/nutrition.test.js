import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ajouter, dejaNotes, totaliser } from '../src/modules/nutrition/services/calculs.js';
import { chercher, mots, preparer } from '../src/modules/nutrition/services/recherche.js';
import { apport, glucidesDe, parHeure } from '../src/socle/apports.js';
import { aRavitailler, ecrireObjectif, objectifGlucides, REPERES, situer } from '../src/socle/glucides.js';

const objectif = (sport, duree) => objectifGlucides({ sport, duree }, REPERES);
const riz = { aliment: 'ciqual-9104', nom: 'Riz', unite: 'g', quantite: 200, kcal: 155, glucides: 33.2, proteines: 3.3 };
const gel = { aliment: 'g1', nom: 'Gel', unite: 'unite', quantite: 2, kcal: null, glucides: 25, proteines: 0 };

test('objectif de glucides selon la durée et le sport', () => {
  assert.equal(objectif('velo', 59), null);
  assert.deepEqual(objectif('velo', 60), { bas: 30, haut: 60, long: false, total: [30, 60] });
  assert.deepEqual(objectif('course', 150), { bas: 30, haut: 60, long: false, total: [75, 150] });
  assert.deepEqual(objectif('velo', 180), { bas: 60, haut: 90, long: true, total: [180, 270] });
  assert.deepEqual(objectif('velo', 100).total, [50, 100], 'arrondi à 5 g');
  for (const sport of ['natation', 'muscu', 'repos', 'autre']) assert.equal(objectif(sport, 180), null, sport);
  assert.equal(objectif('velo', null), null);
  assert.equal(aRavitailler({ sport: 'velo', duree: 75.5 }), true);
});

test('objectif réglé à la main, et son écriture', () => {
  const o = objectifGlucides({ sport: 'velo', duree: 180 }, { moyen: [30, 60], long: [50, 50] });
  assert.equal(ecrireObjectif(o), '50\u00a0g par heure, soit 150\u00a0g');
  assert.equal(ecrireObjectif(objectif('velo', 180)), '60 à 90\u00a0g par heure, soit 180 à 270\u00a0g');
});

test('apports : pour 100 g ou pour une unité, valeur inconnue gardée comme telle', () => {
  assert.equal(apport(riz, 'glucides'), 66.4);
  assert.equal(apport(gel, 'glucides'), 50);
  assert.equal(apport(gel, 'kcal'), null);
  assert.deepEqual(totaliser([riz, gel]), { inconnus: ['kcal'], glucides: 116, proteines: 7, kcal: 310 });
  assert.deepEqual(totaliser([]), { inconnus: [], glucides: 0, proteines: 0, kcal: 0 });
});

test('le total arrondit la somme, pas chaque aliment', () => {
  const l = { ...gel, quantite: 1, glucides: 0.4 };
  assert.equal(totaliser([l, l, l]).glucides, 1);
});

test('glucides par heure et place dans l’objectif', () => {
  assert.equal(parHeure([gel, gel], 7200), 50);
  assert.equal(parHeure([], 7200), 0, 'rien pris');
  assert.equal(parHeure([gel], 0), null);
  assert.equal(parHeure([gel], null), null, 'durée inconnue');
  assert.equal(glucidesDe([riz, gel]), 116.4);
  assert.deepEqual([29, 30, 60, 61].map((v) => situer(v, { bas: 30, haut: 60 })), ['sous', 'dans', 'dans', 'dessus']);
});

test('ajouter regroupe un aliment déjà présent, sans toucher à la liste de départ', () => {
  const depart = [riz];
  const l = ajouter(depart, [{ ...riz, quantite: 50 }, gel]);
  assert.deepEqual(l.map((x) => x.quantite), [250, 2]);
  assert.equal(depart[0].quantite, 200);
});

test('déjà notés : la dernière quantité de chaque aliment', () => {
  assert.deepEqual(dejaNotes([[{ ...riz, quantite: 80 }], [riz, gel]]).map((l) => [l.aliment, l.quantite]), [['ciqual-9104', 80], ['g1', 2]]);
});

const { source, aliments } = JSON.parse(readFileSync(new URL('../public/aliments.json', import.meta.url)));
const prets = preparer(aliments.map(([code, nom]) => ({ aliment: code, nom })));
const premiers = (texte, options) => chercher(prets, texte, options).map((a) => a.nom);

test('table des aliments : source citée, valeurs plausibles', () => {
  assert.match(source, /^Anses\. \d{4}\. Table de composition nutritionnelle des aliments Ciqual$/);
  assert.ok(aliments.length > 3000);
  for (const [code, nom, kcal, glucides, proteines] of aliments) {
    assert.ok(Number.isInteger(code) && nom, String(code));
    for (const [v, maxi] of [[kcal, 900], [glucides, 100], [proteines, 100]]) assert.ok(v === null || (v >= 0 && v <= maxi), `${nom} : ${v}`);
  }
});

test('recherche : accents, œ, pluriels et ordre des mots ne comptent pas', () => {
  assert.deepEqual(mots('Pâtes à l’Œuf'), ['pates', 'a', 'l', 'oeuf']);
  assert.match(premiers('flocon avoine')[0], /^Flocons d'avoine/);
  assert.match(premiers('cuit riz blanc')[0], /^Riz blanc, cuit/);
  assert.match(premiers('BANANES')[0], /^Banane, chair sans peau/);
  assert.ok(premiers('oeuf').length);
  assert.deepEqual(premiers('œuf'), premiers('oeuf'));
  assert.deepEqual(premiers('  '), []);
  assert.deepEqual(premiers('de la'), []);
  assert.deepEqual(premiers('xyzt'), []);
});

test('recherche : le plus courant d’abord, et ce qu’on a déjà noté avant tout', () => {
  assert.match(premiers('riz')[0], /cuit/);
  assert.match(premiers('pâtes cuites')[1], /^Pâtes/);
  const [, , , rouge] = chercher(prets, 'riz');
  assert.equal(chercher(prets, 'riz', { connus: new Set([rouge.aliment]) })[0], rouge);
  assert.ok(premiers('fromage', { limite: 5 }).length === 5);
});
