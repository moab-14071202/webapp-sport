import { base } from './connexion.js';
import { aujourdhui } from './dates.js';
import { ecrireReserve, lireReserve } from './reserve.js';
import { synchroniser } from './synchro.js';

const FONCTION = 'importer-garmin';
const PAUSE = 10 * 60000; // ms entre deux imports automatiques
const SUITE = 4000; // ms entre deux morceaux d'un long import
const abonnes = new Set();
let enCours = null;
let minuterie = 0;

const PANNES = {
  cle_absente: 'La clé Garmin n’est pas encore enregistrée.',
  cle_refusee: 'La clé Garmin est refusée ou a expiré : il faut en créer une nouvelle.',
  limite: 'Garmin limite les demandes pour le moment. L’import reprendra tout seul.',
  garmin_injoignable: 'Garmin ne répond pas. L’import reprendra tout seul.',
  reseau: 'Import impossible pour le moment. Il reprendra tout seul.',
};

/** État de l'import : { date, arret, reste, jours, muettes } du dernier essai, et `enCours`. */
export const etatGarmin = () => ({ ...lireReserve().garmin, enCours: Boolean(enCours) });
export const panneGarmin = (arret) => (arret ? PANNES[arret] ?? PANNES.reseau : '');

/** Appelle `fonction` à chaque changement d'état. Renvoie une fonction d'arrêt. */
export function surGarmin(fonction) {
  abonnes.add(fonction);
  return () => abonnes.delete(fonction);
}
const prevenir = () => { for (const fonction of abonnes) fonction(); };

async function importer() {
  const { compte } = lireReserve();
  const { data, error } = await base.functions.invoke(FONCTION, { body: { jour: aujourdhui() } });
  if (lireReserve().compte?.id !== compte?.id) return; // déconnexion entre-temps
  const { nouvelles = 0, reste = 0, jours = 0, muettes = [], arret = null } = error ? { arret: 'reseau' } : data;
  if (nouvelles) await synchroniser().catch((erreur) => console.warn('Synchronisation reportée :', erreur.message));
  ecrireReserve({ garmin: { date: Date.now(), arret, reste, jours, muettes } });
  if ((reste || jours) && !arret) {
    clearTimeout(minuterie);
    minuterie = setTimeout(() => { if (!document.hidden) importerGarmin(); }, SUITE);
  }
}

/** Demande les nouvelles activités et mesures à la fonction serveur. Un appel pendant l'import attend sa fin. */
export function importerGarmin() {
  if (!enCours) {
    enCours = importer()
      .catch((erreur) => console.warn('Import Garmin reporté :', erreur.message))
      .finally(() => {
        enCours = null;
        prevenir();
      });
    prevenir();
  }
  return enCours;
}

/** Import à l'ouverture, au retour dans l'app et au retour du réseau. */
export function lancerGarmin() {
  const essayer = () => {
    if (!document.hidden && navigator.onLine && !(Date.now() - lireReserve().garmin?.date < PAUSE)) importerGarmin();
  };
  window.addEventListener('online', essayer);
  document.addEventListener('visibilitychange', essayer);
  setInterval(essayer, 60000); // l'app peut rester ouverte
  essayer();
}
