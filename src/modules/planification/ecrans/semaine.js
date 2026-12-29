// Le prévu et le réalisé d'une période, écrits de la même façon à l'accueil et dans le calendrier.
import { icone } from '../../../socle/icones.js';
import { ecrireDuree, SPORTS } from '../../../socle/sports.js';
import { volume } from '../services/planning.js';
import { realise } from '../services/rapprochement.js';

/** { prevu, fait, sports: [{ sport, prevu, fait }] }, en minutes. `liens` : statut des séances. */
export function faireBilan(seances, activites, liens) {
  const [prevu, fait] = [volume(seances), volume(realise(seances, activites, liens))];
  const minutes = ({ sports }, sport) => sports.find((s) => s.sport === sport)?.minutes ?? 0;
  return {
    prevu: prevu.total,
    fait: fait.total,
    sports: Object.keys(SPORTS).map((sport) => ({ sport, prevu: minutes(prevu, sport), fait: minutes(fait, sport) })).filter((s) => s.prevu || s.fait),
  };
}

/** « 1 h 53 sur 7 h 55 » ; « 7 h 55 prévues » si rien n'est encore fait. */
export function ecrireBilan({ prevu, fait }) {
  if (!fait) return `${ecrireDuree(prevu)} prévu${prevu >= 120 ? 'es' : ''}`;
  return prevu ? `${ecrireDuree(fait)} sur ${ecrireDuree(prevu)}` : ecrireDuree(fait);
}

/** Une ligne partagée entre les sports : pleine pour le fait, claire pour le reste. */
export const barreSports = ({ sports }) => `<div class="barre-sports" aria-hidden="true">${sports.map((s) => {
  const total = Math.max(s.prevu, s.fait);
  return `<i data-sport="${s.sport}" style="--m:${total};--f:${Math.round(s.fait / total * 100)}%"></i>`;
}).join('')}</div>`;

export const legendeSports = ({ sports, fait }) => `<ul class="legende">${sports.map((s) => `<li data-sport="${s.sport}">${icone(s.sport, 18)}<span>${SPORTS[s.sport].nom} <b>${
  fait && s.prevu ? `${s.fait ? ecrireDuree(s.fait) : '0'}</b> sur ${ecrireDuree(s.prevu)}` : `${ecrireDuree(s.fait || s.prevu)}</b>`}</span></li>`).join('')}</ul>`;
