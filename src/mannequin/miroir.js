// Passe une animation du côté gauche au côté droit.
const VECTEURS = new Set(['position', 'cible', 'pointe', 'semelle', 'doigts', 'paume', 'pole', 'direction', 'face', 'ancre', 'appui', 'pouce', 'mobile']);
const ANGLES = new Set(['lacet', 'roulis', 'inclinaison', 'azimut']); // de la colonne, du bassin, de la tête et des vues
const CENTRAUX = new Set(['bassin', 'lombaire', 'thorax', 'cou', 'tete']);

const nomOppose = (nom) => nom.replace(/^(.*[a-z])([GD])$/, (_, base, c) => base + (c === 'G' ? 'D' : 'G'));

function inverser(valeur, cle, dansCentral) {
  if (Array.isArray(valeur)) {
    if ((VECTEURS.has(cle) || cle?.startsWith('trajet')) && typeof valeur[0] === 'number') return [-valeur[0], ...valeur.slice(1)];
    return valeur.map((v) => inverser(v, cle, dansCentral));
  }
  if (valeur && typeof valeur === 'object') {
    const central = CENTRAUX.has(cle);
    return Object.fromEntries(Object.entries(valeur).map(([k, v]) => [nomOppose(k), inverser(v, k, central)]));
  }
  if (typeof valeur === 'string' && (cle === 'membre' || cle === 'repere' || cle === 'suit' || cle === 'mobile')) return nomOppose(valeur);
  if (typeof valeur === 'number' && (ANGLES.has(cle) || (cle === 'rotation' && dansCentral))) return -valeur;
  return valeur;
}

export function miroir(animation) {
  const { phases, ...reste } = animation;
  return { ...inverser(reste), phases };
}
