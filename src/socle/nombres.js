export const somme = (valeurs) => valeurs.reduce((t, v) => t + v, 0);
export const moyenne = (valeurs) => (valeurs.length ? somme(valeurs) / valeurs.length : null);
export function mediane(valeurs) {
  const v = [...valeurs].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
