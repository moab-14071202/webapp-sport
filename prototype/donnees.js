// Données d'exemple. Les champs suivent ceux de l'app : sport, type, durée, contenu (répétitions, valeur, unité, consigne, récup).
const SPORTS = {
  natation: { nom: 'Natation' }, velo: { nom: 'Vélo' }, course: { nom: 'Course' },
  muscu: { nom: 'Muscu' }, repos: { nom: 'Repos' },
};
const AUJOURDHUI = '2026-12-29';
const COURSE = { nom: 'Triathlon du lac', jour: '2027-06-06', format: '70.3', objectif: '5 h 15' };
const BLOCS = [
  { nom: 'Base', semaines: 6, debut: '14 déc.' }, { nom: 'Développement', semaines: 8, debut: '25 janv.' },
  { nom: 'Spécifique', semaines: 8, debut: '22 mars' }, { nom: 'Affûtage', semaines: 3, debut: '17 mai' },
];
const SEMAINE_PREPA = 3;
const VOLUMES_PREPA = [292, 335]; // minutes faites pendant les premières semaines

// Intensité d'une étape, de 1 à 5 : récupération, facile, tempo, seuil, rapide.
const e = (repetitions, valeur, unite, consigne, niveau, recup = null, uniteRecup = null) => ({ repetitions, valeur, unite, consigne, niveau, recup, uniteRecup });
const EXERCICES = [
  { id: 'hack-squat', nom: 'Hack squat', series: 4, reps: 8, charge: 70, avant: '67,5 kg × 8', cle: 'Descends jusqu’à avoir les cuisses parallèles au plateau, le dos collé au dossier.', erreurs: ['Laisser les genoux rentrer en poussant : garde-les dans l’axe des pieds.', 'Descendre au point de décoller le bas du dos du dossier : arrête-toi juste avant.'], tempo: [['Descente', 2.5], ['Bas', 0.3], ['Montée', 1.3], ['Haut', 0.4]] },
  { id: 'hip-thrust', nom: 'Hip thrust à la barre', series: 4, reps: 8, charge: 80, avant: '80 kg × 8' },
  { id: 'fente-bulgare', nom: 'Fente bulgare avec haltères', series: 3, reps: 8, charge: 12.5, avant: '10 kg × 8', cote: true },
  { id: 'leg-curl', nom: 'Leg curl', series: 3, reps: 10, charge: 35, avant: '35 kg × 9' },
  { id: 'mollets-debout', nom: 'Mollets debout', series: 4, reps: 10, charge: 60, avant: '55 kg × 10' },
  { id: 'extension-lombaire', nom: 'Extension lombaire', series: 2, reps: 12, charge: 0, avant: 'sans charge × 12' },
  { id: 'farmer-walk', nom: 'Farmer walk', series: 3, reps: 30, charge: 24, avant: '22,5 kg × 30 m', metres: true },
];
const SEANCES = {
  velo1: { sport: 'velo', type: 'Endurance', jour: '2026-12-28', duree: 70, cible: 'Zone 2', contenu: [e(1, 10, 'min', 'très souple', 2), e(1, 50, 'min', 'en zone 2, sans forcer', 3), e(1, 10, 'min', 'retour au calme', 2)],
    fait: { duree: 70, distance: 28.9, allure: '24,8', unite: 'km/h', fc: 138, fcMax: 154, charge: 58, effort: 4, glucides: null, par: 'par 5 km', tours: [['1', 22.9, 129], ['2', 24.6, 136], ['3', 25.4, 140], ['4', 26.1, 144], ['5', 25.3, 141], ['6', 24.5, 135]], zones: [9, 47, 12, 2, 0] } },
  seuil: { sport: 'course', type: 'Seuil', jour: '2026-12-29', duree: 53, cible: '4:15 à 4:20/km', note: 'Pars tranquille : la dernière répétition doit ressembler à la première.', contenu: [e(1, 15, 'min', 'facile, tu peux parler', 2), e(5, 4, 'min', 'à 4:15/km', 4, 90, 's'), e(1, 10, 'min', 'retour au calme', 2)],
    apres: { duree: 53, distance: 10.2, allure: '5:09', unite: '/km', fc: 156, fcMax: 178, charge: 82, effort: null, glucides: null, par: 'par répétition', tours: [['1', 256, 168], ['2', 255, 171], ['3', 254, 173], ['4', 257, 174], ['5', 253, 176]], temps: true, zones: [6, 20, 6, 20, 1] } },
  b1: { sport: 'muscu', type: 'Séance B1', jour: '2026-12-30', duree: 50, programme: true, contenu: [] },
  nage: { sport: 'natation', type: 'Technique', jour: '2026-12-31', duree: 40, cible: '1 700 m', lieu: 'Nantes', train: true, contenu: [e(1, 300, 'm', 'facile', 2), e(8, 50, 'm', 'éducatifs, plaquettes', 3, 20, 's'), e(6, 100, 'm', 'en endurance, bien allongé', 3, 20, 's'), e(4, 50, 'm', 'vite', 5, 30, 's'), e(1, 200, 'm', 'retour au calme', 2)] },
  longue: { sport: 'velo', type: 'Sortie longue', jour: '2027-01-02', duree: 150, cible: 'Tempo entre 175 et 190 W', glucides: '60 à 90 g par heure', contenu: [e(1, 20, 'min', 'facile', 2), e(3, 20, 'min', 'tempo, 175 à 190 W', 3.4, 10, 'min'), e(1, 40, 'min', 'souple jusqu’à la maison', 2)] },
  footing: { sport: 'course', type: 'Endurance', jour: '2027-01-03', duree: 60, cible: '5:40 à 6:00/km', contenu: [e(1, 50, 'min', 'facile', 2.4), e(6, 20, 's', 'en accélérant', 5, 40, 's'), e(1, 4, 'min', 'retour au calme', 2)] },
  // semaine d'avant, faite
  p1: { sport: 'natation', type: 'Endurance', jour: '2026-12-21', duree: 45, contenu: [e(1, 300, 'm', 'facile', 2), e(8, 200, 'm', 'régulier', 3, 20, 's')], simple: [45, '1 900 m'] },
  p2: { sport: 'course', type: 'Endurance', jour: '2026-12-22', duree: 50, contenu: [e(1, 50, 'min', 'facile', 2.4)], simple: [51, '8,9 km'] },
  p3: { sport: 'muscu', type: 'Séance B2', jour: '2026-12-23', duree: 50, programme: true, contenu: [], simple: [54, '7 exercices'] },
  p5: { sport: 'velo', type: 'Sortie longue', jour: '2026-12-26', duree: 130, contenu: [e(1, 20, 'min', 'facile', 2), e(2, 25, 'min', 'tempo', 3.4, 10, 'min'), e(1, 40, 'min', 'souple', 2)], simple: [134, '56,2 km'] },
  p6: { sport: 'course', type: 'Tempo', jour: '2026-12-27', duree: 50, contenu: [e(1, 15, 'min', 'facile', 2), e(2, 10, 'min', 'tempo', 3.4, 3, 'min'), e(1, 9, 'min', 'calme', 2)], simple: [51, '9,6 km'] },
  // semaine d'après
  s1: { sport: 'natation', type: 'Seuil', jour: '2027-01-04', duree: 45, contenu: [e(1, 400, 'm', 'facile', 2), e(8, 100, 'm', 'au seuil', 4, 20, 's'), e(1, 300, 'm', 'calme', 2)] },
  s2: { sport: 'course', type: 'VMA', jour: '2027-01-05', duree: 50, contenu: [e(1, 20, 'min', 'facile', 2), e(10, 1, 'min', 'vite', 5, 1, 'min'), e(1, 10, 'min', 'calme', 2)] },
  s3: { sport: 'muscu', type: 'Séance B1', jour: '2027-01-06', duree: 50, programme: true, contenu: [] },
  s4: { sport: 'velo', type: 'Seuil', jour: '2027-01-07', duree: 75, contenu: [e(1, 20, 'min', 'facile', 2), e(3, 10, 'min', 'au seuil', 4, 5, 'min'), e(1, 10, 'min', 'calme', 2)] },
  s6: { sport: 'velo', type: 'Sortie longue', jour: '2027-01-09', duree: 165, contenu: [e(1, 165, 'min', 'en endurance', 2.6)] },
  s7: { sport: 'course', type: 'Brique', jour: '2027-01-10', duree: 35, contenu: [e(1, 25, 'min', 'allure course', 3.4), e(1, 10, 'min', 'calme', 2)] },
};
const SIGNAUX = [
  { id: 'sommeil', nom: 'Sommeil', valeur: '7 h 26', detail: 'Score 87 sur 100', place: 0.62, zone: [0.4, 0.95], bornes: ['6 h', '9 h'], icone: 'sommeil' },
  { id: 'vfc', nom: 'VFC', valeur: '69 ms', detail: 'Zone habituelle : 64 à 92 ms', place: 0.36, zone: [0.27, 0.86], bornes: ['50', '100'], icone: 'vfc' },
  { id: 'coeur', nom: 'Cœur au repos', valeur: '54 bpm', detail: '54 d’habitude', place: 0.4, zone: [0.2, 0.6], bornes: ['46', '66'], icone: 'coeur' },
  { id: 'charge', nom: 'Charge', valeur: '1,05', detail: 'Presque comme d’habitude', place: 0.5, zone: [0.3, 0.7], bornes: ['0,5', '1,6'], icone: 'charge' },
];
const PROGRAMMES = [
  { id: 'b1', nom: 'Séance B1', detail: '7 exercices, 50 min', image: 'hack-squat' }, { id: 'b2', nom: 'Séance B2', detail: '8 exercices, 55 min', image: 'developpe-couche' },
  { id: 'a', nom: 'Séance A', detail: '10 exercices, 60 min', image: 'tirage-vertical' }, { id: 'dos', nom: 'Routine dos', detail: '4 exercices, 10 min', image: 'bird-dog' },
];
const CHARGES = [
  { nom: 'Hack squat', valeurs: [55, 57.5, 60, 60, 62.5, 65, 67.5] }, { nom: 'Hip thrust à la barre', valeurs: [60, 65, 70, 70, 75, 77.5, 80] }, { nom: 'Fente bulgare', valeurs: [7.5, 7.5, 10, 10, 10, 10, 10] },
];
const TESTS = [
  { sport: 'velo', nom: 'FTP', valeur: '228 W', ecart: '+14 W', valeurs: [205, 214, 219, 228], quand: '12 décembre' },
  { sport: 'natation', nom: 'CSS', valeur: '1:58/100 m', ecart: '6 s plus vite', valeurs: [-127, -124, -121, -118], quand: '5 décembre' },
  { sport: 'course', nom: '10 km', valeur: '47:10', ecart: '1:10 plus vite', valeurs: [-2960, -2900, -2872, -2830], quand: '28 novembre' },
];
// Deux ans de semaines complètes, la dernière du 21 au 27 décembre.
const HISTORIQUE = Array.from({ length: 104 }, (_, i) => {
  const hasard = (n) => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  const forme = (0.62 + 0.4 * (i / 103) + 0.14 * Math.sin((i + 15) / 8.3)) * (i % 4 === 1 ? 0.72 : 1);
  const minutes = { natation: 72, velo: 178, course: 118, muscu: 48 };
  return { lundi: new Date(2026, 11, 21 - (103 - i) * 7), sports: Object.fromEntries(Object.entries(minutes).map(([s, m], n) => [s, Math.round(m * forme * (0.78 + 0.44 * hasard(n)))])) };
});
const VITESSE = { natation: 2.55, velo: 25.4, course: 10.7, muscu: 0 }; // km/h
const DURETE = { natation: 0.8, velo: 0.75, course: 1.1, muscu: 0.6 }; // charge par minute
