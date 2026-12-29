import { aujourdhui, jourLong, majuscule } from '../../../socle/dates.js';
import { montrerAvis, ouvrirDialogue } from '../../../socle/dialogue.js';
import { ressentis } from '../../../socle/donnees.js';
import { echapper, nombre } from '../../../socle/texte.js';

const ZONES = [
  'Pied', 'Cheville', 'Tendon d’Achille', 'Mollet', 'Tibia', 'Genou', 'Cuisse, devant', 'Cuisse, derrière', 'Hanche', 'Fessier',
  'Bas du dos', 'Haut du dos', 'Épaule', 'Coude', 'Poignet', 'Cou', 'Autre',
];
const COTES = { gauche: 'Gauche', droit: 'Droit' };

/** « Genou, côté droit ». */
export const ecrireZone = ({ zone, cote }) => [zone ?? 'Zone non précisée', cote && `côté ${cote}`].filter(Boolean).join(', ');

const vierge = (jour) => ({ jour, douleur: null, zone: null, cote: null, poids: null, note: null });

/** « Rien à signaler » : une seule touche. */
export function noterRien() {
  const r = ressentis.trouver({ jour: aujourdhui() }) ?? vierge(aujourdhui());
  montrerAvis('Aucune douleur aujourd’hui, c’est noté.', ressentis.noter([{ ...r, douleur: 0, zone: null, cote: null }]));
}

/** Fenêtre d'un jour : douleur, poids et note. `suggestion` : dernière douleur connue, dont la zone est proposée. */
export async function editerRessenti(jour = aujourdhui(), suggestion = null) {
  const connu = ressentis.trouver({ jour });
  const r = connu ?? vierge(jour);
  const lieu = r.zone ? r : suggestion ?? r;
  const reponse = await ouvrirDialogue({
    titre: jour === aujourdhui() ? 'Comment tu te sens' : majuscule(jourLong(jour)),
    corps: `
      <fieldset class="douleurs"><legend>Douleur, de 0 (aucune) à 10</legend>${Array.from({ length: 11 }, (_, i) => `
        <label><input type="radio" name="douleur" value="${i}"${r.douleur === i ? ' checked' : ''}><span>${i}</span></label>`).join('')}
      </fieldset>
      <div class="ou" hidden>
        <label>Où<select name="zone"><option value="">Zone non précisée</option>${ZONES.map((z) => `<option${z === lieu.zone ? ' selected' : ''}>${z}</option>`).join('')}</select></label>
        <label>Côté<select name="cote"><option value="">Les deux ou au milieu</option>${Object.entries(COTES).map(([id, nom]) => `<option value="${id}"${id === lieu.cote ? ' selected' : ''}>${nom}</option>`).join('')}</select></label>
      </div>
      <label>Poids du jour (kg), facultatif<input name="poids" inputmode="decimal" autocomplete="off" value="${r.poids ? nombre(Number(r.poids)) : ''}"></label>
      <label>Note<textarea name="note" rows="2" placeholder="Fatigue, maladie, stress…">${echapper(r.note ?? '')}</textarea></label>`,
    pied: `${connu ? '<button class="secondaire danger" value="supprimer" formnovalidate>Effacer</button>' : ''}<button class="principal" value="enregistrer">Enregistrer</button>`,
    brancher(f) {
      const { poids } = f.elements;
      const verifier = () => {
        f.querySelector('.ou').hidden = !(Number(f.elements.douleur.value) > 0);
        const kilos = lireKilos(poids.value);
        poids.setCustomValidity(poids.value.trim() && !(kilos >= 20 && kilos <= 300) ? 'Indique un poids en kilos, par exemple 70,5.' : '');
      };
      f.addEventListener('input', verifier);
      verifier();
    },
  });
  if (!reponse) return;
  if (reponse.action === 'supprimer') return montrerAvis('Saisie effacée.', ressentis.supprimer([connu]));
  const { champs } = reponse;
  const douleur = champs.douleur === undefined ? null : Number(champs.douleur);
  const suivant = {
    ...r,
    douleur,
    zone: (douleur && champs.zone) || null,
    cote: (douleur && champs.cote) || null,
    poids: champs.poids.trim() ? lireKilos(champs.poids) : null,
    note: champs.note.trim() || null,
  };
  if (Object.keys(vierge(jour)).every((c) => (c === 'poids' ? Number(r[c]) === Number(suivant[c]) : r[c] === suivant[c]))) return;
  montrerAvis('C’est noté.', ressentis.noter([suivant]));
}

const lireKilos = (texte) => Math.round(Number(texte.trim().replace(',', '.')) * 10) / 10;
