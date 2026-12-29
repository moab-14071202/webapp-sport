// Lecture des tours dans un fichier d'activité FIT, livré par Garmin dans une archive ZIP.
// Un fichier FIT est une suite de messages ; une « définition » annonce la forme des messages de données qui la suivent.

const EPOQUE = 631065600; // s : les heures FIT partent du 31 décembre 1989
const TOUR = 19; // numéro du message « tour »
const INTENSITES = ['effort', 'repos', 'echauffement', 'retour', 'recuperation', 'effort'];

/** Contenu du premier fichier .fit d'une archive ZIP, ou null. */
export async function sortirFit(octets) {
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  let fin = octets.length - 22;
  while (fin >= 0 && vue.getUint32(fin, true) !== 0x06054b50) fin--; // sommaire, à la fin de l'archive
  if (fin < 0) return null;
  let p = vue.getUint32(fin + 16, true);
  for (let reste = vue.getUint16(fin + 10, true); reste > 0; reste--) {
    const [methode, taille, longueurNom] = [vue.getUint16(p + 10, true), vue.getUint32(p + 20, true), vue.getUint16(p + 28, true)];
    const nom = new TextDecoder().decode(octets.subarray(p + 46, p + 46 + longueurNom));
    if (/\.fit$/i.test(nom)) {
      const entete = vue.getUint32(p + 42, true);
      const debut = entete + 30 + vue.getUint16(entete + 26, true) + vue.getUint16(entete + 28, true);
      const contenu = octets.subarray(debut, debut + taille);
      if (methode === 0) return contenu;
      const flux = new Blob([contenu]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(flux).arrayBuffer());
    }
    p += 46 + longueurNom + vue.getUint16(p + 30, true) + vue.getUint16(p + 32, true);
  }
  return null;
}

/** Entier sans signe, ou null si l'appareil n'a rien mesuré (tous les bits à 1). */
function entier(vue, p, taille, petitBout) {
  if (taille === 1) return vue.getUint8(p) === 0xff ? null : vue.getUint8(p);
  if (taille === 2) return vue.getUint16(p, petitBout) === 0xffff ? null : vue.getUint16(p, petitBout);
  if (taille === 4) return vue.getUint32(p, petitBout) === 0xffffffff ? null : vue.getUint32(p, petitBout);
  return null;
}

/** Tours du fichier : [{ debut, duree, distance, fc, fcMax, puissance, type }] ; `debut` en secondes depuis 1970. */
export function lireTours(octets) {
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  const tours = [];
  const definitions = new Map();
  let p = vue.getUint8(0);
  const fin = Math.min(octets.length, p + vue.getUint32(4, true));
  while (p < fin) {
    const tete = vue.getUint8(p++);
    const compresse = tete & 0x80; // l'heure tient dans l'en-tête
    const local = compresse ? (tete >> 5) & 3 : tete & 15;
    if (!compresse && tete & 0x40) {
      const petitBout = vue.getUint8(p + 1) === 0;
      const message = vue.getUint16(p + 2, petitBout);
      const champs = [];
      let nombre = vue.getUint8(p + 4);
      p += 5;
      for (; nombre > 0; nombre--, p += 3) champs.push([vue.getUint8(p), vue.getUint8(p + 1)]);
      let taille = champs.reduce((t, [, octetsChamp]) => t + octetsChamp, 0);
      if (tete & 0x20) { // champs propres à un accessoire : à sauter
        nombre = vue.getUint8(p++);
        for (; nombre > 0; nombre--, p += 3) taille += vue.getUint8(p + 1);
      }
      definitions.set(local, { message, petitBout, champs, taille });
      continue;
    }
    const definition = definitions.get(local);
    if (!definition) throw new Error('Fichier FIT illisible.');
    if (definition.message === TOUR) {
      const v = {};
      let q = p;
      for (const [numero, taille] of definition.champs) {
        v[numero] = entier(vue, q, taille, definition.petitBout);
        q += taille;
      }
      const arrondi = (valeur, echelle) => (valeur == null ? null : Math.round(valeur / echelle));
      tours.push({
        debut: v[2] == null ? null : v[2] + EPOQUE,
        duree: arrondi(v[8] ?? v[7], 1000),
        distance: arrondi(v[9], 100),
        fc: v[15] ?? null,
        fcMax: v[16] ?? null,
        puissance: v[33] ?? v[19] ?? null,
        type: INTENSITES[v[23]] ?? null,
      });
    }
    p += definition.taille;
  }
  return tours;
}
