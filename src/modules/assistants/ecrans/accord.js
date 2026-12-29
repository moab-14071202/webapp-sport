import { afficherConnexion } from '../../../socle/ecran-connexion.js';
import { base } from '../../../socle/connexion.js';
import { lireReserve } from '../../../socle/reserve.js';
import { echapper } from '../../../socle/texte.js';
import { lireAdresse } from '../services/adresses.js';

const PARAMETRE = 'authorization_id';

/** Demande d'accord en attente dans l'adresse de la page, ou null. */
export const demandeEnAttente = () => new URLSearchParams(location.search).get(PARAMETRE);

const partir = (url) => {
  location.replace(url);
  return new Promise(() => {}); // la page s'en va
};

/** Retire la demande de l'adresse et laisse l'app s'ouvrir. */
const oublier = () => history.replaceState(null, '', location.pathname + location.hash);

/** Écran d'accord. Se résout si la personne préfère ouvrir l'app ; sinon la page repart chez l'assistant. */
export async function demanderAccord(racine, { titre, demande }) {
  document.title = `Autoriser un assistant · ${titre}`;
  racine.innerHTML = '<p class="attente" role="status">Chargement…</p>';
  const { data: { session } } = await base.auth.getSession();
  if (!session) await afficherConnexion(racine, { titre, compte: lireReserve().compte });
  const { data, error } = await base.auth.oauth.getAuthorizationDetails(demande);
  if (data?.redirect_url) return partir(data.redirect_url); // accord déjà donné

  const adresse = data && lireAdresse(data.redirect_uri);
  const nom = data && echapper(data.client.name || 'Un assistant');
  const continuer = '<button type="button" class="second" data-accord="app">Ouvrir l’app</button>';
  racine.innerHTML = `
    <main class="page connexion accord">
      ${error ? `
        <h1 tabindex="-1">Demande expirée</h1>
        <p>Cette demande n’est plus valable. Recommence depuis ton assistant.</p>${continuer}`
      : !adresse.sur ? `
        <h1 tabindex="-1">Demande refusée</h1>
        <p>« ${nom} » demande l’accès à tes données depuis une adresse que l’app ne connaît pas\u00a0: <b>${echapper(adresse.nom)}</b>. Par sécurité, l’accès est bloqué.</p>
        <button type="button" class="principal" data-accord="refuser">Refuser</button>`
      : `
        <h1 tabindex="-1">Autoriser ${nom}\u00a0?</h1>
        <p>Demande envoyée par <b>${echapper(adresse.nom)}</b>.</p>
        <h2>Il pourra</h2>
        <ul class="puces"><li>lire tes séances, tes statistiques, ta santé, ta musculation et ta nutrition</li><li>ajouter, modifier ou supprimer des séances prévues</li></ul>
        <h2>Il ne pourra pas</h2>
        <ul class="puces"><li>toucher à tes activités faites, ni à tes saisies</li><li>voir ton mot de passe</li></ul>
        <p>N’accepte que si tu viens de lancer cette demande toi-même. Tu pourras couper l’accès à tout moment, dans Compte et réglages.</p>
        <p class="refus" role="alert"></p>
        <button type="button" class="principal" data-accord="accepter">Autoriser</button>
        <button type="button" class="second" data-accord="refuser">Refuser</button>`}
    </main>`;
  racine.querySelector('h1').focus({ preventScroll: true });

  return new Promise((ouvrir) => {
    racine.querySelector('main').addEventListener('click', async ({ target }) => {
      const choix = target.closest('[data-accord]')?.dataset.accord;
      if (!choix) return;
      if (choix === 'app') {
        oublier();
        return ouvrir();
      }
      const boutons = racine.querySelectorAll('[data-accord]');
      for (const b of boutons) b.disabled = true;
      const methode = choix === 'accepter' ? 'approveAuthorization' : 'denyAuthorization';
      const reponse = await base.auth.oauth[methode](demande, { skipBrowserRedirect: true });
      if (reponse.data?.redirect_url && adresse.sur) return partir(reponse.data.redirect_url);
      if (!adresse.sur) { // on ne renvoie pas vers une adresse inconnue
        oublier();
        return ouvrir();
      }
      for (const b of boutons) b.disabled = false;
      racine.querySelector('.refus').textContent = 'La base n’a pas répondu. Vérifie ta connexion internet, puis réessaie.';
    });
  });
}
