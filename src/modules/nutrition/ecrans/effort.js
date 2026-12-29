import { jourLong } from '../../../socle/dates.js';
import { montrerAvis, ouvrirDialogue } from '../../../socle/dialogue.js';
import { activites, ravitaillements } from '../../../socle/donnees.js';
import { aRavitailler, lireReperes, objectifGlucides, REPERES } from '../../../socle/glucides.js';
import { enregistrerReglage } from '../../../socle/reglages.js';
import { ecrireDuree, nomSport } from '../../../socle/sports.js';
import { mesProduits } from '../services/aliments.js';
import { dejaNotes, parHeure, situer } from '../services/calculs.js';
import { composer, DEPART } from './saisie.js';

const VENTRES = { bien: 'Bien', moyen: 'Moyen', mal: 'Mal' };
const PLACES = { sous: 'sous ton objectif', dans: 'dans ton objectif', dessus: 'au-dessus de ton objectif' };
const MAXIMUM = 150; // g/h, garde-fou de saisie
/** Pour noter des grammes lus sur un emballage, sans créer de produit. */
const DIRECT = { aliment: 'glucides', nom: 'Glucides, en grammes', unite: 'g', kcal: 400, glucides: 100, proteines: 0 };

const enMinutes = (a) => a.duree / 60;

/** Activité où l'on peut se ravitailler. */
export const activiteLongue = (a) => aRavitailler({ sport: a.sport, duree: enMinutes(a) });

/** Ce qui a été pris pendant une activité : { note, parHeure, objectif, place }. `note` absent : rien n'est encore noté. */
export function lireEffort(a) {
  const note = ravitaillements.trouver({ activite: a.id });
  const objectif = objectifGlucides({ sport: a.sport, duree: enMinutes(a) });
  const heure = note ? parHeure(note.lignes, a.duree) : null;
  return { note, objectif, parHeure: heure, place: note && objectif ? situer(heure, objectif) : null };
}

/** « 62 g par heure, dans ton objectif ». */
export const ecrireEffort = ({ parHeure: heure, place }) => `${heure}\u00a0g de glucides par heure${place ? `, ${PLACES[place]}` : ''}`;
export const ecrireVentre = (ventre) => (ventre ? `ventre\u00a0: ${VENTRES[ventre].toLowerCase()}` : '');

/** Fenêtre de ce qui a été pris pendant une activité. */
export async function editerEffort(id) {
  const a = activites.trouver({ id });
  if (!a) return;
  const { note, objectif } = lireEffort(a);
  const anciens = ravitaillements.lire().map((r) => ({ jour: activites.trouver({ id: r.activite })?.jour ?? '', lignes: r.lignes }))
    .sort((x, y) => y.jour.localeCompare(x.jour)).map((r) => r.lignes);
  const connus = dejaNotes([...anciens, mesProduits().map((p) => ({ ...p, quantite: DEPART[p.unite] })), [{ ...DIRECT, quantite: 30 }]]);
  const reponse = await composer({
    titre: 'Pendant la séance',
    lignes: note?.lignes ?? [],
    connus,
    vide: true, // n'avoir rien pris est une information
    resumer(lignes) {
      const heure = parHeure(lignes, a.duree);
      return `<b>${heure}\u00a0g</b> de glucides par heure${objectif ? `, ${PLACES[situer(heure, objectif)]} (${objectif.bas} à ${objectif.haut}\u00a0g)` : ''}.`;
    },
    bas: `
      <fieldset class="reponses"><legend>Comment ton ventre a réagi</legend>${Object.entries(VENTRES).map(([v, nom]) => `
        <label><input type="radio" name="ventre" value="${v}"${note?.ventre === v ? ' checked' : ''}><span>${nom}</span></label>`).join('')}</fieldset>
      <p class="aide">${nomSport(a.sport)}, ${ecrireDuree(Math.round(enMinutes(a)))}, ${jourLong(a.jour)}.</p>`,
    pied: `${note ? '<button class="secondaire danger" value="supprimer" formnovalidate>Effacer</button>' : ''}<button class="principal" value="enregistrer">Enregistrer</button>`,
  });
  if (!reponse) return;
  if (reponse.action === 'supprimer') return montrerAvis('Saisie effacée.', ravitaillements.supprimer([note]));
  montrerAvis('C’est noté.', ravitaillements.noter([{ ...note, activite: id, lignes: reponse.lignes, ventre: reponse.champs.ventre ?? null }]));
}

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
