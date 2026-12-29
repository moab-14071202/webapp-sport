import { differe, effortDe, toursDe, trierActivites, versLigne } from './activite.js';
import { lireTours, sortirFit } from './fit.js';
import { SOURCES, versMesures } from './sante.js';

const HISTORIQUE = 365; // jours repris, en une fois pour les activités, par tranches pour la santé
const FENETRE = 30; // jours relus ensuite : corrections et suppressions faites chez Garmin
const PAGE = 100; // activités par demande
const DETAILS = 6; // activités complétées par appel, deux demandes chacune
const TRANCHE = 28; // jours de santé par demande : Garmin en refuse plus de 31
const RELUS = 6; // jours de santé relus : une montre peut envoyer une nuit en retard
const JOUR = 86400000;

const jourDe = (temps) => new Date(temps).toISOString().slice(0, 10);
const ajouterJours = (jour, n) => jourDe(Date.parse(jour) + n * JOUR);
const suiteDeJours = (debut, fin) => Array.from({ length: Math.round((Date.parse(fin) - Date.parse(debut)) / JOUR) + 1 }, (_, i) => ajouterJours(debut, i));

/** Raison d'un import interrompu, renvoyée à l'app. */
class Arret extends Error {}

const FUSION = { Prefer: 'resolution=merge-duplicates' }; // une ligne connue est mise à jour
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

  /** `sante` : un refus ne concerne alors que cette donnée, la clé ayant déjà servi aux activités. */
  async function lireGarmin(chemin, { sante = false, nouvelEssai = true } = {}) {
    const reponse = await demander(garmin + chemin, { headers: { Authorization: `Bearer ${await lireJeton()}` } });
    if (reponse.status === 401 && nouvelEssai) { // jeton périmé avant l'heure
      jeton = null;
      return lireGarmin(chemin, { sante, nouvelEssai: false });
    }
    if (sante && reponse.status === 403) return reponse;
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

  /** Données de santé d'une période. `muettes` reçoit le nom des sources refusées ou illisibles. */
  async function lireSante(debut, fin, muettes) {
    await lireJeton(); // une seule fois pour les quatre demandes
    const lues = await Promise.all(Object.entries(SOURCES).map(async ([nom, { chemin, lire }]) => {
      const reponse = await lireGarmin(chemin(debut, fin), { sante: true });
      try {
        if (!reponse.ok) throw new Error(`réponse ${reponse.status}`);
        return [nom, reponse.status === 204 ? [] : lire(await reponse.json())];
      } catch (erreur) { // les autres mesures restent utiles
        console.warn(`Santé, ${nom} :`, erreur.message);
        muettes.add(nom);
        return [nom, []];
      }
    }));
    return versMesures(suiteDeJours(debut, fin), Object.fromEntries(lues));
  }

  async function importerActivites(table, resultat) {
    const activites = (suite, options) => table('activites', suite, options);
    const premier = (await activites('?select=id&limit=1')).length === 0;
    const [ancienne] = await activites('?select=jour&source=eq.garmin&supprime=is.false&temps_total=is.null&order=jour&limit=1'); // importée avant cette colonne
    const fenetre = jourDe(maintenant() - (premier ? HISTORIQUE : FENETRE) * JOUR);
    const depuis = ancienne?.jour < fenetre ? ancienne.jour : fenetre;
    const connues = premier ? [] : await activites(`?select=*&source=eq.garmin&jour=gte.${depuis}`);
    const parId = new Map(connues.map((l) => [l.id, l]));
    const lues = trierActivites(await lister(depuis)).map(versLigne);
    const modifie_le = new Date(maintenant()).toISOString();

    const changees = lues.filter((l) => differe(l, parId.get(l.id))).map((l) => ({ ...l, supprime: false, modifie_le }));
    if (changees.length) await activites('?on_conflict=user_id,id', { method: 'POST', body: JSON.stringify(changees), headers: FUSION });
    const presentes = new Set(lues.map((l) => l.id));
    const disparues = lues.length ? connues.filter((l) => !l.supprime && !presentes.has(l.id)) : []; // une réponse vide n'efface rien
    if (disparues.length) {
      await activites(`?id=in.(${disparues.map((l) => `"${l.id}"`)})`, { method: 'PATCH', body: JSON.stringify({ supprime: true, modifie_le }) });
    }
    resultat.nouvelles += changees.length + disparues.length;
  }

  async function completerActivites(table, resultat) {
    const aCompleter = await table('activites', '?select=id,debut,temps_total,parent&tours=is.null&supprime=is.false&order=debut.desc&limit=1000');
    resultat.reste = aCompleter.length;
    for (const ligne of aCompleter.slice(0, DETAILS)) {
      const details = await lireDetails(ligne);
      await table('activites', `?id=eq.${ligne.id}`, { method: 'PATCH', body: JSON.stringify({ ...details, modifie_le: new Date(maintenant()).toISOString() }) });
      resultat.nouvelles++;
      resultat.reste--;
    }
  }

  /** Derniers jours, puis une tranche plus ancienne à chaque appel, jusqu'à un an. */
  async function importerMesures(table, jour, resultat) {
    const bout = async (sens) => (await table('mesures', `?select=jour&order=jour${sens}&limit=1`))[0]?.jour;
    let premier = await bout('');
    const dernier = await bout('.desc');
    const origine = ajouterJours(jour, 1 - HISTORIQUE);
    const periodes = [];
    let debut = ajouterJours(jour, dernier ? -RELUS : 1 - TRANCHE);
    if (dernier < debut) debut = dernier < origine ? origine : dernier; // app restée fermée
    for (; debut <= jour; debut = ajouterJours(debut, TRANCHE)) {
      const fin = ajouterJours(debut, TRANCHE - 1);
      periodes.push([debut, fin < jour ? fin : jour]);
    }
    if (premier > origine) {
      const avant = ajouterJours(premier, -TRANCHE);
      periodes.push([avant < origine ? origine : avant, ajouterJours(premier, -1)]);
    }
    const muettes = new Set();
    for (const [de, a] of periodes) {
      const connues = new Map((await table('mesures', `?select=*&jour=gte.${de}&jour=lte.${a}`)).map((l) => [l.jour, l]));
      const modifie_le = new Date(maintenant()).toISOString();
      const changees = (await lireSante(de, a, muettes)).filter((l) => differe(l, connues.get(l.jour))).map((l) => ({ ...l, supprime: false, modifie_le }));
      if (changees.length) await table('mesures', '?on_conflict=user_id,jour', { method: 'POST', body: JSON.stringify(changees), headers: FUSION });
      resultat.nouvelles += changees.length;
      if (!premier || de < premier) premier = de;
      resultat.jours = premier > origine ? Math.round((Date.parse(premier) - Date.parse(origine)) / JOUR) : 0;
    }
    resultat.muettes = [...muettes];
  }

  /** Jour de l'appareil, s'il est crédible ; sinon celui du serveur, en temps universel. */
  async function lireJour(requete) {
    const { jour } = await requete.json().catch(() => null) ?? {};
    const ici = jourDe(maintenant());
    return typeof jour === 'string' && [-1, 0, 1].some((n) => ajouterJours(ici, n) === jour) ? jour : ici;
  }

  /** Répond à l'app : { nouvelles, reste, jours, muettes, arret }. */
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
    const resultat = { nouvelles: 0, reste: 0, jours: 0, muettes: [], arret: null };
    if (!cle) return repondreJson({ ...resultat, arret: 'cle_absente' });

    async function table(nom, suite, options = {}) {
      const reponse = await demander(`${base}/rest/v1/${nom}${suite}`, { ...options, headers: { ...session, ...options.headers } });
      if (!reponse.ok) throw new Error(`Base : ${reponse.status} ${await reponse.text()}`);
      return options.method ? null : reponse.json();
    }

    const jour = await lireJour(requete);
    // La santé passe avant les tours des activités : le feu du jour en dépend.
    for (const etape of [importerActivites, (t, r) => importerMesures(t, jour, r), completerActivites]) {
      try {
        await etape(table, resultat);
      } catch (erreur) {
        if (erreur instanceof Arret) {
          resultat.arret = erreur.message;
          break; // Garmin refuse ou ne répond pas : inutile d'insister
        }
        console.error(erreur);
        resultat.arret ??= erreur instanceof TypeError ? 'garmin_injoignable' : 'erreur';
      }
    }
    return repondreJson(resultat);
  };
}
