const CODES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Texte venu de la base, affiché tel quel dans une page. */
export const echapper = (texte) => String(texte).replace(/[&<>"']/g, (c) => CODES[c]);

/** Nombre écrit à la française. */
export const nombre = (n) => String(n).replace('.', ',');
