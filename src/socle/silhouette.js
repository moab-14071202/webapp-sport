// Silhouette d'une séance : largeur = durée, hauteur = intensité. Fonctions sans effet.
// L'intensité, de 1 à 5, est déduite du type et des consignes. Elle ne sert qu'au dessin : rien n'est enregistré.
const PAR_TYPE = {
  Récupération: 1, Technique: 2, Endurance: 2, 'Sortie longue': 2, 'Eau libre': 3, 'Allure course': 3, Tempo: 3, Brique: 3,
  Force: 4, Seuil: 4, PMA: 5, VMA: 5, Vitesse: 5, Test: 5,
};
const HABITUELLE = 2; // type non précisé
const MUSCU = 3;
/** Mots d'une consigne, du plus net au plus vague : le premier trouvé décide. */
const MOTS = [
  [/retour au calme|échauff|echauff/i, 2],
  [/récup|recup|très facile/i, 1],
  [/\bz(?:one)?s? ?([1-5])/i, null], // la zone écrite
  [/\bvma\b|\bpma\b|vo2|sprint|à fond|\bvite\b|maximal/i, 5],
  [/seuil/i, 4],
  [/tempo|soutenu|allure course|allure 70/i, 3],
  [/facile|souple|tranquille|footing|endurance|aérobie/i, 2],
];
const RYTHMES = { natation: 20, velo: 2, course: 5 }; // min par km, pour la largeur d'une étape en distance
const COURTE = 0.05; // part de la séance sous laquelle les répétitions se dessinent en un seul bloc

const intensiteDe = ({ sport, type }) => (sport === 'muscu' ? MUSCU : PAR_TYPE[type] ?? HABITUELLE);

function lireConsigne(consigne) {
  for (const [mot, niveau] of MOTS) {
    const trouve = consigne?.match(mot);
    if (trouve) return niveau ?? Number(trouve[1]);
  }
  return null;
}

/** Intensité de chaque étape. Sans consigne claire, une première ou une dernière étape faite une fois encadre la séance. */
export function intensites(seance) {
  const { contenu } = seance;
  const base = intensiteDe(seance);
  return contenu.map((e, i) => {
    const dite = lireConsigne(e.consigne);
    if (dite) return dite;
    const seule = e.repetitions === 1;
    if (seule && contenu.length > 1 && (i === 0 || i === contenu.length - 1)) return Math.min(2, base);
    return seule || seance.type ? base : Math.max(4, base); // des répétitions sans type : du fractionné
  });
}

/** Durée d'un effort ou d'une récupération, en minutes ; estimée pour une distance. */
export function enMinutes(valeur, unite, sport) {
  if (unite === 'min') return valeur;
  if (unite === 's') return valeur / 60;
  return (unite === 'km' ? valeur : valeur / 1000) * (RYTHMES[sport] ?? RYTHMES.course);
}

/**
 * Barres du dessin : [{ m: minutes, n: intensité, pas: rang de l'étape }], et { pause: true } entre deux exercices.
 * `exercices` : ceux du programme de musculation, [{ series, repetitions }] ; `petit` : version réduite, sans détail illisible.
 */
export function barresDe(seance, { exercices = [], petit = false } = {}) {
  const { sport, contenu } = seance;
  if (sport === 'repos') return [];
  if (sport === 'muscu' && exercices.length) {
    const hauteur = (e) => (e.repetitions && e.repetitions <= 8 ? MUSCU + 1 : MUSCU);
    if (petit) return exercices.map((e, pas) => ({ m: e.series, n: hauteur(e), pas }));
    return exercices.flatMap((e, pas) => [...(pas ? [{ pause: true }] : []), ...Array.from({ length: e.series }, () => ({ m: 1, n: hauteur(e), pas }))]);
  }
  if (!contenu.length) return [{ m: seance.duree || 1, n: intensiteDe(seance), pas: 0 }];
  const niveaux = intensites(seance);
  const effort = (e) => enMinutes(e.valeur, e.unite, sport);
  const repos = (e) => (e.recup ? enMinutes(e.recup, e.uniteRecup, sport) : 0);
  const total = contenu.reduce((t, e) => t + e.repetitions * (effort(e) + repos(e)), 0);
  return contenu.flatMap((e, pas) => {
    const n = niveaux[pas];
    if (petit && e.repetitions > 1 && effort(e) < total * COURTE) return [{ m: e.repetitions * (effort(e) + repos(e)), n, pas }];
    return Array.from({ length: e.repetitions }, (_, i) => [
      { m: effort(e), n, pas },
      ...(repos(e) && i < e.repetitions - 1 ? [{ m: repos(e), n: 1, pas }] : []), // pas de récupération après la dernière
    ]).flat();
  });
}

/** Partie qui se répète le plus longtemps, sinon undefined : le cœur d'une séance de seuil. */
export const coeurDe = ({ sport, contenu }) => contenu.filter((e) => e.repetitions > 1)
  .sort((a, b) => b.repetitions * enMinutes(b.valeur, b.unite, sport) - a.repetitions * enMinutes(a.valeur, a.unite, sport))[0];
