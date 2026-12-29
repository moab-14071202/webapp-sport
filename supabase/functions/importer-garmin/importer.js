import { differe, effortDe, toursDe, trierActivites, versLigne } from './activite.js';
import { lireTours, sortirFit } from './fit.js';

const HISTORIQUE = 365; // jours repris au premier import
const FENETRE = 30; // jours relus ensuite : corrections et suppressions faites chez Garmin
const PAGE = 100; // activités par demande
const DETAILS = 6; // activités complétées par appel, deux demandes chacune
const JOUR = 86400000;

/** Raison d'un import interrompu, renvoyée à l'app. */
class Arret extends Error {}

const RAISONS = { 401: 'cle_refusee', 403: 'cle_refusee', 429: 'limite' };

/**
 * Prépare la fonction serveur. `cle` : clé personnelle Garmin ; `base` : adresse du projet Supabase ; `garmin` : adresse de l'API.
 * La base est lue et écrite avec la session de la personne : ses règles d'accès s'appliquent.
 */
export function creerImport({ cle, base, garmin, demander = fetch, maintenant = Date.now }) {
  let jeton = null; // { valeur, fin }, réutilisé d'un appel à l'autre

  async function lireJeton() {
    if (jeton?.fin > maintenant()) return jeton.valeur;
    const reponse = await demander(`${garmin}/personalapitoken-service/personal-api/personal-api-key/token`, {
      method: 'POST', headers: { Authorization: `ApiKey ${cle}` },
    });
    if (!reponse.ok) throw new Arret(RAISONS[reponse.status] ?? 'garmin_injoignable');
    const texte = (await reponse.text()).trim();
    let valeur = texte.replace(/^"|"$/g, '');
    if (texte.startsWith('{')) {
      const contenu = JSON.parse(texte);
      valeur = contenu.access_token ?? contenu.accessToken ?? contenu.token;
    }
    if (!valeur) throw new Arret('garmin_injoignable');
    jeton = { valeur, fin: maintenant() + 20 * 3600000 }; // valable 24 h chez Garmin
    return valeur;
  }

  async function lireGarmin(chemin, nouvelEssai = true) {
    const reponse = await demander(garmin + chemin, { headers: { Authorization: `Bearer ${await lireJeton()}` } });
    if (reponse.status === 401 && nouvelEssai) { // jeton périmé avant l'heure
      jeton = null;
      return lireGarmin(chemin, false);
    }
    if (RAISONS[reponse.status]) throw new Arret(RAISONS[reponse.status]);
    if (reponse.status >= 500) throw new Arret('garmin_injoignable');
    return reponse;
  }

  async function lister(depuis) {
    const toutes = [];
    for (let page; !page || page.length === PAGE;) {
      const reponse = await lireGarmin(`/activitylist-service/activities/search/activities?start=${toutes.length}&limit=${PAGE}&startDate=${depuis}&excludeChildren=false`);
      if (!reponse.ok) throw new Arret('garmin_injoignable');
      page = reponse.status === 204 ? [] : await reponse.json();
      toutes.push(...page);
    }
    return toutes;
  }

  async function lireDetails(ligne) {
    const [resume, fichier] = [await lireGarmin(`/activity-service/activity/${ligne.id}`), await lireGarmin(`/download-service/files/activity/${ligne.id}`)];
    const effort = resume.ok ? effortDe((await resume.json()).summaryDTO?.directWorkoutRpe) : null;
    let tours = []; // sans fichier FIT, par exemple une activité saisie à la main
    if (fichier.ok) {
      try {
        const fit = await sortirFit(new Uint8Array(await fichier.arrayBuffer()));
        if (fit) tours = toursDe(lireTours(fit), ligne);
      } catch (erreur) {
        console.warn('Tours illisibles :', erreur.message);
      }
    }
    return { effort, tours };
  }

  /** Répond à l'app : { nouvelles, reste, arret }. */
  return async function repondre(requete) {
    const entetes = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': requete.headers.get('access-control-request-headers') ?? 'authorization, apikey, content-type',
    };
    const repondreJson = (contenu, status = 200) => Response.json(contenu, { status, headers: entetes });
    if (requete.method === 'OPTIONS') return new Response(null, { status: 204, headers: entetes });

    const session = {
      apikey: requete.headers.get('apikey') ?? '', Authorization: requete.headers.get('authorization') ?? '', 'Content-Type': 'application/json',
    };
    const compte = await demander(`${base}/auth/v1/user`, { headers: session });
    if (!compte.ok) return repondreJson({ arret: 'session' }, 401);
    if (!cle) return repondreJson({ nouvelles: 0, reste: 0, arret: 'cle_absente' });

    async function table(suite, options = {}) {
      const reponse = await demander(`${base}/rest/v1/activites${suite}`, { ...options, headers: { ...session, ...options.headers } });
      if (!reponse.ok) throw new Error(`Base : ${reponse.status} ${await reponse.text()}`);
      return options.method ? null : reponse.json();
    }

    const resultat = { nouvelles: 0, reste: 0, arret: null };
    try {
      const premier = (await table('?select=id&limit=1')).length === 0;
      const [ancienne] = await table('?select=jour&source=eq.garmin&supprime=is.false&temps_total=is.null&order=jour&limit=1'); // importée avant cette colonne
      const fenetre = new Date(maintenant() - (premier ? HISTORIQUE : FENETRE) * JOUR).toISOString().slice(0, 10);
      const depuis = ancienne?.jour < fenetre ? ancienne.jour : fenetre;
      const connues = premier ? [] : await table(`?select=*&source=eq.garmin&jour=gte.${depuis}`);
      const parId = new Map(connues.map((l) => [l.id, l]));
      const lues = trierActivites(await lister(depuis)).map(versLigne);
      const modifie_le = new Date(maintenant()).toISOString();

      const changees = lues.filter((l) => differe(l, parId.get(l.id))).map((l) => ({ ...l, supprime: false, modifie_le }));
      if (changees.length) {
        await table('?on_conflict=user_id,id', { method: 'POST', body: JSON.stringify(changees), headers: { Prefer: 'resolution=merge-duplicates' } });
      }
      const presentes = new Set(lues.map((l) => l.id));
      const disparues = lues.length ? connues.filter((l) => !l.supprime && !presentes.has(l.id)) : []; // une réponse vide n'efface rien
      if (disparues.length) {
        await table(`?id=in.(${disparues.map((l) => `"${l.id}"`)})`, { method: 'PATCH', body: JSON.stringify({ supprime: true, modifie_le }) });
      }
      resultat.nouvelles = changees.length + disparues.length;

      const aCompleter = await table('?select=id,debut,temps_total,parent&tours=is.null&supprime=is.false&order=debut.desc&limit=1000');
      resultat.reste = aCompleter.length;
      for (const ligne of aCompleter.slice(0, DETAILS)) {
        const details = await lireDetails(ligne);
        await table(`?id=eq.${ligne.id}`, { method: 'PATCH', body: JSON.stringify({ ...details, modifie_le: new Date(maintenant()).toISOString() }) });
        resultat.nouvelles++;
        resultat.reste--;
      }
    } catch (erreur) {
      if (erreur instanceof Arret) resultat.arret = erreur.message;
      else {
        console.error(erreur);
        resultat.arret = erreur instanceof TypeError ? 'garmin_injoignable' : 'erreur';
      }
    }
    return repondreJson(resultat);
  };
}
