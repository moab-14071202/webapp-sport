import { base } from './connexion.js';
import { COLLECTIONS } from './donnees.js';
import { confirmer, depuisBase, lignesEnAttente, lireProgrammes, recevoir, versBase } from './fusion.js';
import { surReglage } from './reglages.js';
import { ecrireReserve, lireReserve } from './reserve.js';

const DELAI = 1500; // ms : regroupe les modifications rapprochées
const PAGE = 500; // lignes par échange ; Supabase n'en rend pas plus de 1000
const RECOUVREMENT = 60000; // ms : relit la dernière minute, au cas où deux appareils ont écrit ensemble
const abonnes = new Set();
let enCours = null;
let encore = false;
let minuterie = 0;

/** Appelle `fonction({ change })` après chaque synchronisation ; `change` : la base a apporté du nouveau. */
export function surSynchro(fonction) {
  abonnes.add(fonction);
  return () => abonnes.delete(fonction);
}

export const resteAEnvoyer = () => lignesEnAttente(lireReserve().reglages).length > 0 || COLLECTIONS.some((c) => c.enAttente().length > 0);

async function demander(requete) {
  const { data, error } = await requete;
  if (error) throw error;
  return data;
}

const lireBase = () => Promise.all([
  demander(base.from('programmes').select('*, prescriptions(*)')),
  demander(base.from('reglages').select('cle, valeur, modifie_le')),
]);

async function echangerReglages() {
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

async function echangerCollection({ table, cles, instants, ...collection }) {
  const { compte } = lireReserve();
  const memeCompte = () => compte && lireReserve().compte?.id === compte.id;
  const envoi = collection.enAttente();
  for (let i = 0; i < envoi.length; i += PAGE) {
    const lot = envoi.slice(i, i + PAGE);
    await demander(base.from(table).upsert(lot.map((l) => versBase(l, instants)), { onConflict: ['user_id', ...cles].join() }));
    if (!memeCompte()) return false;
    await collection.confirmer(lot);
  }
  let change = false;
  const jusque = collection.dernierRecu();
  for (let i = 0, page; !page || page.length === PAGE; i += PAGE) {
    let requete = base.from(table).select('*');
    if (jusque) requete = requete.gte('recu_le', new Date(Date.parse(jusque) - RECOUVREMENT).toISOString());
    for (const colonne of ['recu_le', ...cles]) requete = requete.order(colonne);
    page = await demander(requete.range(i, i + PAGE - 1));
    if (!memeCompte()) return false;
    change = await collection.recevoir(page.map((l) => depuisBase(l, instants)), page.at(-1)?.recu_le ?? collection.dernierRecu()) || change;
  }
  return change;
}

/** Les réglages d'abord : ils disent si la session tient. Une table en panne n'empêche pas les autres de suivre. */
async function echanger() {
  let change = await echangerReglages();
  const resultats = await Promise.allSettled(COLLECTIONS.map(echangerCollection));
  change = resultats.some((r) => r.value) || change;
  const echec = resultats.find((r) => r.reason);
  if (echec) {
    if (change) prevenir({ change });
    throw echec.reason;
  }
  return change;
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
  const prevoir = () => {
    clearTimeout(minuterie);
    minuterie = setTimeout(enArrierePlan, DELAI);
  };
  surReglage(prevoir);
  for (const c of COLLECTIONS) c.surModification(prevoir);
  window.addEventListener('online', enArrierePlan);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || resteAEnvoyer()) enArrierePlan();
  });
  return enArrierePlan();
}
