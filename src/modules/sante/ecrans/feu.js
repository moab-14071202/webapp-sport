import { chargesParJour, enReprise, lireEfforts, suivreCharge } from '../../../socle/charge.js';
import { ajouterJours, aujourdhui, ecart } from '../../../socle/dates.js';
import { activites, mesures, ressentis, suivis } from '../../../socle/donnees.js';
import { ICONES } from '../../../socle/icones.js';
import { ecrireDuree } from '../../../socle/sports.js';
import { nombre } from '../../../socle/texte.js';
import { decider, lireDouleur, lireSignaux } from '../services/recuperation.js';
import { ecrireZone, editerRessenti, noterRien } from './ressenti.js';

const FEUX = {
  vert: ['Feu vert', 'faite', 'Rien ne s’oppose à un entraînement normal.'],
  orange: ['Feu orange', 'prudence', 'Mieux vaut une séance plus courte ou plus facile.'],
  rouge: ['Feu rouge', 'arret', 'Mieux vaut du repos, ou une séance très douce.'],
  gris: ['Pas encore de feu', 'inconnu', ''],
};
const VERT_PRUDENT = 'Tu peux t’entraîner, en gardant un œil sur ce point\u00a0:'; // un seul signal allumé
const RAISONS = {
  douleur: 'Dis d’abord où en est ta douleur.',
  nuit: 'Garmin n’a pas encore donné les mesures de ta nuit.',
  mesures: 'Il manque trop de mesures aujourd’hui pour conclure.',
};

/** Nom et texte de chaque signal. `alerte` complète la phrase du feu ; `etat` décrit la mesure, quelle qu'elle soit. */
export const SIGNAUX = {
  vfc: {
    nom: 'VFC, moyenne de 7 nuits',
    alerte: (s) => `VFC sous ta zone habituelle : ${s.valeur}\u00a0ms sur 7 nuits, pour ${s.bas} à ${s.haut}`,
    etat: (s) => `${s.valeur}\u00a0ms, zone habituelle ${s.bas} à ${s.haut}`,
  },
  fc_repos: {
    nom: 'FC au repos',
    alerte: (s) => `FC au repos élevée : ${s.valeur}\u00a0bpm, pour ${s.habitude} d’habitude`,
    etat: (s) => `${s.valeur}\u00a0bpm, ${s.habitude} d’habitude`,
  },
  sommeil: {
    nom: 'Sommeil',
    alerte: (s) => `Nuit courte : ${ecrireDuree(s.valeur)}`,
    etat: (s) => `${ecrireDuree(s.valeur)}${s.score ? `, score ${s.score} sur 100` : ''}`,
  },
  charge: {
    nom: 'Charge d’entraînement',
    alerte: (s) => (s.reprise ? 'Reprise rapide après une pause' : `Charge en hausse : ${nombre(s.valeur.toFixed(2))} fois ton habitude`),
    etat: (s) => `${nombre(s.valeur.toFixed(2))} fois ton habitude${s.reprise ? ', après une pause' : ''}`,
  },
};

/** Situation du jour, avec tout ce que l'appareil connaît : { jour, couleur, raison, signaux, douleur }. */
export function lireFeu() {
  const jour = aujourdhui();
  const suivi = suivreCharge(chargesParJour(activites.lire(), lireEfforts(suivis.lire())).jours, ajouterJours(jour, -27), jour);
  const signaux = lireSignaux(mesures.lire(), jour, { ratio: suivi.at(-1).ratio, reprise: enReprise(suivi) });
  const douleur = lireDouleur(ressentis.lire(), jour);
  return { jour, signaux, douleur, ...decider(signaux, douleur) };
}

const ilYA = (jour, ce) => (ecart(jour, ce) === 1 ? 'hier' : `il y a ${ecart(jour, ce)}\u00a0jours`);

/** Carte du feu, avec ses raisons et de quoi noter une douleur. `lien` : ajoute l'accès à la page Santé. */
export function carteFeu({ jour, couleur, raison, signaux, douleur }, { lien = false } = {}) {
  const [titre, icone, conseil] = FEUX[couleur];
  const note = ressentis.trouver({ jour });
  const repondu = note && note.douleur !== null;
  const genante = repondu && note.douleur > 0;
  const alertes = signaux.filter((s) => s.etat === 'alerte').map((s) => SIGNAUX[s.id].alerte(s));
  const question = douleur?.aConfirmer
    ? `${ecrireZone(douleur)} : ${douleur.douleur} sur 10 ${ilYA(douleur.jour, jour)}. Et aujourd’hui\u00a0?`
    : 'As-tu une douleur aujourd’hui\u00a0?';
  return `
    <section class="feu ${couleur}" aria-label="Récupération">
      <span class="voyant">${ICONES[icone]}</span>
      <div class="dire">
        <h2>${titre}</h2>
        <p>${couleur === 'vert' && alertes.length ? VERT_PRUDENT : conseil || RAISONS[raison]}</p>
        ${alertes.length || genante ? `<ul>${genante ? `<li>${ecrireZone(note)} : douleur ${note.douleur} sur 10</li>` : ''}${alertes.map((a) => `<li>${a}</li>`).join('')}</ul>` : ''}
        ${couleur === 'rouge' && genante ? '<p class="conseil">Évite ce qui réveille cette douleur. Si elle est vive, si elle t’empêche de marcher ou ne passe pas, consulte un médecin.</p>'
      : douleur?.durable ? '<p class="conseil">Cette douleur dure depuis au moins une semaine : fais-la voir à un médecin ou à un kiné.</p>' : ''}
        ${repondu ? (genante ? '' : '<p>Aucune douleur aujourd’hui.</p>') : `<p class="question">${question}</p>`}
        <div class="gestes">${repondu ? '' : '<button type="button" class="principal" data-ressenti="rien">Rien à signaler</button>'}
          <button type="button" class="secondaire" data-ressenti="noter">${repondu ? 'Modifier' : 'Noter une douleur'}</button>
          ${lien ? `<a class="secondaire" href="#sante">Ma santé${ICONES.suivant}</a>` : ''}</div>
      </div>
    </section>`;
}

/** Réagit aux boutons de la carte. Renvoie vrai si le bouton en venait. */
export function clicFeu(bouton) {
  const { ressenti } = bouton?.dataset ?? {};
  if (ressenti === 'rien') noterRien();
  if (ressenti === 'noter') editerRessenti(aujourdhui(), lireDouleur(ressentis.lire(), aujourdhui()));
  return Boolean(ressenti);
}
