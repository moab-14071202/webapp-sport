import { base } from './connexion.js';
import { confirmer, lignesEnAttente, lireProgrammes, recevoir } from './fusion.js';
import { surReglage } from './reglages.js';
import { ecrireReserve, lireReserve } from './reserve.js';

const DELAI = 1500; // ms : regroupe les modifications rapprochées
const abonnes = new Set();
let enCours = null;
let encore = false;
let minuterie = 0;

/** Appelle `fonction({ change })` après chaque synchronisation ; `change` : la base a apporté du nouveau. */
export function surSynchro(fonction) {
  abonnes.add(fonction);
  return () => abonnes.delete(fonction);
}

export const resteAEnvoyer = () => lignesEnAttente(lireReserve().reglages).length > 0;

async function demander(requete) {
  const { data, error } = await requete;
  if (error) throw error;
  return data;
}

const lireBase = () => Promise.all([
  demander(base.from('programmes').select('*, prescriptions(*)')),
  demander(base.from('reglages').select('cle, valeur, modifie_le')),
]);

async function echanger() {
  const { compte, reglages } = lireReserve();
  const envoi = lignesEnAttente(reglages);
  if (envoi.length) {
    await demander(base.from('reglages').upsert(envoi, { onConflict: 'user_id,cle' }));
    if (lireReserve().compte?.id !== compte.id) return false; // déconnexion entre-temps
    ecrireReserve({ reglages: confirmer(lireReserve().reglages, envoi) });
  }
  let [programmes, lignes] = await lireBase();
  if (!programmes.length) {
    const { default: depart } = await import('./programmes-depart.json');
    await demander(base.rpc('installer_programmes', { depart }));
    [programmes, lignes] = await lireBase();
  }
  const avant = lireReserve();
  if (avant.compte?.id !== compte.id) return false;
  const apres = { programmes: lireProgrammes(programmes), reglages: recevoir(avant.reglages, lignes) };
  ecrireReserve(apres);
  const contenu = (r) => JSON.stringify([r.programmes, Object.entries(r.reglages).map(([cle, { valeur }]) => [cle, valeur])]);
  return contenu(avant) !== contenu(apres);
}

/** Envoie les modifications, puis lit la base. Un appel pendant l'échange en prépare un second. */
export function synchroniser() {
  clearTimeout(minuterie);
  if (enCours) {
    encore = true;
    return enCours;
  }
  enCours = (async () => {
    let change = false;
    do {
      encore = false;
      change = await echanger() || change;
    } while (encore);
    return change;
  })();
  enCours
    .then((change) => prevenir({ change }), () => prevenir({ change: false }))
    .finally(() => { enCours = null; });
  return enCours;
}

function prevenir(resultat) {
  for (const fonction of abonnes) fonction(resultat);
}

/** Synchronise en arrière-plan : une panne de réseau n'arrête rien, les données attendent sur l'appareil. */
const enArrierePlan = () => synchroniser().catch((erreur) => console.warn('Synchronisation reportée :', erreur.message));

export function lancerSynchro() {
  surReglage(() => {
    clearTimeout(minuterie);
    minuterie = setTimeout(enArrierePlan, DELAI);
  });
  window.addEventListener('online', enArrierePlan);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || resteAEnvoyer()) enArrierePlan();
  });
  return enArrierePlan();
}
