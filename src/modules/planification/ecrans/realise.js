import { ajouterJours, aujourdhui, jourCourt, jourLong, majuscule } from '../../../socle/dates.js';
import { montrerAvis, ouvrirDialogue } from '../../../socle/dialogue.js';
import { activites, journal, seancesPrevues, suivis } from '../../../socle/donnees.js';
import { ICONES } from '../../../socle/icones.js';
import { echapper } from '../../../socle/texte.js';
import { brancherGlucides, cleSeance, decrireSeance, ligneGlucides } from '../../../socle/ravitaillement.js';
import { ecrireAllure, ecrireDistance, ecrireTemps, ENTRAINEMENT, nomSport, SPORTS } from '../../../socle/sports.js';
import { trier } from '../services/planning.js';
import { rapprocher, resumeActivite } from '../services/rapprochement.js';

const PROCHES = 3; // jours autour d'une activité où l'on cherche une séance à lier
const STATUTS = { faite: ['Faite', 'faite'], partielle: ['Partielle', 'partielle'], manquee: ['Manquée', 'manquee'] };
const TOURS = { echauffement: 'Échauffement', repos: 'Repos', recuperation: 'Récupération', retour: 'Retour au calme' };

/** Rapproche le prévu et le réalisé avec tout ce que l'appareil connaît. */
export function lireRealise() {
  const ce = aujourdhui();
  const seancesMuscu = new Set(journal.lire().map((l) => `${aujourdhui(new Date(l.debut))}/${l.programme}`));
  const joursMuscu = new Set([...seancesMuscu].map((c) => c.slice(0, 10)));
  return rapprocher({
    seances: seancesPrevues.lire(),
    activites: activites.lire(),
    suivis: suivis.lire(),
    muscuFaite: (jour, programme) => (programme ? seancesMuscu.has(`${jour}/${programme}`) : joursMuscu.has(jour)),
    aujourdhui: ce,
  });
}

/** Toutes les séances faites, de la plus récente à la plus ancienne : activités d'entraînement, et séances faites sans montre. */
export function seancesFaites({ seances } = lireRealise()) {
  const sansMontre = seancesPrevues.lire().filter((s) => s.sport !== 'repos' && ['faite', 'partielle'].includes(seances.get(s.id).statut) && !seances.get(s.id).activites.length);
  return [
    ...activites.lire().filter((a) => ENTRAINEMENT.includes(a.sport)).sort((a, b) => b.debut - a.debut).map((a) => a.id),
    ...sansMontre.map((s) => cleSeance(s.id)),
  ].map(decrireSeance).sort((a, b) => b.jour.localeCompare(a.jour));
}

/** « ✓ Faite · 52 min · 10,4 km », pour la carte d'une séance ; vide si elle reste à faire. */
export function ligneStatut(lien, avecNom = true) {
  const statut = STATUTS[lien?.statut];
  if (!statut) return '';
  const [nom, icone] = statut;
  const total = lien.activites.length > 1
    ? { ...lien.activites[0], duree: lien.activites.reduce((t, a) => t + a.duree, 0), distance: lien.activites.reduce((t, a) => t + (a.distance ?? 0), 0) }
    : lien.activites[0];
  if (!avecNom) return `<em class="statut ${icone}" title="${nom}">${ICONES[icone]}<span class="cache">${nom}</span></em>`;
  return `<span class="statut ${icone}">${ICONES[icone]}<strong>${nom}</strong>${total ? ` ${resumeActivite(total)}` : ''}</span>`;
}

/** Carte d'une activité qui n'était pas prévue. */
export const carteActivite = (a) => `
  <button type="button" class="carte hors-plan" data-activite="${echapper(a.id)}" style="--sport: var(--${a.sport})">
    <span class="sport">Non prévue</span><b>${echapper(a.nom ?? nomSport(a.sport))}</b><span>${resumeActivite(a)}</span></button>`;

const mesures = (a) => [
  ['Durée', ecrireTemps(a.duree)],
  ['Distance', a.distance && a.sport !== 'muscu' && ecrireDistance(a.distance, a.sport)],
  [a.sport === 'velo' ? 'Vitesse' : 'Allure', ecrireAllure(a)],
  ['FC moyenne', a.fc_moyenne && `${a.fc_moyenne}\u00a0bpm`],
  ['FC max', a.fc_max && `${a.fc_max}\u00a0bpm`],
  ['Puissance', a.puissance_moyenne && `${a.puissance_moyenne}\u00a0W`],
  ['Normalisée', a.puissance_normalisee && `${a.puissance_normalisee}\u00a0W`],
  ['Dénivelé', a.denivele > 0 && `${a.denivele}\u00a0m`],
  ['Calories', a.calories && `${a.calories}\u00a0kcal`],
].filter(([, valeur]) => valeur);

function tableauTours({ sport, tours }) {
  if (!tours || tours.length < 2) return '';
  const colonnes = [
    ['Temps', (t) => ecrireTemps(t.duree)],
    ['Distance', (t) => (t.distance ? ecrireDistance(t.distance, sport) : '')],
    [sport === 'velo' ? 'Vitesse' : 'Allure', (t) => ecrireAllure({ sport, ...t })],
    ['FC', (t) => t.fc ?? ''],
    ['Watts', (t) => t.puissance ?? ''],
  ].filter(([, lire]) => tours.some((t) => lire(t) !== ''));
  return `<details><summary>${tours.length} tours</summary><div class="defile"><table>
    <thead><tr><th scope="col">Tour</th>${colonnes.map(([nom]) => `<th scope="col">${nom}</th>`).join('')}</tr></thead>
    <tbody>${tours.map((t, i) => `<tr${TOURS[t.type] ? ' class="calme"' : ''}><th scope="row">${i + 1}${TOURS[t.type] ? `<span>${TOURS[t.type]}</span>` : ''}</th>${colonnes.map(([, lire]) => `<td>${lire(t)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}

/** Fenêtre d'une activité : mesures, tours, séance liée, effort et note. `nommer(seance)` donne le nom d'une séance. */
export async function editerActivite(id, nommer) {
  const a = activites.trouver({ id });
  if (!a) return;
  const suivi = suivis.trouver({ activite: id }) ?? { activite: id, seance: null, hors_plan: false, effort: null, note: null };
  const { seances: liens } = lireRealise();
  const toutes = trier(seancesPrevues.lire());
  const liee = toutes.find((s) => liens.get(s.id).activites.some((x) => x.id === id));
  const [debut, fin] = [ajouterJours(a.jour, -PROCHES), ajouterJours(a.jour, PROCHES)];
  const proches = toutes.filter((s) => s === liee || (s.sport !== 'repos' && s.jour >= debut && s.jour <= fin));
  const actuel = suivi.hors_plan ? 'aucune' : suivi.seance && liee ? suivi.seance : '';
  const option = (valeur, nom) => `<option value="${valeur}"${valeur === actuel ? ' selected' : ''}>${echapper(nom)}</option>`;
  const nomComplet = (s) => `${majuscule(jourCourt(s.jour))}, ${SPORTS[s.sport].nom}${nommer(s) === SPORTS[s.sport].nom ? '' : ` : ${nommer(s)}`}`;
  const automatique = !actuel && liee ? `Automatique (${nomComplet(liee)})` : 'Automatique';
  const effort = suivi.effort ?? a.effort;
  const reponse = await ouvrirDialogue({
    titre: echapper(a.nom ?? nomSport(a.sport)),
    corps: `
      <p class="quand">${nomSport(a.sport)}, ${jourLong(a.jour)} à ${new Date(a.debut).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>
      <dl class="mesures">${mesures(a).map(([nom, valeur]) => `<div><dt>${nom}</dt><dd>${valeur}</dd></div>`).join('')}</dl>
      <div class="lies">${ligneGlucides(id)}</div>
      ${tableauTours(a)}
      <label>Séance prévue<select name="seance">${option('', automatique)}${option('aucune', 'Aucune : séance en plus')}${proches.map((s) => option(s.id, nomComplet(s))).join('')}</select></label>
      <label>Effort ressenti<select name="effort"><option value="">Non noté</option>${Array.from({ length: 10 }, (_, i) =>
        `<option value="${i + 1}"${effort === i + 1 ? ' selected' : ''}>${i + 1} sur 10</option>`).join('')}</select></label>
      <label>Note<textarea name="note" rows="2" placeholder="Sensations, météo, douleur…">${echapper(suivi.note ?? '')}</textarea></label>
      <p class="aide">Données ${a.source === 'garmin' ? 'Garmin' : 'saisies à la main'}</p>`,
    pied: '<button class="principal" value="enregistrer">Enregistrer</button>',
    brancher: brancherGlucides,
  });
  if (!reponse) return;
  const { seance, note } = reponse.champs;
  const suivant = {
    seance: seance && seance !== 'aucune' ? seance : null,
    hors_plan: seance === 'aucune',
    effort: Number(reponse.champs.effort) || null,
    note: note.trim() || null,
  };
  if (suivant.effort === a.effort) suivant.effort = null; // l'effort de la montre n'est pas recopié
  if (Object.entries(suivant).every(([cle, valeur]) => (suivi[cle] ?? null) === valeur)) return;
  montrerAvis('Activité mise à jour.', suivis.noter([{ ...suivi, ...suivant }]));
}
