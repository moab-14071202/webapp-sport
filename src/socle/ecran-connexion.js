import { connecter } from './connexion.js';
import { echapper } from './texte.js';

/** Écran de connexion. La promesse se résout une fois le compte connecté. */
export function afficherConnexion(racine, { titre, compte }) {
  document.title = `Connexion · ${titre}`;
  racine.innerHTML = `
    <main class="page connexion">
      <h1 tabindex="-1">${titre}</h1>
      <p>${compte ? 'Ta session est terminée. Reconnecte-toi pour continuer\u00a0: tes données sont toujours là.' : 'Connecte-toi pour retrouver tes séances.'}</p>
      <form>
        <label>Adresse e-mail
          <input type="email" name="email" autocomplete="username" required value="${echapper(compte?.email ?? '')}" />
        </label>
        <label>Mot de passe
          <input type="password" name="motDePasse" autocomplete="current-password" required />
        </label>
        <p class="refus" role="alert"></p>
        <button type="submit" class="principal">Se connecter</button>
      </form>
    </main>`;
  const formulaire = racine.querySelector('form');
  const bouton = formulaire.querySelector('button');
  const refus = formulaire.querySelector('.refus');
  return new Promise((resoudre) => {
    formulaire.addEventListener('submit', async (evenement) => {
      evenement.preventDefault();
      if (bouton.disabled) return;
      bouton.disabled = true;
      bouton.textContent = 'Connexion…';
      refus.textContent = '';
      const { email, motDePasse } = formulaire.elements;
      const erreur = await connecter(email.value.trim(), motDePasse.value).catch((e) => e.message);
      if (!erreur) return resoudre();
      refus.textContent = erreur;
      bouton.disabled = false;
      bouton.textContent = 'Se connecter';
      motDePasse.select();
    });
  });
}
