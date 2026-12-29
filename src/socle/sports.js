// Sports de l'app, et écriture de leurs mesures.
import { nombre } from './texte.js';

export const SPORTS = {
  natation: { nom: 'Natation', types: ['Technique', 'Endurance', 'Seuil', 'Vitesse', 'Eau libre', 'Test'] },
  velo: { nom: 'Vélo', types: ['Endurance', 'Sortie longue', 'Tempo', 'Seuil', 'PMA', 'Force', 'Brique', 'Récupération', 'Test'] },
  course: { nom: 'Course', types: ['Endurance', 'Sortie longue', 'Tempo', 'Seuil', 'VMA', 'Allure course', 'Brique', 'Récupération', 'Test'] },
  muscu: { nom: 'Muscu', types: [] },
  repos: { nom: 'Repos', types: [] },
};

export const ENTRAINEMENT = ['natation', 'velo', 'course', 'muscu']; // sports comptés dans le volume, dans l'ordre d'affichage

export const nomSport = (sport) => SPORTS[sport]?.nom ?? 'Autre';

/** 45 → « 45 min », 90 → « 1 h 30 ». */
export function ecrireDuree(minutes) {
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  if (!h) return `${m}\u00a0min`;
  return m ? `${h}\u00a0h\u00a0${String(m).padStart(2, '0')}` : `${h}\u00a0h`;
}

const deuxChiffres = (n) => String(n).padStart(2, '0');

/** 725 s → « 12:05 », 3725 s → « 1:02:05 ». */
export function ecrireTemps(secondes) {
  const [h, m, s] = [Math.floor(secondes / 3600), Math.floor(secondes / 60) % 60, Math.round(secondes) % 60];
  return h ? `${h}:${deuxChiffres(m)}:${deuxChiffres(s)}` : `${m}:${deuxChiffres(s)}`;
}

export const ecrireDistance = (metres, sport) => (sport === 'natation' || metres < 1000
  ? `${Math.round(metres)}\u00a0m`
  : `${nombre((metres / 1000).toFixed(metres < 100000 ? 1 : 0))}\u00a0km`);

/** Allure en course (min/km) et en natation (min/100 m), vitesse à vélo ; vide si elle n'a pas de sens. */
export function ecrireAllure({ sport, distance, duree }) {
  if (!distance || !duree) return '';
  if (sport === 'velo') return `${nombre((distance / duree * 3.6).toFixed(1))}\u00a0km/h`;
  if (sport === 'course') return `${ecrireTemps(Math.round(duree / distance * 1000))}/km`;
  if (sport === 'natation') return `${ecrireTemps(Math.round(duree / distance * 100))}/100\u00a0m`;
  return '';
}
