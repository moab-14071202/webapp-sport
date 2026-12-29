import { echapper, nombre } from '../../../socle/texte.js';
import { aujourdhui } from '../../../socle/dates.js';
import { jours, seancesPrevues } from '../../../socle/donnees.js';
import { ecrireObjectif, objectifGlucides } from '../../../socle/glucides.js';
import { ICONES } from '../../../socle/icones.js';
import { montrerAvis, ouvrirDialogue } from '../../../socle/dialogue.js';
import { resumeActivite } from '../services/rapprochement.js';
import { brancherGlucides, cleSeance, ligneGlucides } from '../../../socle/ravitaillement.js';
import { ecrireDuree, SPORTS } from '../../../socle/sports.js';
import { dureeContenu, ecrireEtape, lieuImpossible, rangSuivant } from '../services/planning.js';
import { ligneStatut } from './realise.js';

const SUIVI = { prevue: 'Automatique, d’après Garmin et le journal', faite: 'Faite', partielle: 'Partielle', manquee: 'Manquée' };
const PAS = 15; // min
const DUREE_MAX = 1440; // min
const attribut = (valeur) => echapper(valeur ?? '');
const option = (valeur, nom, choisie) => `<option value="${attribut(valeur)}"${valeur === choisie ? ' selected' : ''}>${echapper(nom)}</option>`;

export const nomSeance = (seance, programmes) => (seance.sport === 'muscu'
  ? programmes.find((p) => p.id === seance.programme)?.nom ?? 'Musculation'
  : seance.type ?? SPORTS[seance.sport].nom);

export const avertirLieu = (seance) => {
  const jour = jours.trouver({ jour: seance.jour });
  return lieuImpossible(seance, jour) ? `Prévue à ${seance.lieu}, mais tu es à ${jour.lieu}` : '';
};

/** Lieux déjà utilisés, proposés à la saisie. */
export const listeLieux = () => `<datalist id="lieux">${[...new Set([...jours.lire(), ...seancesPrevues.lire()].map((l) => l.lieu).filter(Boolean))]
  .sort((a, b) => a.localeCompare(b, 'fr')).map((l) => `<option value="${attribut(l)}">`).join('')}</datalist>`;

/** Carte d'une séance. `complete` : avec son contenu, pour l'accueil ; `lien` : son statut et ses activités. */
export function carteSeance(seance, programmes, { complete = false, lien } = {}) {
  const nom = nomSeance(seance, programmes);
  const sport = SPORTS[seance.sport].nom;
  const alerte = !lien?.activites.length && avertirLieu(seance);
  const glucides = complete && !lien?.activites.length && objectifGlucides(seance);
  const lignes = [
    nom !== sport && seance.sport !== 'repos' && `<span class="sport">${sport}</span>`,
    `<b>${echapper(nom)}</b>`,
    ligneStatut(lien),
    (seance.duree || seance.cible) && `<span>${[seance.duree && `${lien?.statut && lien.statut !== 'prevue' ? 'Prévu ' : ''}${ecrireDuree(seance.duree)}`, seance.cible && echapper(seance.cible)].filter(Boolean).join(' · ')}</span>`,
    alerte ? `<span class="alerte">${echapper(alerte)}</span>` : seance.lieu && `<span>${echapper(seance.lieu)}</span>`,
    complete && seance.contenu.length && `<ol>${seance.contenu.map((e) => `<li>${echapper(ecrireEtape(e))}</li>`).join('')}</ol>`,
    glucides && `<span>Glucides\u00a0: ${ecrireObjectif(glucides)}</span>`,
    complete && seance.note && `<span>${echapper(seance.note)}</span>`,
  ];
  return lignes.filter(Boolean).join('');
}

const champEtape = (nom, etiquette, valeur, options = '') => `<input name="${nom}" aria-label="${etiquette}" value="${attribut(valeur)}" autocomplete="off" ${options}>`;
const unites = (nom, etiquette, liste, choisie) => `<select name="${nom}" aria-label="${etiquette}">${liste.map((u) => option(u, u, choisie)).join('')}</select>`;

const ligneEtape = (e = {}) => `
  <li class="etape">
    ${champEtape('repetitions', 'Répétitions', e.repetitions ?? 1, 'inputmode="numeric" class="court"')}<span>×</span>
    ${champEtape('valeur', 'Durée ou distance', e.valeur === undefined ? '' : nombre(e.valeur), 'inputmode="decimal" class="court"')}
    ${unites('unite', 'Unité', ['min', 's', 'm', 'km'], e.unite ?? 'min')}
    ${champEtape('consigne', 'Consigne', e.consigne, 'placeholder="Consigne, allure…" class="consigne"')}
    <span class="recup">Récup
      ${champEtape('recup', 'Récupération', e.recup ? nombre(e.recup) : '', 'inputmode="decimal" class="court"')}
      ${unites('uniteRecup', 'Unité de la récupération', ['s', 'min', 'm'], e.uniteRecup ?? 's')}</span>
    <button type="button" class="retirer" aria-label="Retirer cette étape">${ICONES.fermer}</button>
  </li>`;

const positif = (texte) => {
  const n = Number(String(texte).trim().replace(',', '.'));
  return n > 0 && Number.isFinite(n) ? n : null;
};

/** Étapes saisies ; une ligne sans durée ni distance est ignorée. */
const lireContenu = (formulaire) => [...formulaire.querySelectorAll('.etape')].map((ligne) => {
  const v = (nom) => ligne.querySelector(`[name=${nom}]`).value;
  const recup = positif(v('recup'));
  return {
    repetitions: Math.max(1, Math.round(positif(v('repetitions')) ?? 1)),
    valeur: positif(v('valeur')),
    unite: v('unite'),
    consigne: v('consigne').trim() || null,
    recup,
    uniteRecup: recup && v('uniteRecup'),
  };
}).filter((e) => e.valeur);

/**
 * Fenêtre d'une séance prévue : nouvelle (`{ jour }`) ou existante. Renvoie l'identifiant si quelque chose a changé.
 * `programmes` : [{ id, nom, duree }] ; `lien` : statut et activités ; `voir(id)` ouvre une activité.
 */
export async function editerSeance(seance, programmes, { lien, voir } = {}) {
  const nouvelle = !seance.id;
  const s = nouvelle ? { sport: 'course', contenu: [], ...seance } : seance;
  const faite = lien && s.sport !== 'repos' && (lien.activites.length || ['faite', 'partielle'].includes(lien.statut));
  const lieuDuJour = jours.trouver({ jour: s.jour })?.lieu;
  const reponse = await ouvrirDialogue({
    titre: nouvelle ? 'Nouvelle séance' : 'Séance prévue',
    corps: `
      ${faite ? `<div class="lies">${lien.activites.map((a) => `<button class="vers-activite" value="activite:${attribut(a.id)}" formnovalidate><span class="texte"><b>Réalisé</b><span>${resumeActivite(a)}</span></span>${ICONES.suivant}</button>${ligneGlucides(a.id)}`).join('') || ligneGlucides(cleSeance(s.id))}</div>` : ''}
      <fieldset class="sports"><legend>Sport</legend>${Object.entries(SPORTS).map(([id, { nom }]) => `
        <label style="--sport: var(--${id})"><input type="radio" name="sport" value="${id}"${id === s.sport ? ' checked' : ''}><span>${nom}</span></label>`).join('')}
      </fieldset>
      <div class="duo">
        <label class="pour-type">Type<select name="type"></select></label>
        <label class="pour-muscu">Programme<select name="programme">${option('', 'Autre séance', s.programme ?? '')}${programmes.map((p) => option(p.id, p.nom, s.programme)).join('')}</select></label>
        <label>Jour<input type="date" name="jour" value="${s.jour}" required></label>
      </div>
      <div class="hors-repos">
        <div class="duo">
          <div class="champ"><label for="duree">Durée (min)</label><span class="pas">
            <button type="button" data-pas="-1" aria-label="Moins ${PAS} minutes">−</button>
            <input id="duree" name="duree" inputmode="numeric" autocomplete="off" value="${s.duree ?? ''}">
            <button type="button" data-pas="1" aria-label="Plus ${PAS} minutes">+</button></span></div>
          <label>Cible<input name="cible" autocomplete="off" value="${attribut(s.cible)}" placeholder="Allure, watts, FC…"></label>
        </div>
        <p class="aide" role="status"></p>
        <p class="aide pour-glucides" role="status"></p>
        <details${s.contenu.length ? ' open' : ''}><summary>Contenu détaillé</summary>
          <ol class="etapes">${s.contenu.map(ligneEtape).join('')}</ol>
          <button type="button" class="secondaire" data-etape>Ajouter une étape</button>
        </details>
      </div>
      <label>Lieu<input name="lieu" list="lieux" autocomplete="off" value="${attribut(s.lieu)}" placeholder="${attribut(lieuDuJour ? `N’importe où (tu es à ${lieuDuJour})` : 'N’importe où')}"></label>${listeLieux()}
      <label>Note<textarea name="note" rows="2">${attribut(s.note)}</textarea></label>
      ${!nouvelle && s.sport !== 'repos' && s.jour <= aujourdhui() ? `<label>Suivi<select name="statut">${Object.entries(SUIVI).map(([id, nom]) => option(id, nom, s.statut)).join('')}</select></label>` : ''}`,
    pied: `${nouvelle ? '' : '<button class="secondaire danger" value="supprimer" formnovalidate>Supprimer</button>'}
      ${!nouvelle && s.sport === 'muscu' && programmes.some((p) => p.id === s.programme) ? '<button class="secondaire" value="ouvrir" formnovalidate>Ouvrir le programme</button>' : ''}
      <button class="principal" value="enregistrer">${nouvelle ? 'Ajouter' : 'Enregistrer'}</button>`,
    brancher(formulaire) {
      const { sport, type, programme, duree } = formulaire.elements;
      const types = {}; // type choisi pour chaque sport, si l'on hésite entre deux
      let precedent = s.sport;
      types[s.sport] = s.type;
      const aide = formulaire.querySelector('.aide');
      const majAide = () => {
        for (const ligne of formulaire.querySelectorAll('.etape')) { // une étape faite une seule fois n'a pas de récupération
          ligne.querySelector('.recup').hidden = !(positif(ligne.querySelector('[name=repetitions]').value) > 1) && !ligne.querySelector('[name=recup]').value;
        }
        const estimee = dureeContenu(lireContenu(formulaire));
        const saisie = positif(duree.value);
        aide.textContent = saisie >= 60 ? ecrireDuree(Math.round(saisie)) : !saisie && estimee ? `Durée d’après le contenu : ${ecrireDuree(estimee)}` : '';
        const objectif = objectifGlucides({ sport: sport.value, duree: Math.round(saisie ?? estimee ?? 0) });
        formulaire.querySelector('.pour-glucides').textContent = objectif ? `Glucides à prendre pendant la séance\u00a0: ${ecrireObjectif(objectif)}.` : '';
      };
      const majSport = () => {
        const connus = SPORTS[sport.value].types;
        const actuel = types[sport.value] ?? '';
        const tous = actuel && !connus.includes(actuel) ? [actuel, ...connus] : connus;
        type.innerHTML = option('', 'Non précisé', actuel) + tous.map((t) => option(t, t, actuel)).join('');
        formulaire.querySelector('.pour-type').hidden = !connus.length;
        formulaire.querySelector('.pour-muscu').hidden = sport.value !== 'muscu';
        formulaire.querySelector('.hors-repos').hidden = sport.value === 'repos';
      };
      brancherGlucides(formulaire);
      majSport();
      majAide();
      formulaire.addEventListener('change', ({ target }) => {
        if (target.name === 'sport') {
          types[precedent] = type.value;
          precedent = sport.value;
          majSport();
          majAide();
        }
        if (target.name === 'programme') duree.value = programmes.find((p) => p.id === programme.value)?.duree ?? duree.value;
      });
      formulaire.addEventListener('input', majAide);
      formulaire.addEventListener('click', ({ target }) => {
        const bouton = target.closest('button');
        if (bouton?.dataset.pas) duree.value = Math.min(DUREE_MAX, Math.max(0, Math.round(positif(duree.value) ?? 0) + bouton.dataset.pas * PAS)) || '';
        if (bouton?.dataset.etape !== undefined) {
          formulaire.querySelector('.etapes').insertAdjacentHTML('beforeend', ligneEtape());
          formulaire.querySelector('.etape:last-child [name=valeur]').focus();
        }
        if (bouton?.classList.contains('retirer')) bouton.closest('.etape').remove();
        if (bouton) majAide();
      });
      formulaire.addEventListener('keydown', (evenement) => { // Entrée dans une étape : ligne suivante, pas l'envoi
        if (evenement.key !== 'Enter' || !evenement.target.closest('.etape')) return;
        evenement.preventDefault();
        formulaire.querySelector('[data-etape]').click();
      });
    },
    lire: (formulaire) => ({ ...Object.fromEntries(new FormData(formulaire)), contenu: lireContenu(formulaire) }),
  });
  if (!reponse) return null;
  const { action, champs } = reponse;
  if (action === 'ouvrir') {
    location.hash = s.programme;
    return null;
  }
  if (action.startsWith('activite:')) {
    await voir(action.slice(9));
    return null;
  }
  if (action === 'supprimer') {
    montrerAvis('Séance supprimée.', seancesPrevues.supprimer([seance]));
    return seance.id;
  }
  const { sport, jour, contenu } = champs;
  const repos = sport === 'repos';
  const duree = Math.min(DUREE_MAX, Math.round(positif(champs.duree) ?? 0)) || dureeContenu(contenu);
  const id = seance.id ?? crypto.randomUUID();
  seancesPrevues.noter([{
    ...seance,
    id,
    jour,
    ordre: jour === seance.jour && !nouvelle ? seance.ordre : rangSuivant(seancesPrevues.lire(), jour),
    sport,
    type: (SPORTS[sport].types.length && champs.type) || null,
    programme: (sport === 'muscu' && champs.programme) || null,
    duree: repos ? null : duree,
    cible: repos ? null : champs.cible.trim() || null,
    contenu: repos ? [] : contenu,
    lieu: champs.lieu.trim() || null,
    note: champs.note.trim() || null,
    ...(champs.statut && { statut: champs.statut }),
  }]);
  return id;
}
