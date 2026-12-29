import { planifier } from './maintiens.js';
import { enregistrerReglage, lireReglages } from '../../../socle/reglages.js';

const PERIMEE = 24 * 3600 * 1000; // ms : au-delà, une séance interrompue repart du début
const cle = (programme) => `seance-${programme.id}`;

/** Nombre d'étapes à valider : les séries, ou chaque maintien de chaque côté. */
export const aFaire = (prescription) => (prescription.duree ? planifier(prescription).length : prescription.series);

export const estFini = (etat, programme, i) => etat.faites[i] >= aFaire(programme.exercices[i]);

/** Séance en cours d'un programme, ou null : { index, faites: [par exercice], cotes: {}, debut, vue }. */
export function lireSeance(programme) {
  const etat = lireReglages()[cle(programme)];
  if (!etat || etat.faites?.length !== programme.exercices.length || Date.now() - etat.vue > PERIMEE) return null;
  return etat;
}

export function enregistrerSeance(programme, etat) {
  enregistrerReglage(cle(programme), { ...etat, vue: Date.now() });
}

export function commencerSeance(programme) {
  enregistrerSeance(programme, { index: 0, faites: programme.exercices.map(() => 0), cotes: {}, debut: Date.now() });
}

export const effacerSeance = (programme) => enregistrerReglage(cle(programme), undefined);
