import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { differe, effortDe, sportDe, toursDe, trierActivites, versLigne } from '../supabase/functions/importer-garmin/activite.js';
import { lireTours, sortirFit } from '../supabase/functions/importer-garmin/fit.js';
import { creerImport } from '../supabase/functions/importer-garmin/importer.js';
import { SOURCES, versMesures } from '../supabase/functions/importer-garmin/sante.js';

const archive = readFileSync(new URL('./exemples/course-garmin.zip', import.meta.url)); // écrit avec l'outil officiel de Garmin
const course = {
  activityId: 101, activityName: 'Course à pied', startTimeLocal: '2027-01-05 18:00:00', startTimeGMT: '2027-01-05 17:00:00',
  activityType: { typeId: 1, typeKey: 'running', parentTypeId: 17 }, duration: 870.4, distance: 2870.2, averageSpeed: 3.2989,
  averageHR: 148.6, maxHR: 178, elevationGain: 12.4, calories: 210, activityTrainingLoad: 84.7,
  hrTimeInZone_1: 60.2, hrTimeInZone_2: 500, hrTimeInZone_3: 100, hrTimeInZone_4: 200, hrTimeInZone_5: 10,
};

test('chaque type Garmin tombe dans le bon sport', () => {
  const attendu = {
    course: ['running', 'trail_running', 'treadmill_running', 'virtual_run', 'track_running'],
    velo: ['cycling', 'road_biking', 'indoor_cycling', 'virtual_ride', 'gravel_cycling', 'mountain_biking', 'cyclocross'],
    natation: ['lap_swimming', 'open_water_swimming', 'swimming'],
    muscu: ['strength_training'],
    autre: ['e_bike_fitness', 'e_bike_mountain', 'e_enduro_mtb', 'walking', 'yoga', 'hiking', 'swimrun', 'motorcycling', 'multi_sport', ''],
  };
  for (const [sport, types] of Object.entries(attendu)) for (const type of types) assert.equal(sportDe(type), sport, type);
});

test('une activité devient une ligne de la base', () => {
  const ligne = versLigne(course);
  assert.equal(ligne.id, '101');
  assert.equal(ligne.jour, '2027-01-05');
  assert.equal(ligne.debut, '2027-01-05T17:00:00.000Z');
  assert.deepEqual([ligne.duree, ligne.distance, ligne.vitesse, ligne.fc_moyenne, ligne.charge], [870, 2870, 3.299, 149, 85]);
  assert.deepEqual([versLigne({ ...course, activityTrainingLoad: 0 }).charge, versLigne({ ...course, activityTrainingLoad: undefined }).charge], [0, null]);
  assert.deepEqual(ligne.zones_fc, [60, 500, 100, 200, 10]);
  assert.equal(ligne.zones_puissance, null);
  assert.equal(ligne.puissance_moyenne, null);
  assert.equal(differe(ligne, { ...ligne, debut: '2027-01-05T17:00:00+00:00', supprime: false, effort: 6 }), false);
  assert.equal(differe(ligne, { ...ligne, nom: 'Autre nom' }), true);
  assert.equal(differe(ligne, { ...ligne, supprime: true }), true);
});

test('un petit trajet sans capteur n’est pas une séance de vélo', () => {
  const sport = (plus, typeKey = 'cycling') => versLigne({ ...course, activityType: { typeKey }, distance: 6000, ...plus }).sport;
  assert.equal(sport({}), 'autre');
  assert.equal(sport({ averageBikingCadenceInRevPerMinute: 0, avgPower: 0 }), 'autre');
  assert.equal(sport({ averageBikingCadenceInRevPerMinute: 69 }), 'velo');
  assert.equal(sport({ avgPower: 110 }), 'velo');
  assert.equal(sport({ distance: 12000 }), 'velo');
  assert.equal(sport({ distance: undefined }), 'velo', 'sans distance, on ne sait pas');
  assert.equal(sport({ parentId: 200 }), 'velo', 'la partie d’un triathlon reste du vélo');
  assert.equal(sport({}, 'indoor_cycling'), 'velo');
  assert.equal(sport({}, 'running'), 'course');
});

test('à vélo, la durée est le temps roulé ; ailleurs, celle de la montre', () => {
  const lire = (typeKey, plus) => {
    const { duree, temps_total: total } = versLigne({ ...course, activityType: { typeKey }, distance: 20000, duration: 4500, movingDuration: 1362, elapsedDuration: 4515, ...plus });
    return [duree, total];
  };
  assert.deepEqual(lire('cycling'), [1362, 4515]);
  assert.deepEqual(lire('cycling', { movingDuration: undefined }), [4500, 4515]);
  assert.deepEqual(lire('cycling', { parentId: 200 }), [4500, 4515], 'en triathlon, le chrono compte');
  assert.deepEqual(lire('indoor_cycling'), [4500, 4515]);
  assert.deepEqual(lire('running'), [4500, 4515]);
});

test('une activité de nuit garde son jour local', () => {
  assert.equal(versLigne({ ...course, startTimeLocal: '2027-01-06 00:20:00', startTimeGMT: '2027-01-05 23:20:00' }).jour, '2027-01-06');
});

test('un triathlon donne ses parties, sans le total ni les transitions', () => {
  const partie = (activityId, typeKey) => ({ ...course, activityId, parentId: 200, activityType: { typeKey } });
  const liste = [{ ...course, activityId: 200, activityType: { typeKey: 'multi_sport' } }, partie(201, 'open_water_swimming'), partie(202, 'transition_v2'), partie(203, 'road_biking')];
  assert.deepEqual(trierActivites(liste).map((a) => a.activityId), [201, 203]);
  assert.deepEqual(trierActivites([liste[0]]).map((a) => a.activityId), [200], 'sans ses parties, le total reste');
});

test('les tours sortent du fichier de la montre', async () => {
  const tours = lireTours(await sortirFit(new Uint8Array(archive)));
  assert.equal(tours.length, 3);
  assert.deepEqual(tours[1], { debut: Date.UTC(2027, 0, 5, 17, 10) / 1000, duree: 180, distance: 720, fc: 172, fcMax: 178, puissance: 310, type: 'effort' });
  assert.deepEqual(tours.map((t) => t.type), ['echauffement', 'effort', 'repos']);
  assert.equal(tours[0].puissance, null);
  const partie = { debut: '2027-01-05T17:10:00Z', temps_total: 270, parent: '200' };
  assert.deepEqual(toursDe(tours, partie).map((t) => t.duree), [180, 90]);
  assert.equal(toursDe(tours, { ...partie, parent: null }).length, 3);
  assert.equal(await sortirFit(new Uint8Array([1, 2, 3])), null);
});

test('l’effort passe de l’échelle de Garmin à 10', () => {
  assert.deepEqual([null, 0, 10, 60, 100].map(effortDe), [null, null, 1, 6, 10]);
});

/** Fausse base et faux Garmin, en mémoire. `pannes` : { morceau d'adresse: code }. */
function monde({ activites = [course], cle = 'cle-test' } = {}) {
  const etat = { activites, lignes: new Map(), pannes: {}, appels: [], jetons: 0, mesures: new Map(), nuits: {}, demandes: [] };
  const json = (contenu, status = 200) => Response.json(contenu, { status });
  async function demander(adresse, { method = 'GET', headers = {}, body } = {}) {
    const { pathname, searchParams, origin } = new URL(adresse);
    etat.appels.push(`${method} ${pathname}`);
    for (const [morceau, code] of Object.entries(etat.pannes)) if (pathname.includes(morceau)) return new Response('', { status: code });
    if (origin === 'https://base.test') {
      if (headers.Authorization !== 'Bearer session') return json({}, 401);
      if (pathname === '/auth/v1/user') return json({ id: 'u' });
      if (pathname.endsWith('/mesures')) {
        if (method === 'POST') for (const l of JSON.parse(body)) etat.mesures.set(l.jour, { ...etat.mesures.get(l.jour), ...l });
        const [de, a] = searchParams.getAll('jour').map((b) => b.slice(4));
        const lignes = [...etat.mesures.values()].filter((l) => !de || (l.jour >= de && l.jour <= a)).sort((x, y) => x.jour.localeCompare(y.jour));
        if (searchParams.get('order') === 'jour.desc') lignes.reverse();
        return method === 'GET' ? json(lignes.slice(0, Number(searchParams.get('limit') ?? 1000))) : new Response(null, { status: 201 });
      }
      if (method === 'POST') for (const l of JSON.parse(body)) etat.lignes.set(l.id, { effort: null, tours: null, ...etat.lignes.get(l.id), ...l });
      if (method === 'PATCH') {
        for (const id of searchParams.get('id').match(/\d+/g)) etat.lignes.set(id, { ...etat.lignes.get(id), ...JSON.parse(body) });
      }
      let lignes = [...etat.lignes.values()];
      if (searchParams.get('temps_total')) lignes = lignes.filter((l) => l.temps_total === null && !l.supprime).sort((a, b) => a.jour.localeCompare(b.jour));
      if (searchParams.get('tours')) lignes = lignes.filter((l) => l.tours === null && !l.supprime).sort((a, b) => b.debut.localeCompare(a.debut));
      return method === 'GET' ? json(lignes.slice(0, Number(searchParams.get('limit') ?? 1000))) : new Response(null, { status: 204 });
    }
    if (pathname.endsWith('/token')) {
      assert.equal(headers.Authorization, 'ApiKey cle-test');
      etat.jetons++;
      return new Response(`jeton-${etat.jetons}`);
    }
    assert.match(headers.Authorization, /^Bearer jeton-/);
    if (pathname.includes('/search/')) {
      const debut = Number(searchParams.get('start'));
      etat.depuis = searchParams.get('startDate');
      return json(etat.activites.slice(debut, debut + Number(searchParams.get('limit'))));
    }
    if (pathname.startsWith('/download')) return new Response(archive);
    if (pathname.startsWith('/sleep-service')) {
      etat.demandes.push([searchParams.get('startDate'), searchParams.get('endDate')]);
      return json(Object.entries(etat.nuits).map(([calendarDate, minutes]) => ({ calendarDate, sleepTimeSeconds: minutes * 60, sleepScores: { overall: { value: 81 } } })));
    }
    if (pathname.startsWith('/hrv-service')) return new Response(null, { status: 204 });
    if (pathname.startsWith('/usersummary-service')) return json({ data: Object.keys(etat.nuits).map((calendarDate) => ({ calendarDate, heartRate: { restingValue: 48 } })) });
    if (pathname.startsWith('/weight-service')) return json({ dailyWeightSummaries: [] });
    return json({ summaryDTO: { directWorkoutRpe: 60 } });
  }
  const repondre = creerImport({ cle, base: 'https://base.test', garmin: 'https://garmin.test', demander, maintenant: () => Date.UTC(2027, 0, 6) });
  const appeler = async (session = 'session', corps = {}) => {
    const reponse = await repondre(new Request('https://fonction.test', { method: 'POST', headers: { authorization: `Bearer ${session}`, apikey: 'publique' }, body: JSON.stringify(corps) }));
    return { status: reponse.status, ...await reponse.json() };
  };
  return { etat, appeler, repondre };
}

test('import : l’activité arrive complète, puis plus rien ne change', async () => {
  const { etat, appeler } = monde();
  assert.deepEqual(await appeler(), { status: 200, nouvelles: 2 + 28, reste: 0, jours: 337, muettes: [], arret: null });
  for (let i = 0; i < 13; i++) await appeler(); // l'année de santé
  const ligne = etat.lignes.get('101');
  assert.equal(ligne.effort, 6);
  assert.equal(ligne.tours.length, 3);
  assert.equal((await appeler()).nouvelles, 0);
  assert.equal(etat.jetons, 1, 'le jeton sert plusieurs fois');
});

test('import : un long historique se complète en plusieurs fois, sans rien perdre', async () => {
  const { etat, appeler } = monde({ activites: Array.from({ length: 205 }, (_, i) => ({ ...course, activityId: i + 1 })) });
  const premier = await appeler();
  assert.equal(etat.lignes.size, 205);
  assert.equal(premier.reste, 199);
  assert.equal((await appeler()).reste, 193);
});

test('import : les activités d’avant le temps total sont relues une fois, même anciennes', async () => {
  const sortie = { ...course, activityId: 7, activityType: { typeKey: 'cycling' }, distance: 20000, startTimeLocal: '2026-09-10 08:00:00', startTimeGMT: '2026-09-10 06:00:00', duration: 4500, movingDuration: 1362 };
  const { etat, appeler } = monde({ activites: [sortie] });
  await appeler();
  etat.lignes.set('7', { ...etat.lignes.get('7'), duree: 4500, temps_total: null });
  await appeler();
  assert.equal(etat.depuis, '2026-09-10');
  assert.equal(etat.lignes.get('7').duree, 1362);
  assert.equal(etat.lignes.get('7').tours.length, 3, 'les tours restent');
  await appeler();
  assert.equal(etat.depuis, '2026-12-07', 'puis seulement les 30 derniers jours');
});

test('import : corrections et suppressions suivent, les tours restent', async () => {
  const { etat, appeler } = monde({ activites: [course, { ...course, activityId: 102 }] });
  await appeler();
  etat.activites = [{ ...course, activityName: 'Seuil' }];
  await appeler();
  assert.equal(etat.lignes.get('101').nom, 'Seuil');
  assert.equal(etat.lignes.get('101').tours.length, 3);
  assert.equal(etat.lignes.get('102').supprime, true);
  etat.activites = [];
  await appeler();
  assert.equal(etat.lignes.get('101').supprime, false, 'une réponse vide n’efface rien');
});

test('import : les refus de Garmin s’expliquent et rien n’est perdu', async () => {
  const { etat, appeler } = monde();
  etat.pannes = { '/token': 401 };
  assert.equal((await appeler()).arret, 'cle_refusee');
  etat.pannes = { '/search/': 429 };
  assert.equal((await appeler()).arret, 'limite');
  etat.pannes = { '/search/': 503 };
  assert.equal((await appeler()).arret, 'garmin_injoignable');
  etat.pannes = { '/download': 429 };
  const bloque = await appeler();
  assert.deepEqual([bloque.arret, bloque.reste, etat.lignes.get('101').tours], ['limite', 1, null]);
  etat.pannes = { '/download': 404 };
  assert.equal((await appeler()).reste, 0);
  assert.deepEqual(etat.lignes.get('101').tours, [], 'sans fichier, on ne le redemande pas');
  assert.equal((await monde({ cle: '' }).appeler()).arret, 'cle_absente');
});

test('import : rien sans session', async () => {
  const { etat, appeler, repondre } = monde();
  assert.equal((await appeler('autre')).status, 401);
  assert.deepEqual(etat.appels, ['GET /auth/v1/user'], 'Garmin n’est pas appelé');
  const avant = await repondre(new Request('https://fonction.test', { method: 'OPTIONS', headers: { 'access-control-request-headers': 'authorization, x-client-info' } }));
  assert.equal(avant.status, 204);
  assert.equal(avant.headers.get('access-control-allow-headers'), 'authorization, x-client-info');
});

test('santé : unités de Garmin, valeurs vides et jours hors période', () => {
  const lues = {
    sommeil: SOURCES.sommeil.lire([{ calendarDate: '2027-01-02', sleepTimeSeconds: 25290, sleepScores: { overall: { value: 78 } } }, { calendarDate: '2027-01-03', sleepTimeSeconds: null }, { calendarDate: '2026-12-01', sleepTimeSeconds: 100 }]),
    vfc: SOURCES.vfc.lire({ hrvSummaries: [{ calendarDate: '2027-01-02', lastNightAvg: 61, weeklyAvg: 58, baseline: { lowUpper: 45, balancedLow: 50, balancedUpper: 70 } }, { calendarDate: '2027-01-03', lastNightAvg: 55, weeklyAvg: 57, baseline: null }] }),
    fc_repos: SOURCES.fc_repos.lire({ data: [{ calendarDate: '2027-01-02', heartRate: { restingValue: 47 } }, { calendarDate: '2027-01-03', heartRate: { restingValue: 0 } }] }),
    poids: SOURCES.poids.lire({ dailyWeightSummaries: [{ summaryDate: '2027-01-02', latestWeight: { weight: 70450 } }, { summaryDate: '2027-01-03', latestWeight: { weight: 70.2 } }] }),
  };
  assert.deepEqual(versMesures(['2027-01-02', '2027-01-03'], lues), [
    { jour: '2027-01-02', sommeil: 422, score_sommeil: 78, vfc: 61, vfc_semaine: 58, vfc_basse: 50, vfc_haute: 70, fc_repos: 47, poids: 70.5 },
    { jour: '2027-01-03', sommeil: null, score_sommeil: null, vfc: 55, vfc_semaine: 57, vfc_basse: null, vfc_haute: null, fc_repos: null, poids: 70.2 },
  ]);
  assert.deepEqual(versMesures(['2027-01-02'], { sommeil: [], vfc: [] }), [{ jour: '2027-01-02' }], 'une réponse vide ne touche à rien');
});

test('santé : derniers jours d’abord, puis une année par tranches', async () => {
  const { etat, appeler } = monde();
  etat.nuits = { '2027-01-06': 431, '2027-01-05': 402 };
  assert.equal((await appeler()).jours, 337);
  assert.deepEqual(etat.demandes, [['2026-12-10', '2027-01-06']]);
  assert.deepEqual([etat.mesures.get('2027-01-06').sommeil, etat.mesures.get('2027-01-06').fc_repos], [431, 48]);
  let dernier;
  for (let i = 0; i < 13; i++) dernier = await appeler();
  assert.equal(dernier.jours, 0);
  assert.equal(etat.mesures.size, 365);
  assert.equal([...etat.mesures.keys()].sort()[0], '2026-01-07');
  etat.demandes = [];
  assert.equal((await appeler()).nouvelles, 0, 'plus rien à écrire');
  assert.deepEqual(etat.demandes, [['2026-12-31', '2027-01-06']]);
  etat.nuits = { '2027-01-06': 440 };
  await appeler();
  assert.equal(etat.mesures.get('2027-01-06').sommeil, 440, 'une nuit corrigée est mise à jour');
});

test('santé : après une longue absence, aucun jour ne manque', async () => {
  const { etat, appeler } = monde();
  for (let j = new Date('2026-01-01'); j <= new Date('2026-11-01'); j.setUTCDate(j.getUTCDate() + 1)) etat.mesures.set(j.toISOString().slice(0, 10), { jour: j.toISOString().slice(0, 10), supprime: false });
  assert.equal((await appeler()).jours, 0);
  assert.deepEqual(etat.demandes, [['2026-11-01', '2026-11-28'], ['2026-11-29', '2026-12-26'], ['2026-12-27', '2027-01-06']]);
});

test('santé : le jour de l’appareil compte, s’il est crédible', async () => {
  const demain = monde();
  await demain.appeler('session', { jour: '2027-01-07' });
  assert.equal(demain.etat.demandes[0][1], '2027-01-07');
  const faux = monde();
  await faux.appeler('session', { jour: '2030-01-01' });
  assert.equal(faux.etat.demandes[0][1], '2027-01-06');
});

test('santé : une mesure refusée n’arrête ni les autres ni les activités', async () => {
  const { etat, appeler } = monde();
  etat.nuits = { '2027-01-06': 431 };
  etat.pannes = { '/hrv-service': 403, '/weight-service': 404 };
  const r = await appeler();
  assert.deepEqual([r.arret, r.muettes, r.reste], [null, ['vfc', 'poids'], 0]);
  assert.equal(etat.mesures.get('2027-01-06').sommeil, 431);
  etat.pannes = { '/sleep-service': 429 };
  assert.equal((await appeler()).arret, 'limite');
  etat.pannes = { '/rest/v1/mesures': 404 };
  const sansTable = await appeler();
  assert.equal(sansTable.arret, 'erreur');
  assert.equal(etat.lignes.get('101').tours.length, 3, 'les activités arrivent même si la table manque');
});
