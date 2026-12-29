import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lireAdresse } from '../src/modules/assistants/services/adresses.js';
import { creerAssistant } from '../supabase/functions/assistant/assistant.js';
import { ErreurSaisie, OUTILS } from '../supabase/functions/assistant/outils.js';

const CE = '2027-01-15'; // un vendredi
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const seance = (id, jour, plus = {}) => ({ id, jour, ordre: 0, sport: 'course', type: 'Endurance', programme: null, duree: 60, cible: null, contenu: [], lieu: null, note: null, statut: 'prevue', ...plus });
const activite = (id, jour, plus = {}) => ({ id, jour, debut: Date.parse(`${jour}T08:00:00Z`), sport: 'course', nom: 'Sortie', duree: 3600, distance: 12000, charge: 60, effort: null, ...plus });

/** Tables d'exemple ; les filtres sur les identifiants et les jours sont appliqués, `ecrit` retient les écritures. */
function preparer(tables = {}) {
  const ecrit = [];
  const garder = (l, filtre) => {
    const [, champ, operateur, valeur] = filtre.match(/^(\w+)=(eq|in|gte|lte|not)\.(.*)$/);
    const v = typeof l[champ] === 'number' ? new Date(l[champ]).toISOString().slice(0, 10) : l[champ];
    return { eq: () => v === decodeURIComponent(valeur), in: () => valeur.slice(1, -1).split(',').includes(v), gte: () => v >= valeur, lte: () => v <= valeur, not: () => v !== null && v !== undefined }[operateur]();
  };
  const donnees = {
    jour: CE,
    lire: async (table, filtres = []) => (tables[table] ?? []).filter((l) => filtres.every((f) => garder(l, f))),
    noter: async (table, lignes) => { ecrit.push([table, lignes]); },
  };
  const executer = async (nom, demande = {}) => {
    const outil = OUTILS.find((o) => o.nom === nom);
    return outil.executer(donnees, outil.saisie.parse(demande));
  };
  return { ecrit, executer };
}

test('le point : date, course, statuts, charge et contraintes', async () => {
  const { executer } = preparer({
    seances_prevues: [seance(A, '2027-01-14'), seance(B, '2027-01-16', { contenu: [{ repetitions: 6, valeur: 3, unite: 'min', consigne: null, recup: 90, uniteRecup: 's' }] })],
    activites: [activite('x', '2027-01-14'), activite('y', '2026-12-20')],
    ravitaillements: [{ activite: 'x', ventre: 'bien', lignes: [{ aliment: 'glucides', unite: 'g', glucides: 100, quantite: 45 }] }],
    suivis: [{ activite: 'x', effort: 7, note: 'Jambes lourdes', seance: null, hors_plan: false }],
    jours: [{ jour: '2027-01-18', lieu: 'Ailleurs', train: true, note: null }],
    courses: [{ jour: '2027-06-01', nom: 'Course', format: '70.3', objectif: 18000, resultat: null }],
  });
  const point = await executer('faire_le_point');
  assert.match(point.aujourdhui, /vendredi 15 janvier \(2027-01-15\)/);
  assert.equal(point.prochaines_courses[0].dans_jours, 137);
  assert.equal(point.prochaines_courses[0].objectif, '5:00:00');
  assert.equal(point.charge.sept_jours, 60);
  assert.equal(point.volume_4_semaines.at(-1).sports.course.km, 12);
  const [hier, demain, lundi] = point.journees;
  assert.equal(hier.seances[0].statut, 'faite');
  assert.deepEqual([hier.seances[0].fait[0].effort_sur_10, hier.seances[0].fait[0].glucides_g_par_h, hier.seances[0].fait[0].ventre], [7, 45, 'bien']);
  assert.match(demain.seances[0].contenu[0], /6\u00a0×\u00a03\u00a0min, récup 90\u00a0s/);
  assert.deepEqual([lundi.lieu, lundi.train, lundi.seances], ['Ailleurs', true, undefined]);
});

test('sans aucune donnée, chaque lecture répond quand même', async () => {
  const { executer } = preparer();
  assert.equal((await executer('faire_le_point')).recuperation.feu, 'gris');
  assert.equal((await executer('lire_evolution')).semaines.length, 12);
  for (const nom of ['lire_seances', 'lire_sante', 'lire_musculation', 'lire_nutrition']) assert.ok(await executer(nom, { debut: '2027-01-01', fin: '2027-01-15' }));
  await assert.rejects(executer('lire_activite', { id: 'inconnue' }), ErreurSaisie);
  await assert.rejects(executer('lire_sante', { debut: '2026-01-01', fin: '2027-01-15' }), /trop longue/);
  await assert.rejects(executer('lire_sante', { debut: '2027-01-15', fin: '2027-01-01' }), /avant le début/);
});

test('ajouter : rang, durée d’après le contenu, pas de doublon', async () => {
  const { executer, ecrit } = preparer({ seances_prevues: [seance(A, '2027-01-16')], programmes: [{ id: 'seance-a' }] });
  const { ajoutees, deja_presentes: deja } = await executer('ajouter_seances', { seances: [
    { jour: '2027-01-16', sport: 'course', type: 'Endurance', duree: 60 }, // déjà là
    { jour: '2027-01-16', sport: 'natation', contenu: [{ repetitions: 4, valeur: 5, unite: 'min', recup: 1, uniteRecup: 'min' }] },
    { jour: '2027-01-16', sport: 'muscu', programme: 'seance-a', type: 'Force', duree: 45 },
    { jour: '2027-01-17', sport: 'repos', duree: 30, cible: 'aucune' },
  ] });
  assert.equal(deja.length, 1);
  assert.equal(ajoutees.length, 3);
  const [[table, lignes]] = ecrit;
  assert.equal(table, 'seances_prevues');
  assert.deepEqual(lignes.map((l) => [l.ordre, l.duree, l.type, l.programme]), [[1, 23, null, null], [2, 45, null, 'seance-a'], [0, null, null, null]]);
  assert.equal(new Set(lignes.map((l) => l.id)).size, 3);
});

test('le passé, les dates folles et les programmes inconnus sont refusés, sans rien écrire', async () => {
  const { executer, ecrit } = preparer({ seances_prevues: [seance(A, '2027-01-14'), seance(B, '2027-01-20')] });
  await assert.rejects(executer('ajouter_seances', { seances: [{ jour: '2027-01-14', sport: 'course' }] }), /est passé/);
  await assert.rejects(executer('ajouter_seances', { seances: [{ jour: '2029-01-14', sport: 'course' }] }), /trop loin/);
  await assert.rejects(executer('ajouter_seances', { seances: [{ jour: '2027-02-30', sport: 'course' }] }));
  await assert.rejects(executer('ajouter_seances', { seances: [{ jour: '2027-01-20', sport: 'muscu', programme: 'x' }] }), /Programme inconnu/);
  await assert.rejects(executer('modifier_seance', { id: A, duree: 30 }), /est passé/);
  await assert.rejects(executer('modifier_seance', { id: B, jour: '2027-01-01' }), /est passé/);
  await assert.rejects(executer('modifier_seance', { id: B }), /au moins un changement/);
  await assert.rejects(executer('supprimer_seances', { ids: [B, A] }), /est passé/);
  await assert.rejects(executer('supprimer_seances', { ids: [B, '33333333-3333-4333-8333-333333333333'] }), /Rien n’a été changé/);
  assert.equal(ecrit.length, 0);
});

test('modifier garde le reste, déplacer change le rang, supprimer marque la ligne', async () => {
  const { executer, ecrit } = preparer({ seances_prevues: [{ ...seance(A, '2027-01-16', { cible: '5:00/km', note: 'Souple' }), user_id: 'u', recu_le: 'r', modifie_le: 'm' }, seance(B, '2027-01-17', { ordre: 3 })] });
  await executer('modifier_seance', { id: A, jour: '2027-01-17', note: null });
  await executer('modifier_seance', { id: A, sport: 'velo' });
  await executer('supprimer_seances', { ids: [A, A] });
  const [deplacee, velo, supprimee] = ecrit.map(([, [ligne]]) => ligne);
  assert.deepEqual([deplacee.jour, deplacee.ordre, deplacee.note, deplacee.cible, deplacee.duree], ['2027-01-17', 4, null, '5:00/km', 60]);
  assert.deepEqual([velo.sport, velo.type, velo.cible, velo.ordre], ['velo', null, null, 0]);
  assert.equal(supprimee.supprime, true);
  assert.ok(!('user_id' in supprimee) && !('recu_le' in supprimee));
});

test('sans session, la fonction dit où demander l’accord ; avec, elle liste ses outils', async () => {
  const appels = [];
  const servir = creerAssistant({
    base: 'https://base.test', cle: 'publique',
    demander: async (url, options) => { appels.push(url); return new Response('{}', { status: options.headers.Authorization === 'Bearer bon' ? 200 : 403 }); },
  });
  const adresse = 'http://interne/assistant';
  const fiche = await (await servir(new Request(`${adresse}/oauth-protected-resource`))).json();
  assert.equal(fiche.resource, 'https://base.test/functions/v1/assistant');
  assert.deepEqual(fiche.authorization_servers, ['https://base.test/auth/v1']);
  const demande = (jeton) => servir(new Request(adresse, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...(jeton && { Authorization: `Bearer ${jeton}` }) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
  }));
  for (const jeton of [null, 'faux']) {
    const refus = await demande(jeton);
    assert.equal(refus.status, 401);
    assert.match(refus.headers.get('WWW-Authenticate'), /resource_metadata="https:\/\/base\.test\/functions\/v1\/assistant\/oauth-protected-resource"/);
  }
  const reponse = await demande('bon');
  assert.equal(reponse.status, 200);
  assert.match(await reponse.text(), /faire_le_point/);
  assert.ok(appels.every((url) => url === 'https://base.test/auth/v1/user'));
});

test('seules les adresses connues peuvent recevoir l’accord', () => {
  const sur = (retour) => lireAdresse(retour).sur;
  assert.ok(sur('https://claude.ai/api/mcp/auth_callback'));
  assert.ok(sur('https://chatgpt.com/connector/oauth/abc'));
  assert.ok(sur('http://localhost:5555/callback'));
  for (const piege of ['https://claude.ai.piege.fr/cb', 'https://piege.fr/claude.ai', 'http://claude.ai/cb', 'https://claude.ai@piege.fr/', 'https://localhost.piege.fr/', 'javascript:alert(1)', 'n’importe quoi']) assert.equal(sur(piege), false, piege);
});
