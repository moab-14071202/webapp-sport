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

/** Réalisé, écrit par la fonction serveur `importer-garmin` : l'app ne fait que le lire. */
export const activites = creerCollection({
  nom: 'webapp-sport.activites',
  table: 'activites',
  cles: ['id'],
  instants: ['debut'],
});

/** Ce qu'on dit d'une activité : séance liée, effort, note. */
export const suivis = creerCollection({
  nom: 'webapp-sport.suivis',
  table: 'suivis',
  cles: ['activite'],
  vide: { seance: null, hors_plan: false, effort: null, note: null },
});

/** Tests de forme : FTP, CSS, 10 km. */
export const tests = creerCollection({
  nom: 'webapp-sport.tests',
  table: 'tests',
  cles: ['id'],
  vide: { note: null },
});

/** Mesures de la montre, une ligne par jour, écrites par la fonction serveur : l'app ne fait que les lire. */
export const mesures = creerCollection({
  nom: 'webapp-sport.mesures',
  table: 'mesures',
  cles: ['jour'],
});

/** Ce que la personne note elle-même : douleur, poids. */
export const ressentis = creerCollection({
  nom: 'webapp-sport.ressentis',
  table: 'ressentis',
  cles: ['jour'],
  vide: { douleur: null, zone: null, cote: null, poids: null, note: null },
});

/** Produits ajoutés à la main, absents de la table des aliments. */
export const produits = creerCollection({
  nom: 'webapp-sport.produits',
  table: 'produits',
  cles: ['id'],
  vide: { kcal: null, proteines: null },
});

/** Un repas par jour et par moment. */
export const repas = creerCollection({
  nom: 'webapp-sport.repas',
  table: 'repas',
  cles: ['jour', 'moment'],
  vide: { lignes: [] },
});

export const repasHabituels = creerCollection({
  nom: 'webapp-sport.repas_habituels',
  table: 'repas_habituels',
  cles: ['id'],
  vide: { lignes: [] },
});

/** Ce qui a été pris pendant une activité. */
export const ravitaillements = creerCollection({
  nom: 'webapp-sport.ravitaillements',
  table: 'ravitaillements',
  cles: ['activite'],
  vide: { lignes: [], ventre: null },
});

export const COLLECTIONS = [
  journal, seancesPrevues, jours, blocs, courses, modeles, activites, suivis, tests, mesures, ressentis,
  produits, repas, repasHabituels, ravitaillements,
];
