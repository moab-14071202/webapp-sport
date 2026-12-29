import { creerCollection } from './collection.js';

// Tables gardées sur l'appareil et synchronisées. Ajouter une table ici suffit pour l'envoyer, la recevoir et l'exporter.

export const journal = creerCollection({
  nom: 'webapp-sport',
  table: 'journal_muscu',
  cles: ['debut', 'position', 'serie'],
  instants: ['debut'],
  vide: { repetitions: null, charge: null, effort: null, duree: null, distance: null },
});

export const seancesPrevues = creerCollection({
  nom: 'webapp-sport.seances_prevues',
  table: 'seances_prevues',
  cles: ['id'],
  vide: { ordre: 0, type: null, programme: null, duree: null, cible: null, contenu: [], lieu: null, note: null, statut: 'prevue' },
});

export const jours = creerCollection({
  nom: 'webapp-sport.jours',
  table: 'jours',
  cles: ['jour'],
  vide: { lieu: null, train: false, note: null },
});

export const blocs = creerCollection({
  nom: 'webapp-sport.blocs',
  table: 'blocs',
  cles: ['id'],
  vide: { objectif: null },
});

export const courses = creerCollection({
  nom: 'webapp-sport.courses',
  table: 'courses',
  cles: ['id'],
  vide: { format: null, lieu: null, objectif: null, resultat: null, note: null },
});

export const modeles = creerCollection({
  nom: 'webapp-sport.modeles',
  table: 'modeles',
  cles: ['id'],
  vide: { seances: [], jours: [] },
});

export const COLLECTIONS = [journal, seancesPrevues, jours, blocs, courses, modeles];
