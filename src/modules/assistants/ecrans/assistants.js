import { base, URL_BASE } from '../../../socle/connexion.js';
import { dateLongue } from '../../../socle/dates.js';
import { retour } from '../../../socle/dessin.js';
import { montrerAvis } from '../../../socle/dialogue.js';
import { icone } from '../../../socle/icones.js';
import { echapper } from '../../../socle/texte.js';

const ADRESSE = `${URL_BASE}/functions/v1/assistant`;

/** Page « Mes assistants » : adresse à donner à un assistant, et accès en cours. */
export function afficherAssistants(racine) {
  racine.innerHTML = `
    <main class="page etroite assistants">
      <div class="barre-retour">${retour('#reglages', 'Réglages')}</div>
      <h1 tabindex="-1">Mes assistants</h1>
      <p class="phrase">Relie ton IA à l’app\u00a0: elle voit tes statistiques, te conseille et ajoute des séances à ton calendrier.</p>
      <section class="bloc"><h2>Accès en cours</h2><div data-acces role="status"><p class="doux">Chargement…</p></div></section>
      <section class="bloc"><h2>Relier</h2>
        <ol class="puces">
          <li>Copie cette adresse.</li>
          <li>Dans ton IA, sur un ordinateur, ajoute un connecteur personnalisé (serveur MCP) et colle-la.</li>
          <li>Connecte-toi ici quand elle te le demande, puis touche «\u00a0Autoriser\u00a0».</li>
        </ol>
        <p class="note adresse"><code>${echapper(ADRESSE)}</code></p>
        <button type="button" class="principal" data-copier>Copier l’adresse</button>
      </section>
      <section class="bloc"><h2>À lui demander</h2>
        <ul class="puces"><li>«\u00a0Fais le point sur ma forme et dis-moi quoi faire cette semaine.\u00a0»</li>
          <li>«\u00a0Ajoute-moi trois séances de course la semaine prochaine.\u00a0»</li>
          <li>«\u00a0Je suis en déplacement jeudi, réorganise ma semaine.\u00a0»</li></ul>
        <p class="aide">Il lit tout, mais n’écrit que des séances prévues, à partir d’aujourd’hui. Vérifie ses conseils\u00a0: il peut se tromper, et il ne remplace pas un médecin.</p>
      </section>
    </main>`;
  const zone = racine.querySelector('[data-acces]');
  let quitte = false;

  async function lister() {
    const { data, error } = await base.auth.oauth.listGrants().catch((erreur) => ({ error: erreur }));
    if (quitte) return;
    if (error) {
      console.error(error);
      zone.innerHTML = '<p>La liste n’a pas pu être lue. Il faut une connexion internet.</p>';
      return;
    }
    zone.innerHTML = data.length ? `<ul class="rangees">${data.map(({ client, granted_at: depuis }) => `
      <li class="rangee">${icone('assistants')}<span class="dit"><b>${echapper(client.name || 'Assistant')}</b><span>Depuis le ${dateLongue(depuis.slice(0, 10))}</span></span>
        <button type="button" class="lien danger" data-couper="${echapper(client.id)}">Couper l’accès</button></li>`).join('')}</ul>` : '<p class="doux">Aucun assistant n’a accès à tes données.</p>';
  }

  async function surClic({ target }) {
    const bouton = target.closest('button');
    if (bouton?.matches('[data-copier]')) {
      try {
        await navigator.clipboard.writeText(ADRESSE);
        montrerAvis('Adresse copiée.');
      } catch { // copie refusée par le navigateur : on la sélectionne
        getSelection().selectAllChildren(racine.querySelector('.adresse'));
      }
    }
    const { couper } = bouton?.dataset ?? {};
    if (!couper) return;
    bouton.disabled = true;
    const { error } = await base.auth.oauth.revokeGrant({ clientId: couper });
    montrerAvis(error ? 'L’accès n’a pas pu être coupé. Réessaie.' : 'Accès coupé.');
    await lister();
  }
  racine.addEventListener('click', surClic);
  lister();
  return () => {
    quitte = true;
    racine.removeEventListener('click', surClic);
  };
}
