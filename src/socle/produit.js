// Produits ajoutés à la main : gels, barres, boissons.
import { lireNombre } from './champs.js';
import { montrerAvis, ouvrirDialogue } from './dialogue.js';
import { produits } from './donnees.js';
import { echapper, nombre } from './texte.js';

const UNITES = { unite: 'une unité (gel, barre, sachet, bidon)', g: '100 g', ml: '100 ml' };
const VALEURS = [['glucides', 'Glucides (g)', 1000], ['proteines', 'Protéines (g)', 1000], ['kcal', 'Calories (kcal)', 5000]]; // le plus grand pour une unité

const nombreOuRien = (valeur) => (valeur === null || valeur === undefined ? null : Number(valeur));

/** Produit au format d'un aliment. */
const versAliment = (p) => ({
  aliment: p.id, nom: p.nom, unite: p.unite, kcal: nombreOuRien(p.kcal), glucides: Number(p.glucides), proteines: nombreOuRien(p.proteines),
});

export const mesProduits = () => produits.lire().map(versAliment).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));

/** Fenêtre d'un produit, neuf ou existant, à recopier de son étiquette. Renvoie l'aliment enregistré, ou null. */
export async function editerProduit(produit, nom = '') {
  const p = produit ?? { nom, unite: 'unite' };
  const reponse = await ouvrirDialogue({
    titre: produit ? 'Produit' : 'Nouveau produit',
    corps: `
      <label>Nom<input name="nom" required maxlength="80" autocomplete="off" value="${echapper(p.nom)}" placeholder="Gel citron, boisson…"></label>
      <label>Valeurs pour<select name="unite">${Object.entries(UNITES).map(([id, texte]) => `<option value="${id}"${id === p.unite ? ' selected' : ''}>${texte}</option>`).join('')}</select></label>
      <div class="trio">${VALEURS.map(([cle, titre]) => `
        <label>${titre}<input name="${cle}" inputmode="decimal" autocomplete="off"${cle === 'glucides' ? ' required' : ' placeholder="Facultatif"'} value="${p[cle] === null || p[cle] === undefined ? '' : nombre(Number(p[cle]))}"></label>`).join('')}
      </div>
      <p class="aide">Recopie l’étiquette. Tu ne le feras qu’une fois.${produit ? ' Les repas déjà notés ne changent pas.' : ''}</p>`,
    pied: `${produit ? '<button class="secondaire danger" value="supprimer" formnovalidate>Supprimer</button>' : ''}<button class="principal" value="enregistrer">${produit ? 'Enregistrer' : 'Ajouter'}</button>`,
    brancher(f) {
      const verifier = () => {
        for (const [cle, , limite] of VALEURS) {
          const champ = f.elements[cle];
          const valeur = lireNombre(champ.value);
          const maxi = f.elements.unite.value === 'unite' ? limite : cle === 'kcal' ? 900 : 100;
          champ.setCustomValidity(valeur === null || (valeur >= 0 && valeur <= maxi) ? '' : `Indique un nombre entre 0 et ${maxi}.`);
        }
      };
      f.addEventListener('input', verifier);
      verifier();
    },
  });
  if (!reponse) return null;
  if (reponse.action === 'supprimer') {
    montrerAvis('Produit supprimé.', produits.supprimer([produit]));
    return null;
  }
  const { champs } = reponse;
  const suivant = {
    ...produit,
    id: produit?.id ?? crypto.randomUUID(),
    nom: champs.nom.trim() || 'Produit',
    unite: champs.unite,
    ...Object.fromEntries(VALEURS.map(([cle]) => [cle, lireNombre(champs[cle])])),
  };
  produits.noter([suivant]);
  return versAliment(suivant);
}
