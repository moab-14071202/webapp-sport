import { deconnecter } from './connexion.js';
import { aujourdhui } from './dates.js';
import { COLLECTIONS } from './donnees.js';
import { etatGarmin, importerGarmin, panneGarmin, surGarmin } from './garmin.js';
import { lireJournal } from './journal.js';
import { lireReglages } from './reglages.js';
import { lireReserve } from './reserve.js';
import { resteAEnvoyer, surSynchro, synchroniser } from './synchro.js';
import { echapper } from './texte.js';

/** Bas de l'accueil : état de la synchronisation, export et déconnexion. */
export const panneauCompte = () => `
  <footer class="compte">
    <p><span class="synchro" role="status"></span><br>${echapper(lireReserve().compte?.email ?? '')}</p>
    <p><span class="garmin" role="status"></span></p>
    <button type="button" class="secondaire" data-compte="garmin">Importer de Garmin</button>
    <a class="secondaire" href="#assistants">Mes assistants</a>
    <button type="button" class="secondaire" data-compte="exporter">Exporter mes données</button>
    <button type="button" class="secondaire" data-compte="quitter">Se déconnecter</button>
  </footer>`;

/** Télécharge toutes les données du compte dans un fichier JSON. */
function exporter() {
  const { compte, programmes } = lireReserve();
  const nettes = (lignes) => lignes.map(({ date, attente, supprime, ...ligne }) => ligne);
  const journal = nettes(lireJournal()).map(({ debut, ...serie }) => ({ seance: new Date(debut).toISOString(), ...serie }));
  const autres = Object.fromEntries(COLLECTIONS.slice(1).map((c) => [c.table, nettes(c.lire())]));
  const contenu = JSON.stringify({ exporteLe: new Date().toISOString(), compte: compte?.email, programmes, reglages: lireReglages(), journal, ...autres }, null, 2);
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(new Blob([contenu], { type: 'application/json' }));
  lien.download = `muscu-3d-${aujourdhui()}.json`;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 60000);
}

async function quitter(bouton) {
  bouton.disabled = true;
  await synchroniser().catch(() => {});
  if (resteAEnvoyer() && !confirm('Des modifications n’ont pas encore été envoyées. Elles seront perdues si tu te déconnectes maintenant. Continuer ?')) {
    bouton.disabled = false;
    return;
  }
  await deconnecter();
  location.hash = '';
  location.reload();
}

function ecrireGarmin(panneau) {
  const { date, arret, reste, jours, enCours } = etatGarmin();
  const quand = date && new Date(date).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
  panneau.querySelector('.garmin').textContent = enCours ? 'Import Garmin en cours…'
    : panneGarmin(arret) || (reste ? `Import Garmin\u00a0: encore ${reste} activité${reste > 1 ? 's' : ''} à détailler`
      : jours ? `Import Garmin\u00a0: encore ${jours} jours de santé à reprendre` : quand ? `Garmin importé ${quand}` : '');
  panneau.querySelector('[data-compte="garmin"]').disabled = enCours;
}

/** Active le panneau. Renvoie une fonction d'arrêt. */
export function brancherCompte(racine) {
  const panneau = racine.querySelector('.compte');
  const ecrireEtat = () => {
    panneau.querySelector('.synchro').textContent = resteAEnvoyer() ? 'Modifications à envoyer dès que possible' : 'Données synchronisées';
  };
  panneau.addEventListener('click', ({ target }) => {
    const bouton = target.closest('button');
    if (bouton?.dataset.compte === 'exporter') exporter();
    if (bouton?.dataset.compte === 'garmin') importerGarmin();
    if (bouton?.dataset.compte === 'quitter') quitter(bouton);
  });
  ecrireEtat();
  ecrireGarmin(panneau);
  const arrets = [surSynchro(ecrireEtat), surGarmin(() => ecrireGarmin(panneau))];
  return () => { for (const arreter of arrets) arreter(); };
}
