// Champs de saisie communs.

/** Temps en heures, minutes et secondes, ou seulement les unités demandées. */
export const champChrono = (nom, titre, secondes, unites = ['h', 'min', 's']) => {
  const valeurs = secondes ? { h: Math.floor(secondes / 3600), min: Math.floor(secondes / 60) % 60, s: Math.round(secondes) % 60 } : {};
  return `<fieldset class="chrono-saisi"><legend>${titre}</legend>${unites.map((unite) => `
    <label><input name="${nom}-${unite}" inputmode="numeric" pattern="[0-9]*" maxlength="2" autocomplete="off" value="${valeurs[unite] ?? ''}" aria-label="${titre}, ${unite}"><span>${unite}</span></label>`).join('')}</fieldset>`;
};
export const lireChrono = (champs, nom) => Number(champs[`${nom}-h`] ?? 0) * 3600 + Number(champs[`${nom}-min`]) * 60 + Number(champs[`${nom}-s`]) || null;

/** Nombre saisi à la française ; null si le champ est vide, NaN s'il est illisible. */
export const lireNombre = (texte) => {
  const propre = texte.trim().replace(',', '.');
  return propre === '' ? null : Number(propre);
};
