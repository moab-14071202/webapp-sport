import './socle/style/couleurs.css';
import './socle/style/base.css';
import './socle/style/ecrans.css';
import './socle/style/fenetres.css';
import './socle/style/muscu.css';
import { ouvrirApp } from './app.js';
import { demandeEnAttente, demanderAccord } from './modules/assistants/ecrans/accord.js';
import { lancerApparence } from './socle/apparence.js';
import { baseConfiguree, sessionGardee, surSessionFermee } from './socle/connexion.js';
import { COLLECTIONS } from './socle/donnees.js';
import { afficherConnexion } from './socle/ecran-connexion.js';
import { lancerGarmin } from './socle/garmin.js';
import { preparerHorsLigne, signalerAccueil } from './socle/horsligne.js';
import { lireReserve } from './socle/reserve.js';
import { lancerSynchro, surSynchro, synchroniser } from './socle/synchro.js';

const TITRE = 'Muscu 3D';
lancerApparence();
const racine = document.querySelector('#app');

const attendre = () => { racine.innerHTML = '<p class="attente" role="status">Chargement…</p>'; };

/** Première ouverture sur cet appareil : l'app a besoin des données de la base. */
async function premierChargement() {
  while (!lireReserve().programmes) {
    attendre();
    try {
      await synchroniser();
    } catch (erreur) {
      console.error(erreur);
      racine.innerHTML = `
        <div class="panne">
          <p>Tes données n’ont pas pu être chargées. Vérifie ta connexion internet, puis réessaie.</p>
          <button type="button" class="principal">Réessayer</button>
        </div>`;
      await new Promise((suite) => { racine.querySelector('button').addEventListener('click', suite, { once: true }); });
    }
  }
}

async function demarrer() {
  if (!baseConfiguree) {
    racine.innerHTML = '<p class="panne">La base de données n’est pas configurée. Voir la partie « Base de données » de README.md.</p>';
    return;
  }
  await Promise.all(COLLECTIONS.map((c) => c.ouvrir()));
  if (!sessionGardee()) {
    signalerAccueil(true); // une nouvelle version peut s'appliquer ici aussi
    preparerHorsLigne();
    await afficherConnexion(racine, { titre: TITRE, compte: lireReserve().compte });
    signalerAccueil(false);
  }
  const demande = demandeEnAttente();
  if (demande) await demanderAccord(racine, { titre: TITRE, demande });
  await premierChargement();
  attendre();
  const app = await ouvrirApp(racine, TITRE);
  surSynchro(({ change }) => { if (change) app.actualiser(); });
  // Session fermée : on redemande la connexion, mais jamais en pleine séance.
  surSessionFermee(() => app.auRepos(() => location.reload()));
  await lancerSynchro();
  lancerGarmin();
}

demarrer().catch((erreur) => {
  console.error(erreur);
  racine.innerHTML = '<p class="panne">L’app n’a pas pu démarrer. Vérifie ta connexion internet, puis recharge la page.</p>';
}).then(preparerHorsLigne);
