// Glucides pris pendant une séance faite, notés de la même façon partout : accueil, calendrier et page Nutrition.
import { glucidesDe, parHeure } from './apports.js';
import { lireNombre } from './champs.js';
import { jourLong } from './dates.js';
import { montrerAvis, ouvrirDialogue } from './dialogue.js';
import { activites, ravitaillements, seancesPrevues } from './donnees.js';
import { objectifGlucides, situer } from './glucides.js';
import { ICONES } from './icones.js';
import { editerProduit, mesProduits } from './produit.js';
import { ecrireDuree, nomSport } from './sports.js';
import { echapper } from './texte.js';

const PREFIXE = 'seance:'; // séance faite sans activité, repérée par la séance prévue
const VENTRES = { bien: 'Bien', moyen: 'Moyen', mal: 'Mal' };
const PLACES = { sous: 'sous ton objectif', dans: 'dans ton objectif', dessus: 'au-dessus de ton objectif' };
const PAS = 5; // g
const MAXIMUM = 1000; // g
const PORTION = { g: 30, ml: 500, unite: 1 }; // ajoutée par une touche, la première fois
const PROPOSES = 6;
/** Des grammes notés directement, sans dire d'où ils viennent. */
const DIRECT = { aliment: 'glucides', nom: 'Glucides', unite: 'g', kcal: 400, glucides: 100, proteines: 0 };

export const cleSeance = (id) => PREFIXE + id;

/** Séance faite repérée par `cle` : { cle, jour, sport, nom, duree en secondes ou null } ; undefined si elle n'existe plus. */
export function decrireSeance(cle) {
  if (cle.startsWith(PREFIXE)) {
    const s = seancesPrevues.trouver({ id: cle.slice(PREFIXE.length) });
    return s && { cle, jour: s.jour, sport: s.sport, nom: s.type, duree: s.duree ? s.duree * 60 : null };
  }
  const a = activites.trouver({ id: cle });
  return a && { cle, jour: a.jour, sport: a.sport, nom: a.nom, duree: a.duree };
}

/** Saisie d'une séance. L'activité la plus longue du jour reprend celle notée sur la séance prévue avant que Garmin n'arrive. */
function trouverNote({ cle, jour, sport }) {
  const sienne = ravitaillements.trouver({ activite: cle });
  if (sienne || cle.startsWith(PREFIXE)) return sienne;
  const [principale] = activites.lire().filter((a) => a.jour === jour && a.sport === sport).sort((a, b) => b.duree - a.duree);
  if (principale?.id !== cle) return undefined;
  return seancesPrevues.lire().filter((s) => s.jour === jour && s.sport === sport)
    .map((s) => ravitaillements.trouver({ activite: cleSeance(s.id) })).find(Boolean);
}

/** Glucides d'une séance : { note, total, parHeure, objectif, place }. `note` absente : rien n'est encore noté. */
export function lireGlucides(seance) {
  const note = trouverNote(seance);
  const objectif = objectifGlucides({ sport: seance.sport, duree: seance.duree / 60 });
  const heure = note ? parHeure(note.lignes, seance.duree) : null;
  return { note, objectif, total: note ? Math.round(glucidesDe(note.lignes)) : null, parHeure: heure, place: note && objectif ? situer(heure, objectif) : null };
}

/** « 110 g de glucides, 37 g par heure, sous ton objectif, ventre : bien ». */
export function ecrireGlucides({ note, total, parHeure: heure, place }) {
  return [
    `${total}\u00a0g de glucides`, total > 0 && heure !== null && `${heure}\u00a0g par heure`, place && PLACES[place],
    note.ventre && `ventre\u00a0: ${VENTRES[note.ventre].toLowerCase()}`,
  ].filter(Boolean).join(', ');
}

const etiquette = (seance) => {
  const g = seance && lireGlucides(seance);
  return g?.note ? `${g.total}\u00a0g de glucides` : 'Ajouter les glucides';
};

/** Bouton d'une carte ; vide si la séance n'existe plus. */
export function boutonGlucides(cle) {
  const seance = decrireSeance(cle);
  return seance ? `<button type="button" class="ouvrir" data-glucides="${echapper(cle)}">${etiquette(seance)}${ICONES.suivant}</button>` : '';
}

/** Le même, dans une fenêtre déjà ouverte : à brancher avec `brancherGlucides`. */
export const ligneGlucides = (cle) => `
  <button type="button" class="vers-activite" data-glucides="${echapper(cle)}"><span class="texte"><b>Pendant la séance</b><span>${etiquette(decrireSeance(cle))}</span></span>${ICONES.suivant}</button>`;

export function brancherGlucides(formulaire) {
  for (const bouton of formulaire.querySelectorAll('[data-glucides]')) {
    bouton.addEventListener('click', async () => {
      await editerGlucides(bouton.dataset.glucides);
      bouton.querySelector('.texte span').textContent = etiquette(decrireSeance(bouton.dataset.glucides));
    });
  }
}

/** Ce qu'une touche peut ajouter : aliments déjà pris à l'effort avec leur dernière quantité, puis produits. */
function touches() {
  const connus = new Map();
  const jourDe = (r) => decrireSeance(r.activite)?.jour ?? '';
  for (const l of ravitaillements.lire().sort((a, b) => jourDe(b).localeCompare(jourDe(a))).flatMap((r) => r.lignes)) {
    if (l.aliment !== DIRECT.aliment && !connus.has(l.aliment)) connus.set(l.aliment, l.unite === 'unite' ? { ...l, quantite: 1 } : l);
  }
  for (const p of mesProduits()) connus.set(p.aliment, { ...p, quantite: connus.get(p.aliment)?.quantite ?? PORTION[p.unite] });
  return [...connus.values()].slice(0, PROPOSES);
}

/** Fenêtre des glucides d'une séance : un nombre de grammes, tapé ou ajouté par les touches des produits. */
export async function editerGlucides(cle) {
  const seance = decrireSeance(cle);
  if (!seance) return;
  const { note, objectif, total } = lireGlucides(seance);
  let lignes = note?.lignes.map((l) => ({ ...l })) ?? [];
  const reponse = await ouvrirDialogue({
    titre: 'Glucides pendant la séance',
    corps: `
      <p class="quand">${[echapper(seance.nom ?? nomSport(seance.sport)), seance.duree && ecrireDuree(Math.round(seance.duree / 60)), jourLong(seance.jour)].filter(Boolean).join(', ')}</p>
      <div class="champ grammes"><label for="grammes">Combien de grammes\u00a0?</label><span class="pas">
        <button type="button" data-pas="-1" aria-label="Moins ${PAS} grammes">−</button>
        <input id="grammes" name="grammes" inputmode="numeric" autocomplete="off" required placeholder="0" value="${total ?? ''}"><i>g</i>
        <button type="button" data-pas="1" aria-label="Plus ${PAS} grammes">+</button></span></div>
      <p class="total" role="status"></p>
      <div class="touches" role="group" aria-label="Ajouter un produit"></div>
      <fieldset class="reponses"><legend>Ton ventre (facultatif)</legend>${Object.entries(VENTRES).map(([v, nom]) => `
        <label><input type="radio" name="ventre" value="${v}"${note?.ventre === v ? ' checked' : ''}><span>${nom}</span></label>`).join('')}</fieldset>`,
    pied: `${note ? '<button class="secondaire danger" value="supprimer" formnovalidate>Effacer</button>' : ''}<button class="principal" value="enregistrer">Enregistrer</button>`,
    brancher(f) {
      const champ = f.elements.grammes;
      let proposees = [];
      const dire = () => {
        const grammes = lireNombre(champ.value);
        const valable = grammes !== null && grammes >= 0 && grammes <= MAXIMUM;
        champ.setCustomValidity(valable || grammes === null ? '' : `Indique un nombre entre 0 et ${MAXIMUM}.`);
        const heure = valable && parHeure([{ ...DIRECT, quantite: grammes }], seance.duree);
        const phrase = [
          heure && `<b>${heure}\u00a0g</b> par heure`,
          objectif && (valable ? `${PLACES[situer(heure, objectif)]} (${objectif.bas} à ${objectif.haut}\u00a0g par heure)` : `Objectif\u00a0: ${objectif.bas} à ${objectif.haut}\u00a0g par heure`),
        ].filter(Boolean).join(', ');
        const detail = lignes.filter((l) => l.aliment !== DIRECT.aliment).map((l) => `${l.quantite}\u00a0${l.unite === 'unite' ? '×' : l.unite} ${echapper(l.nom)}`).join(', ');
        f.querySelector('.total').innerHTML = [phrase, detail && `<small>${detail}</small>`].filter(Boolean).join('');
      };
      const changer = (grammes) => {
        lignes = grammes > 0 ? [{ ...DIRECT, quantite: grammes }] : [];
        dire();
      };
      const dessinerTouches = () => {
        proposees = touches();
        f.querySelector('.touches').innerHTML = `${proposees.map((l, i) => `<button type="button" data-ajout="${i}"><b>+ ${echapper(l.nom)}</b><small>${Math.round(glucidesDe([l]))}\u00a0g</small></button>`).join('')}
          <button type="button" data-creer><b>+ Nouveau produit</b><small>gel, barre…</small></button>`;
      };
      const ajouter = (l) => {
        const meme = lignes.find((x) => x.aliment === l.aliment && x.unite === l.unite);
        if (meme) meme.quantite += l.quantite;
        else lignes.push({ ...l });
        champ.value = Math.round(glucidesDe(lignes));
        dire();
      };
      champ.addEventListener('input', () => changer(lireNombre(champ.value) || 0));
      f.addEventListener('click', async ({ target }) => {
        const { pas, ajout, creer } = target.closest('button')?.dataset ?? {};
        if (pas) {
          champ.value = Math.min(MAXIMUM, Math.max(0, Math.round((lireNombre(champ.value) || 0) + pas * PAS)));
          changer(Number(champ.value));
        }
        if (ajout) ajouter(proposees[ajout]);
        if (creer !== undefined) {
          const cree = await editerProduit(null);
          dessinerTouches();
          if (cree) ajouter({ ...cree, quantite: PORTION[cree.unite] });
        }
      });
      dessinerTouches();
      dire();
    },
  });
  if (!reponse) return;
  const effacer = () => ravitaillements.supprimer([note]);
  if (reponse.action === 'supprimer') return montrerAvis('Glucides effacés.', effacer());
  const annuler = [];
  if (note && note.activite !== cle) annuler.push(effacer()); // la saisie passe de la séance prévue à l'activité
  annuler.push(ravitaillements.noter([{ ...(note?.activite === cle && note), activite: cle, lignes, ventre: reponse.champs.ventre ?? null }]));
  montrerAvis('Glucides notés.', () => { for (const remettre of annuler) remettre(); });
}
