import { deconnecter } from './connexion.js';
import { aujourdhui } from './dates.js';
import { rangee } from './dessin.js';
import { COLLECTIONS } from './donnees.js';
import { etatGarmin, importerGarmin, panneGarmin, surGarmin } from './garmin.js';
import { icone } from './icones.js';
import { lireJournal } from './journal.js';
import { lireReglages } from './reglages.js';
import { lireReserve } from './reserve.js';
import { resteAEnvoyer, surSynchro, synchroniser } from './synchro.js';
import { echapper } from './texte.js';

/** État de la synchronisation, import Garmin, export et déconnexion. */
export const panneauCompte = () => `
  <section class="bloc compte"><div class="titre"><h2>Mes données</h2></div>
    <div class="rangees">
      <div class="rangee">${icone('synchro')}<span class="dit"><b>${echapper(lireReserve().compte?.email ?? 'Compte')}</b><span class="synchro" role="status"></span></span></div>
      ${rangee({ tete: icone('importer'), titre: 'Importer de Garmin', detail: '\u00a0', attributs: 'data-compte="garmin"' }).replace('<span>\u00a0', '<span class="garmin" role="status">')}
      ${rangee({ tete: icone('exporter'), titre: 'Exporter mes données', detail: 'Un fichier avec tout ce que l’app connaît', attributs: 'data-compte="exporter"' })}
      ${rangee({ tete: icone('quitter'), titre: 'Se déconnecter', attributs: 'data-compte="quitter"' })}
    </div>
  </section>`;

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
  history.replaceState(null, '', location.pathname); // à la reconnexion, on revient à l'accueil
  location.reload();
}

function ecrireGarmin(panneau) {
  const { date, arret, reste, jours, enCours } = etatGarmin();
  const quand = date && new Date(date).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
  panneau.querySelector('.garmin').textContent = enCours ? 'Import Garmin en cours…'
    : panneGarmin(arret) || (reste ? `Import Garmin\u00a0: encore ${reste} activité${reste > 1 ? 's' : ''} à détailler`
      : jours ? `Import Garmin\u00a0: encore ${jours} jours de santé à reprendre` : quand ? `Dernier import ${quand}` : 'Activités et santé');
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
