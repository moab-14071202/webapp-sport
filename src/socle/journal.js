import { cleSerie, lignesNouvelles } from './fusion.js';

// Journal des séries, dans la base IndexedDB de l'appareil : il grossit avec les années, le stockage simple n'y suffirait pas.
// Tout est aussi en mémoire, pour que les écrans lisent sans attendre.
const NOM = 'webapp-sport';
const lignes = new Map();
const abonnes = new Set();
let recuJusque = null; // heure de la base, dernière ligne reçue
let stock = null; // absent : le journal vaut pour cette visite
const autresOnglets = globalThis.BroadcastChannel && new BroadcastChannel('webapp-sport.journal');

const attendre = (requete) => new Promise((suite, echec) => {
  requete.onsuccess = () => suite(requete.result);
  requete.onerror = () => echec(requete.error);
});

function ecrire(action) {
  if (!stock) return Promise.resolve();
  return new Promise((suite, echec) => {
    const transaction = stock.transaction(['lignes', 'etat'], 'readwrite');
    transaction.oncomplete = suite;
    transaction.onabort = () => echec(transaction.error);
    action(transaction.objectStore('lignes'), transaction.objectStore('etat'));
  }).catch((erreur) => console.error('Journal non enregistré sur l’appareil :', erreur));
}

/** À appeler une fois au démarrage, avant toute lecture. */
export async function ouvrirJournal() {
  try {
    const demande = indexedDB.open(NOM, 1);
    demande.onupgradeneeded = () => {
      demande.result.createObjectStore('lignes');
      demande.result.createObjectStore('etat');
    };
    stock = await attendre(demande);
    const lecture = stock.transaction(['lignes', 'etat']);
    const [toutes, jusque] = await Promise.all([
      attendre(lecture.objectStore('lignes').getAll()),
      attendre(lecture.objectStore('etat').get('recuJusque')),
    ]);
    for (const l of toutes) lignes.set(cleSerie(l), l);
    recuJusque = jusque ?? null;
  } catch (erreur) {
    console.warn('Journal gardé en mémoire seulement :', erreur);
  }
}

function ranger(nouvelles) {
  for (const l of nouvelles) lignes.set(cleSerie(l), l);
  autresOnglets?.postMessage(nouvelles);
  return ecrire((table) => { for (const l of nouvelles) table.put(l, cleSerie(l)); });
}

if (autresOnglets) {
  autresOnglets.onmessage = ({ data }) => {
    if (!data) return lignes.clear(); // déconnexion
    for (const l of data) if (!(lignes.get(cleSerie(l))?.date > l.date)) lignes.set(cleSerie(l), l);
  };
}

/** Appelle `fonction` à chaque série notée ou effacée sur cet appareil. */
export const surJournal = (fonction) => abonnes.add(fonction);

function modifier(nouvelles) {
  const maintenant = Date.now();
  ranger(nouvelles.map((l) => ({ ...l, date: Math.max(maintenant, (lignes.get(cleSerie(l))?.date ?? 0) + 1), attente: true })));
  for (const prevenir of abonnes) prevenir();
}

/** Séries réalisées, de la plus ancienne à la plus récente. */
export const lireJournal = () => [...lignes.values()].filter((l) => !l.supprime)
  .sort((a, b) => a.debut - b.debut || a.position - b.position || a.serie - b.serie);

export const lireSerie = (repere) => {
  const ligne = lignes.get(cleSerie(repere));
  return ligne?.supprime ? undefined : ligne;
};

export const noterSerie = (serie) => modifier([{
  repetitions: null, charge: null, effort: null, duree: null, distance: null, ...serie, supprime: false,
}]);

export const supprimerSeance = (debut) => modifier(lireJournal().filter((l) => l.debut === debut).map((l) => ({ ...l, supprime: true })));

export const journalEnAttente = () => [...lignes.values()].filter((l) => l.attente);

/** Après l'envoi, seules les lignes inchangées depuis quittent l'attente. */
export const confirmerJournal = (envoyees) => ranger(envoyees
  .filter((l) => lignes.get(cleSerie(l))?.date === l.date)
  .map(({ attente, ...l }) => l));

export const dernierRecu = () => recuJusque;

/** Intègre les lignes de la base. Renvoie vrai si l'une d'elles apporte du nouveau. */
export async function recevoirJournal(recues, jusque) {
  const nouvelles = lignesNouvelles(lignes, recues);
  if (nouvelles.length) await ranger(nouvelles);
  if (jusque !== recuJusque) {
    recuJusque = jusque;
    await ecrire((_, etat) => { etat.put(jusque, 'recuJusque'); });
  }
  return nouvelles.length > 0;
}

export function viderJournal() {
  lignes.clear();
  recuJusque = null;
  autresOnglets?.postMessage(null);
  return ecrire((table, etat) => {
    table.clear();
    etat.clear();
  });
}
