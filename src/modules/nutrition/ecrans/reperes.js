import { montrerAvis, ouvrirDialogue } from '../../../socle/dialogue.js';
import { lireReperes, REPERES } from '../../../socle/glucides.js';
import { enregistrerReglage } from '../../../socle/reglages.js';

const MAXIMUM = 150; // g/h, garde-fou de saisie

/** Fenêtre des repères de glucides. Renvoie vrai s'ils ont changé. */
export async function editerReperes() {
  const actuels = lireReperes();
  const ligne = (cle, titre) => `
    <fieldset class="bornes"><legend>${titre}</legend>
      <label>De<input name="${cle}-bas" inputmode="numeric" required autocomplete="off" value="${actuels[cle][0]}"></label>
      <label>à<input name="${cle}-haut" inputmode="numeric" required autocomplete="off" value="${actuels[cle][1]}"></label><span>g par heure</span>
    </fieldset>`;
  const reponse = await ouvrirDialogue({
    titre: 'Mes objectifs de glucides',
    corps: `
      ${ligne('moyen', 'Séances de 1\u00a0h à 2\u00a0h\u00a030')}
      ${ligne('long', 'Séances de plus de 2\u00a0h\u00a030')}
      <p class="aide">Monte petit à petit, à l’entraînement\u00a0: le ventre s’habitue. Au-delà de 60\u00a0g par heure, prends des produits qui mélangent glucose et fructose. Ces repères viennent d’études sur l’endurance, ce n’est pas un avis médical.</p>`,
    pied: '<button class="secondaire" value="revenir" formnovalidate>Valeurs de départ</button><button class="principal" value="enregistrer">Enregistrer</button>',
    brancher(f) {
      const verifier = () => {
        for (const cle of Object.keys(REPERES)) {
          const [bas, haut] = [f.elements[`${cle}-bas`], f.elements[`${cle}-haut`]];
          for (const champ of [bas, haut]) champ.setCustomValidity(/^\d+$/.test(champ.value.trim()) && Number(champ.value) <= MAXIMUM ? '' : `Indique un nombre entre 0 et ${MAXIMUM}.`);
          if (!haut.validationMessage && Number(haut.value) < Number(bas.value)) haut.setCustomValidity('Le deuxième nombre est plus petit que le premier.');
        }
      };
      f.addEventListener('input', verifier);
      verifier();
    },
  });
  if (!reponse) return false;
  enregistrerReglage('glucides', reponse.action === 'revenir' ? undefined
    : Object.fromEntries(Object.keys(REPERES).map((cle) => [cle, ['bas', 'haut'].map((b) => Number(reponse.champs[`${cle}-${b}`]))])));
  montrerAvis('Objectifs enregistrés.');
  return true;
}
