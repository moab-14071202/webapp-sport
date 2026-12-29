import { chargesParJour, enReprise, lireEfforts, suivreCharge } from '../../../socle/charge.js';
import { ajouterJours, aujourdhui, ecart } from '../../../socle/dates.js';
import { activites, mesures, ressentis, suivis } from '../../../socle/donnees.js';
import { reperes } from '../../../socle/dessin.js';
import { ICONES } from '../../../socle/icones.js';
import { ecrireDuree } from '../../../socle/sports.js';
import { nombre } from '../../../socle/texte.js';
import { decider, HAUSSE_FC, lireDouleur, lireSignaux, NUIT_COURTE, RATIO_HAUT } from '../services/recuperation.js';
import { ecrireZone, editerRessenti, noterRien } from './ressenti.js';

const FEUX = {
  vert: ['Tu es en forme', 'Rien ne s’oppose à un entraînement normal.'],
  orange: ['Vas-y doucement', 'Mieux vaut une séance plus courte ou plus facile.'],
  rouge: ['Repose-toi', 'Mieux vaut du repos, ou une séance très douce.'],
};
const VERT_PRUDENT = ['Plutôt en forme', 'Tu peux t’entraîner, en gardant un œil sur ce point\u00a0:']; // un seul signal allumé
const RAISONS = {
  douleur: ['Et ta douleur\u00a0?', 'Dis d’abord où elle en est.'],
  nuit: ['Pas encore de mesures', 'Garmin n’a pas encore donné celles de ta nuit.'],
  mesures: ['Difficile à dire', 'Il manque trop de mesures aujourd’hui pour conclure.'],
};

const NUIT_LONGUE = 570; // min, haut de la zone dessinée
const CHARGE_BASSE = 0.8; // bas de la zone dessinée

/**
 * Nom et texte de chaque signal. `alerte` complète la phrase du feu ; `detail` situe la mesure, quelle qu'elle soit.
 * `regle` donne sa petite règle : [valeur, bas et haut de la zone sans alerte, bornes du dessin].
 */
export const SIGNAUX = {
  vfc: {
    nom: 'VFC, moyenne de 7 nuits',
    court: 'VFC',
    valeur: (s) => `${s.valeur}\u00a0ms`,
    regle: (s) => [s.valeur, s.bas, s.haut, s.bas - (s.haut - s.bas) * 0.7, s.haut + (s.haut - s.bas) * 0.7],
    alerte: (s) => `VFC sous ta zone habituelle : ${s.valeur}\u00a0ms sur 7 nuits, pour ${s.bas} à ${s.haut}`,
    detail: (s) => `Zone habituelle\u00a0: ${s.bas} à ${s.haut}`,
  },
  fc_repos: {
    nom: 'FC au repos',
    court: 'Cœur au repos',
    valeur: (s) => `${s.valeur}\u00a0bpm`,
    regle: (s) => [s.valeur, s.habitude - HAUSSE_FC, s.habitude + HAUSSE_FC, s.habitude - 3 * HAUSSE_FC, s.habitude + 3 * HAUSSE_FC],
    alerte: (s) => `FC au repos élevée : ${s.valeur}\u00a0bpm, pour ${s.habitude} d’habitude`,
    detail: (s) => `D’habitude\u00a0: ${s.habitude}\u00a0bpm`,
  },
  sommeil: {
    nom: 'Sommeil',
    court: 'Sommeil',
    valeur: (s) => ecrireDuree(s.valeur),
    regle: (s) => [s.valeur, NUIT_COURTE, NUIT_LONGUE, 240, 660],
    alerte: (s) => `Nuit courte : ${ecrireDuree(s.valeur)}`,
    detail: (s) => (s.score ? `Score ${s.score} sur 100` : ''),
  },
  charge: {
    nom: 'Charge d’entraînement',
    court: 'Charge',
    valeur: (s) => nombre(s.valeur.toFixed(2)),
    regle: (s) => [s.valeur, CHARGE_BASSE, RATIO_HAUT, 0.3, 1.8],
    alerte: (s) => (s.reprise ? 'Reprise rapide après une pause' : `Charge en hausse : ${nombre(s.valeur.toFixed(2))} fois ton habitude`),
    detail: (s) => `Tes 7 derniers jours par rapport à ton habitude, qui vaut 1${s.reprise ? '. Tu reprends après une pause' : ''}`,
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

/** Petite règle d'un signal mesuré : sa place par rapport à la zone sans alerte. */
export function regleSignal(signal) {
  const [valeur, bas, haut, mini, maxi] = SIGNAUX[signal.id].regle(signal);
  const place = (v) => Math.min(0.96, Math.max(0.04, (v - mini) / (maxi - mini)));
  return reperes({ place: place(valeur), zone: [place(bas), place(haut)] });
}

/**
 * Bandeau du feu : comment on va, pourquoi, et de quoi noter une douleur.
 * `haut` : ligne au-dessus du titre ; `resume` : trois signaux, avec l'accès à la page Santé.
 */
export function bandeauFeu({ jour, couleur, raison, signaux, douleur }, { haut = '', resume = false } = {}) {
  const note = ressentis.trouver({ jour });
  const repondu = note && note.douleur !== null;
  const genante = repondu && note.douleur > 0;
  const alertes = signaux.filter((s) => s.etat === 'alerte').map((s) => SIGNAUX[s.id].alerte(s));
  const [titre, conseil] = couleur === 'gris' ? RAISONS[raison] : couleur === 'vert' && alertes.length ? VERT_PRUDENT : FEUX[couleur];
  const question = douleur?.aConfirmer ? `${ecrireZone(douleur)}\u00a0: ${douleur.douleur} sur 10 ${ilYA(douleur.jour, jour)}. Et aujourd’hui\u00a0?` : 'Une douleur\u00a0?';
  return `
    <section class="forme" data-feu="${couleur}" aria-label="Récupération"><div class="cadre">
      ${haut}
      <div><h1 tabindex="-1">${titre}</h1>
        <p class="dire">${conseil}</p>
        ${alertes.length ? `<ul class="alertes">${alertes.map((a) => `<li>${ICONES.prudence}<span>${a}</span></li>`).join('')}</ul>` : ''}
        ${couleur === 'rouge' && genante ? '<p class="soin">Évite ce qui réveille cette douleur. Si elle est vive, si elle t’empêche de marcher ou ne passe pas, consulte un médecin.</p>'
    : douleur?.durable ? '<p class="soin">Cette douleur dure depuis au moins une semaine\u00a0: fais-la voir à un médecin ou à un kiné.</p>' : ''}</div>
      <div>${resume ? `<a class="resume" href="#sante" aria-label="Ma santé en détail">${['sommeil', 'vfc', 'fc_repos'].map((id) => signaux.find((s) => s.id === id)).map((s) => `
        <span><span class="nom">${SIGNAUX[s.id].court}</span><span class="chiffre">${s.valeur === undefined ? '<small>pas encore</small>' : SIGNAUX[s.id].valeur(s)}</span>${s.valeur === undefined ? '<span class="reperes"></span>' : regleSignal(s)}</span>`).join('')}</a>` : ''}
        <div class="douleur"><span>${repondu ? (genante ? `${ecrireZone(note)}\u00a0: douleur ${note.douleur} sur 10` : 'Aucune douleur aujourd’hui') : question}</span><div>${repondu
    ? '<button type="button" class="nu" data-ressenti="noter">Modifier</button>'
    : '<button type="button" class="nu" data-ressenti="noter">Oui, noter</button><button type="button" data-ressenti="rien">Non, rien</button>'}</div></div></div>
    </div></section>`;
}

/** Réagit aux boutons du bandeau. Renvoie vrai si le bouton en venait. */
export function clicFeu(bouton) {
  const { ressenti } = bouton?.dataset ?? {};
  if (ressenti === 'rien') noterRien();
  if (ressenti === 'noter') editerRessenti(aujourdhui(), lireDouleur(ressentis.lire(), aujourdhui()));
  return Boolean(ressenti);
}
