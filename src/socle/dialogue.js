import { ICONES } from './icones.js';

/**
 * Ouvre une fenêtre de saisie. Renvoie `{ action, champs }` : valeur du bouton appuyé et contenu du formulaire,
 * ou null si on a fermé. `classe` : style à part ; `brancher(formulaire)` active les champs ; `lire(formulaire)` remplace la lecture des champs.
 */
export function ouvrirDialogue({ titre, classe = '', corps, pied, brancher, lire = (f) => Object.fromEntries(new FormData(f)) }) {
  const fenetre = document.createElement('dialog');
  fenetre.className = `fenetre ${classe}`.trim();
  fenetre.setAttribute('aria-labelledby', 'titre-fenetre');
  fenetre.innerHTML = `
    <form method="dialog">
      <header><h2 id="titre-fenetre" tabindex="-1" autofocus>${titre}</h2>
        <button type="button" class="fermer" aria-label="Fermer">${ICONES.fermer}</button></header>
      <div class="corps">${corps}</div>
      ${pied ? `<footer>${pied}</footer>` : ''}
    </form>`;
  const formulaire = fenetre.querySelector('form');
  document.body.append(fenetre);
  brancher?.(formulaire);
  return new Promise((suite) => {
    let resultat = null;
    formulaire.addEventListener('submit', ({ submitter }) => { resultat = { action: submitter?.value ?? '', champs: lire(formulaire) }; });
    fenetre.querySelector('.fermer').addEventListener('click', () => fenetre.close());
    fenetre.addEventListener('close', () => {
      fenetre.remove();
      suite(resultat);
    });
    fenetre.showModal();
  });
}

let avis = null;
let minuterie = 0;

/** Message bref en bas de l'écran, avec de quoi annuler. */
export function montrerAvis(texte, annuler) {
  avis ??= Object.assign(document.createElement('div'), { className: 'avis', role: 'status' });
  if (!avis.isConnected) document.body.append(avis);
  avis.innerHTML = `<span></span>${annuler ? '<button type="button">Annuler</button>' : ''}`;
  avis.querySelector('span').textContent = texte;
  const cacher = () => { avis.innerHTML = ''; };
  avis.querySelector('button')?.addEventListener('click', () => {
    clearTimeout(minuterie);
    cacher();
    annuler();
  });
  clearTimeout(minuterie);
  minuterie = setTimeout(cacher, 8000);
}
