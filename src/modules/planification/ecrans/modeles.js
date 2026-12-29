import { ajouterJours, periode } from '../../../socle/dates.js';
import { montrerAvis, ouvrirDialogue } from '../../../socle/dialogue.js';
import { jours, modeles, seancesPrevues } from '../../../socle/donnees.js';
import { echapper } from '../../../socle/texte.js';
import { ecrireDuree } from '../../../socle/sports.js';
import { depuisModele, versModele, volume } from '../services/planning.js';

export const lireModeles = () => modeles.lire().sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));

/** Semaine d'avant, sous la forme d'un modèle ; null si elle est vide. */
export function semainePrecedente(debut) {
  const contenu = versModele(ajouterJours(debut, -7), seancesPrevues.lire(), jours.lire());
  return contenu.seances.length ? { nom: 'Semaine précédente', ...contenu } : null;
}

export function resumeModele({ seances }) {
  const { total } = volume(seances);
  return `${seances.length}\u00a0séance${seances.length > 1 ? 's' : ''}${total ? `, ${ecrireDuree(total)}` : ''}`;
}

/** Pose un modèle sur une semaine. S'il y a déjà des séances, demande quoi en faire. Renvoie vrai si c'est fait. */
export async function appliquer(modele, debut) {
  const presentes = seancesPrevues.lire().filter((s) => s.jour >= debut && s.jour < ajouterJours(debut, 7));
  let remplacer = false;
  if (presentes.length) {
    const reponse = await ouvrirDialogue({
      titre: 'La semaine a déjà des séances',
      corps: `<p>Elle contient ${resumeModele({ seances: presentes })}. Veux-tu garder ces séances et ajouter celles de «\u00a0${echapper(modele.nom)}\u00a0», ou les remplacer\u00a0?</p>`,
      pied: '<button class="lien" value="ajouter">Ajouter</button><button class="principal" value="remplacer">Remplacer</button>',
    });
    if (!reponse) return false;
    remplacer = reponse.action === 'remplacer';
  }
  const lignes = depuisModele(modele, debut, remplacer ? [] : presentes, () => crypto.randomUUID());
  const annulations = [
    remplacer && seancesPrevues.supprimer(presentes),
    seancesPrevues.noter(lignes.seances),
    lignes.jours.length && jours.noter(lignes.jours),
  ].filter(Boolean);
  const n = lignes.seances.length;
  montrerAvis(`${n}\u00a0séance${n > 1 ? 's ajoutées' : ' ajoutée'}.`, () => { for (const a of annulations.reverse()) a(); });
  return true;
}

/** Fenêtre des modèles : en poser un, en supprimer, enregistrer la semaine affichée. */
export async function ouvrirModeles(debut) {
  const semaine = versModele(debut, seancesPrevues.lire(), jours.lire());
  const precedente = semainePrecedente(debut);
  const liste = lireModeles();
  const ligne = (m, valeur) => `
    <li class="rangee"><span class="dit"><b>${echapper(m.nom)}</b><span>${resumeModele(m)}</span></span>
      ${m.id ? `<button class="lien danger" value="supprimer:${m.id}" formnovalidate aria-label="Supprimer ${echapper(m.nom)}">Supprimer</button>` : ''}
      <button class="lien" value="${valeur}" formnovalidate aria-label="Poser ${echapper(m.nom)}">Poser</button></li>`;
  const reponse = await ouvrirDialogue({
    titre: 'Modèles de semaine',
    corps: `
      <p class="aide">Semaine du ${periode(debut, ajouterJours(debut, 6))}</p>
      ${precedente || liste.length ? `<ul class="modeles rangees">${precedente ? ligne(precedente, 'precedente') : ''}${liste.map((m) => ligne(m, m.id)).join('')}</ul>` : ''}
      ${semaine.seances.length ? `
      <label>Enregistrer cette semaine comme modèle
        <input name="nom" list="noms-modeles" autocomplete="off" required maxlength="60" placeholder="Semaine de charge, semaine allégée…"></label>
      <datalist id="noms-modeles">${liste.map((m) => `<option value="${echapper(m.nom)}">`).join('')}</datalist>
      <p class="aide">Un nom déjà pris met le modèle à jour.</p>` : '<p>Remplis cette semaine une première fois, puis enregistre-la ici comme modèle.</p>'}`,
    pied: semaine.seances.length ? '<button class="principal" value="enregistrer">Enregistrer le modèle</button>' : '',
    brancher: (f) => f.addEventListener('keydown', (e) => { // Entrée enregistre, sans prendre le premier bouton de la liste
      if (e.key !== 'Enter' || e.target.name !== 'nom') return;
      e.preventDefault();
      f.requestSubmit(f.querySelector('[value=enregistrer]'));
    }),
  });
  if (!reponse) return false;
  const { action, champs } = reponse;
  if (action === 'enregistrer') {
    const nom = champs.nom.trim();
    if (!nom) return false;
    const ancien = liste.find((m) => m.nom.localeCompare(nom, 'fr', { sensitivity: 'base' }) === 0);
    const annuler = modeles.noter([{ ...ancien, id: ancien?.id ?? crypto.randomUUID(), nom, ...semaine }]);
    montrerAvis(`Modèle «\u00a0${nom}\u00a0» ${ancien ? 'mis à jour' : 'enregistré'}.`, annuler);
    return true;
  }
  if (action.startsWith('supprimer:')) {
    const modele = liste.find((m) => m.id === action.slice(10));
    montrerAvis(`Modèle «\u00a0${modele.nom}\u00a0» supprimé.`, modeles.supprimer([modele]));
    return true;
  }
  return appliquer(action === 'precedente' ? precedente : liste.find((m) => m.id === action), debut);
}
