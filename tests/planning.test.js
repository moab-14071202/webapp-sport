import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  blocDuJour, depuisModele, deplacer, dureeContenu, ecrireChrono, ecrireEtape, lieuImpossible, rebours, versModele, volume,
} from '../src/modules/planification/services/planning.js';
import { ecrireDuree } from '../src/socle/sports.js';

const clair = (texte) => texte.replaceAll('\u00a0', ' ');
const LUNDI = '2027-01-04';
const seance = (id, jour, ordre, autres) => ({ id, jour, ordre, sport: 'course', type: 'Endurance', programme: null, duree: 60, cible: null, contenu: [], lieu: null, note: null, statut: 'prevue', ...autres });

test('les durées et les chronos se lisent en français', () => {
  assert.deepEqual([45, 60, 90, 125].map((m) => clair(ecrireDuree(m))), ['45 min', '1 h', '1 h 30', '2 h 05']);
  assert.deepEqual([19800, 2535, 3605].map((s) => clair(ecrireChrono(s))), ['5 h 30 min', '42 min 15 s', '1 h 0 min 5 s']);
});

test('le volume s’additionne par sport', () => {
  const v = volume([seance('a', LUNDI, 0), seance('b', LUNDI, 1, { sport: 'velo', duree: 90 }), seance('c', LUNDI, 2, { duree: 30 }), seance('d', LUNDI, 3, { sport: 'repos', duree: null })]);
  assert.deepEqual(v, { total: 180, sports: [{ sport: 'velo', minutes: 90 }, { sport: 'course', minutes: 90 }] });
});

test('la durée du contenu compte les récupérations, sauf la dernière', () => {
  const etape = (repetitions, valeur, unite, recup = null, uniteRecup = null) => ({ repetitions, valeur, unite, recup, uniteRecup, consigne: null });
  assert.equal(dureeContenu([etape(1, 15, 'min'), etape(6, 3, 'min', 90, 's'), etape(1, 10, 'min')]), 51); // 15 + 18 + 7,5 + 10
  assert.equal(dureeContenu([etape(8, 100, 'm', 20, 's')]), null);
  assert.equal(dureeContenu([]), null);
  assert.equal(clair(ecrireEtape({ ...etape(6, 3, 'min', 90, 's'), consigne: 'à 4:10/km' })), '6 × 3 min à 4:10/km, récup 90 s');
  assert.equal(clair(ecrireEtape(etape(1, 1.5, 'km'))), '1,5 km');
});

test('déplacer une séance renumérote les deux jours sans toucher au reste', () => {
  const s = [seance('a', LUNDI, 0), seance('b', LUNDI, 1), seance('c', '2027-01-05', 0), seance('d', '2027-01-05', 1)];
  const place = (l) => l.map((x) => [x.id, x.jour.slice(8), x.ordre]);
  assert.deepEqual(place(deplacer(s, 'a', '2027-01-05', 1)), [['a', '05', 1], ['d', '05', 2]]);
  assert.deepEqual(place(deplacer(s, 'b', LUNDI, 0)), [['b', '04', 0], ['a', '04', 1]]);
  assert.deepEqual(deplacer(s, 'a', LUNDI, 0), []);
});

test('un modèle se pose sur une autre semaine, à l’identique', () => {
  const jours = [{ jour: '2027-01-08', lieu: 'Brest', train: true, note: null }, { jour: '2027-01-12', lieu: 'Rennes', train: false, note: null }];
  const modele = versModele(LUNDI, [seance('b', '2027-01-10', 0, { type: 'Sortie longue' }), seance('a', LUNDI, 0, { statut: 'faite' }), seance('x', '2027-01-11', 0)], jours);
  assert.deepEqual(modele.seances.map((s) => [s.rang, s.type]), [[0, 'Endurance'], [6, 'Sortie longue']]);
  assert.equal('statut' in modele.seances[0], false);
  let n = 0;
  const pose = depuisModele(modele, '2027-02-01', [seance('deja', '2027-02-01', 0)], () => `n${++n}`);
  assert.deepEqual(pose.seances.map((s) => [s.id, s.jour, s.ordre]), [['n1', '2027-02-01', 1], ['n2', '2027-02-07', 0]]);
  assert.deepEqual(pose.jours, [{ jour: '2027-02-05', lieu: 'Brest', train: true, note: null }]);
});

test('le bloc en cours donne sa semaine', () => {
  const blocs = [{ nom: 'P1', debut: LUNDI, fin: '2027-02-28' }, { nom: 'P2', debut: '2027-03-01', fin: '2027-03-28' }];
  const de = (jour) => { const b = blocDuJour(blocs, jour); return b && [b.bloc.nom, b.semaine, b.sur]; };
  assert.deepEqual(de(LUNDI), ['P1', 1, 8]);
  assert.deepEqual(de('2027-02-28'), ['P1', 8, 8]);
  assert.deepEqual(de('2027-03-10'), ['P2', 2, 4]);
  assert.equal(de('2027-01-03'), null);
});

test('le compte à rebours et les lieux', () => {
  assert.deepEqual(['2027-01-04', '2027-01-05', '2027-06-06', '2027-01-03', '2027-01-01'].map((j) => clair(rebours(LUNDI, j))),
    ['Aujourd’hui', 'Demain', 'Dans 153 jours', 'Il y a 1 jour', 'Il y a 3 jours']);
  assert.equal(lieuImpossible({ lieu: 'Brest' }, { lieu: 'Rennes' }), true);
  assert.equal(lieuImpossible({ lieu: 'brest' }, { lieu: 'Brest' }), false);
  assert.equal(lieuImpossible({ lieu: null }, { lieu: 'Rennes' }), false);
  assert.equal(lieuImpossible({ lieu: 'Brest' }, undefined), false);
});
