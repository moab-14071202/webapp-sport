import { ajouterJours, aujourdhui, jourLong } from '../../../socle/dates.js';
import { montrerAvis } from '../../../socle/dialogue.js';
import { ravitaillements, repas, repasHabituels } from '../../../socle/donnees.js';
import { echapper } from '../../../socle/texte.js';
import { dejaNotes, totaliser } from '../services/calculs.js';
import { composer } from './saisie.js';

export const MOMENTS = { 'petit-dejeuner': 'Petit-déjeuner', dejeuner: 'Déjeuner', collation: 'Collation', diner: 'Dîner' };

const habituels = () => repasHabituels.lire().sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
const resume = (lignes) => `${lignes.map((l) => l.nom.split(',')[0]).join(', ')} · ${totaliser(lignes).glucides}\u00a0g de glucides`;

/** Aliments déjà notés, ceux du même moment de la journée d'abord. */
function connusPour(moment) {
  const tous = repas.lire().sort((a, b) => b.jour.localeCompare(a.jour));
  return dejaNotes([
    ...tous.filter((r) => r.moment === moment), ...tous.filter((r) => r.moment !== moment), ...ravitaillements.lire(),
  ].map((r) => r.lignes));
}

const champNom = (nom = '') => `<label>Nom du repas<input name="nom" required maxlength="80" autocomplete="off" value="${echapper(nom)}"></label>`;

/** Fenêtre d'un repas : habituels et repas de la veille en une touche, recherche, quantités. */
export async function editerRepas(jour, moment) {
  const connu = repas.trouver({ jour, moment });
  const veille = repas.trouver({ jour: ajouterJours(jour, -1), moment });
  const reponse = await composer({
    titre: MOMENTS[moment],
    lignes: connu?.lignes ?? [],
    connus: connusPour(moment),
    raccourcis: [
      ...(!connu && veille?.lignes.length ? [{ valeur: 'veille', nom: jour === aujourdhui() ? 'Comme hier' : `Comme ${jourLong(veille.jour)}`, detail: resume(veille.lignes), lignes: veille.lignes }] : []),
      ...habituels().map((h) => ({ valeur: h.id, nom: h.nom, detail: resume(h.lignes), lignes: h.lignes })),
    ],
    bas: `<div class="nom-habituel"><label class="case"><input type="checkbox" name="habituel">Garder comme repas habituel</label><div hidden>${champNom()}</div></div>`,
    pied: `${connu ? '<button class="secondaire danger" value="supprimer" formnovalidate>Effacer</button>' : ''}<button class="principal" value="enregistrer">Enregistrer</button>`,
    brancher(f) {
      const { habituel, nom } = f.elements;
      const basculer = () => {
        f.querySelector('.nom-habituel > div').hidden = !habituel.checked;
        nom.disabled = !habituel.checked; // un champ caché ne bloque pas l'envoi
      };
      habituel.addEventListener('change', () => {
        basculer();
        if (habituel.checked) nom.focus();
      });
      basculer();
    },
  });
  if (!reponse) return;
  if (reponse.action === 'supprimer') return montrerAvis('Repas effacé.', repas.supprimer([connu]));
  const { lignes, champs } = reponse;
  const annuler = [repas.noter([{ ...connu, jour, moment, lignes }])];
  if (champs.habituel) annuler.push(repasHabituels.noter([{ id: crypto.randomUUID(), nom: champs.nom.trim() || MOMENTS[moment], lignes }]));
  montrerAvis(champs.habituel ? 'Repas noté et gardé dans tes habituels.' : 'Repas noté.', () => { for (const remettre of annuler) remettre(); });
}

/** Fenêtre d'un repas habituel. */
export async function editerHabituel(id) {
  const h = repasHabituels.trouver({ id });
  if (!h) return;
  const reponse = await composer({
    titre: 'Repas habituel',
    lignes: h.lignes,
    connus: connusPour(),
    bas: `<div class="nom-habituel">${champNom(h.nom)}</div>`,
    pied: '<button class="secondaire danger" value="supprimer" formnovalidate>Supprimer</button><button class="principal" value="enregistrer">Enregistrer</button>',
  });
  if (!reponse) return;
  if (reponse.action === 'supprimer') return montrerAvis('Repas habituel supprimé.', repasHabituels.supprimer([h]));
  montrerAvis('Repas habituel modifié.', repasHabituels.noter([{ ...h, nom: reponse.champs.nom.trim() || h.nom, lignes: reponse.lignes }]));
}
