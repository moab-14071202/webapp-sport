// Silhouettes de machines. Le bassin du personnage assis est en x = 0, z = 0 et regarde vers +z.
// Les pièces mobiles suivent les mains, les pieds ou les jambes : les poses commandent tout.
const RAD = Math.PI / 180;

/** Assise et dossier. `inclinaison` : angle du dossier vers l'arrière ; `hanche` : hauteur de l'articulation. */
function siege(m, { assise, avant = 0.28, largeur = 0.4, inclinaison = 0, dossier = 0.62, retrait = 0.1 }) {
  const arriere = -0.17;
  m.boite([largeur, 0.08, avant - arriere], [0, assise - 0.04, (avant + arriere) / 2], 'mousse', { nom: 'assise', rayon: 0.03 });
  m.tube([[0, assise - 0.08, 0.02], [0, 0.03, 0.02]], 'acier', 0.035);
  m.boite([0.09, 0.05, 1], [0, 0.025, -0.1], 'acier');
  m.boite([0.62, 0.05, 0.08], [0, 0.025, -0.56], 'acier');
  if (!dossier) return;
  const s = Math.sin(inclinaison * RAD);
  const c = Math.cos(inclinaison * RAD);
  const lelong = (t, n) => [0, assise + 0.095 + t * c - n * s, -t * s - n * c]; // t : le long du dos, n : derrière
  m.boite([largeur - 0.04, dossier, 0.07], lelong(dossier / 2 - 0.02, retrait + 0.035), 'mousse', { tourne: [-inclinaison, 0, 0], nom: 'dossier', rayon: 0.03 });
  m.tube([lelong(dossier * 0.7, retrait + 0.08), lelong(0, retrait + 0.12), [0, 0.03, -0.3 - s * 0.3]], 'acier', 0.03);
}

/** Poignées fixes de chaque côté de l'assise, dans la main. */
function poigneesLaterales(m, assise, z = 0.06) {
  for (const c of ['G', 'D']) m.suivre({ suit: `main${c}` }, (p) => p.cylindre('z', 0.015, 0.15, [0, 0, 0], 'gomme'));
  m.tubes([[0.12, assise - 0.09, z], [0.27, assise - 0.09, z], [0.27, assise + 0.02, z + 0.06]], 'acier', 0.018);
}

/** Bras de levier qui tourne autour des genoux et pousse un rouleau contre les jambes. */
function levierJambes(m, rouleau) {
  m.suivre({ suit: 'genoux', oriente: true }, (l) => {
    l.tubes([[0.25, 0, 0], [0.25, -0.355, rouleau]], 'acier', 0.02);
    l.cylindre('x', 0.012, 0.5, [0, -0.355, rouleau], 'chrome');
    l.cylindre('x', 0.045, 0.4, [0, -0.355, rouleau], 'mousse', { nom: 'rouleau' });
  });
  m.suivre({ suit: 'genoux' }, (p) => {
    for (const x of [-0.27, 0.27]) p.cylindre('x', 0.055, 0.03, [x, 0, 0], 'fonte');
  });
}

const barre = (m, longueur) => m.cylindre('x', 0.014, longueur, [0, 0, 0], 'chrome');

export const MACHINES = {
  /** `suit` : les deux pieds sur le plateau, ou un seul. */
  presse(m, { assise, inclinaison, suit = 'pieds', decalage = 0 }) {
    siege(m, { assise, inclinaison, avant: 0.16, dossier: 0.78 });
    m.tubes([[0.24, 0.1, -0.5], [0.24, 0.1, 1.35]], 'acier', 0.03);
    m.boite([0.6, 0.05, 0.08], [0, 0.04, 1.33], 'acier');
    m.suivre({ suit, position: [suit === 'piedG' ? -decalage : decalage, 0, 0] }, (p) => {
      p.boite([0.62, 0.5, 0.03], [0, 0.075, 0.045], 'fonte', { tourne: [18, 0, 0], nom: 'plateau', rayon: 0.012 });
      p.tubes([[0.24, 0.05, 0.07], [0.24, -0.42, 0.12]], 'acier', 0.025);
      for (const x of [-0.24, 0.24]) p.boite([0.09, 0.09, 0.2], [x, -0.46, 0.12], 'fonte');
    });
    poigneesLaterales(m, assise, -0.04);
    m.pile([0, -0.85], { hauteur: 1.2 });
  },

  banc(m, { taille: [largeur, hauteur, profondeur] }) {
    m.boite([largeur, 0.09, profondeur], [0, hauteur - 0.045, 0], 'mousse', { nom: 'banc', rayon: 0.03 });
    const enLong = profondeur > largeur;
    for (const c of [-1, 1]) {
      const d = c * (Math.max(largeur, profondeur) / 2 - 0.18);
      const [px, pz] = enLong ? [0, d] : [d, 0];
      m.tube([[px, hauteur - 0.09, pz], [px, 0.03, pz]], 'acier', 0.03);
      m.boite(enLong ? [largeur + 0.12, 0.04, 0.07] : [0.07, 0.04, profondeur + 0.12], [px, 0.02, pz], 'acier');
    }
  },

  /** Barre chargée, posée sur le pli des hanches ou tenue dans les mains. */
  barre(m, { suit, position, oriente, protection, longueur = 2, disques = [0.225, 0.225] }) {
    m.suivre({ suit, position, oriente }, (b) => {
      barre(b, longueur);
      if (protection) b.cylindre('x', 0.042, 0.42, [0, 0, 0], 'mousse', { nom: 'protection' });
      for (const c of [-1, 1]) {
        b.cylindre('x', 0.024, 0.32, [c * (longueur / 2 - 0.16), 0, 0], 'chrome');
        disques.forEach((rayon, i) => b.cylindre('x', rayon, 0.045, [c * (longueur / 2 - 0.29 + i * 0.05), 0, 0], i % 2 ? 'gomme' : 'fonte'));
      }
    });
  },

  'leg-curl'(m, { assise, inclinaison }) {
    siege(m, { assise, inclinaison, avant: 0.27 });
    levierJambes(m, -0.095);
    m.suivre({ suit: 'genoux' }, (p) => {
      p.cylindre('x', 0.045, 0.42, [0, 0.125, -0.1], 'mousse', { nom: 'cale' });
      p.tubes([[0.24, 0.125, -0.1], [0.27, 0, 0]], 'acier', 0.018);
    });
    m.tubes([[0.29, 0.03, 0.12], [0.29, assise + 0.1, 0.4]], 'acier', 0.028);
    m.boite([0.66, 0.05, 0.08], [0, 0.025, 0.12], 'acier');
    poigneesLaterales(m, assise);
    m.pile([-0.55, -0.35], { hauteur: 1.3, tourne: 90 });
  },

  'leg-extension'(m, { assise, inclinaison }) {
    siege(m, { assise, inclinaison, avant: 0.29 });
    levierJambes(m, 0.09);
    m.tubes([[0.29, 0.03, 0.12], [0.29, assise + 0.1, 0.4]], 'acier', 0.028);
    m.boite([0.66, 0.05, 0.08], [0, 0.025, 0.12], 'acier');
    poigneesLaterales(m, assise);
    m.pile([-0.55, -0.35], { hauteur: 1.3, tourne: 90 });
  },

  abducteurs(m, { assise, inclinaison }) {
    siege(m, { assise, inclinaison, avant: 0.24 });
    for (const [c, s] of [['G', 1], ['D', -1]]) {
      m.suivre({ suit: `hanche${c}`, oriente: true }, (p) => {
        p.boite([0.05, 0.2, 0.15], [s * 0.1, -0.32, 0], 'mousse', { nom: 'coussin' });
        p.boite([0.02, 0.12, 0.1], [s * 0.133, -0.32, 0], 'fonte');
      });
      m.lien([s * 0.23, assise - 0.1, 0], { suit: `hanche${c}`, oriente: true, position: [s * 0.14, -0.32, -0.03] }, 'acier', 0.022);
      m.suivre({ suit: `pied${c}`, oriente: true }, (p) => p.boite([0.13, 0.02, 0.3], [0, -0.012, 0.05], 'fonte'));
      m.lien([s * 0.23, assise - 0.1, 0], { suit: `pied${c}`, oriente: true, position: [s * 0.05, -0.02, -0.02] }, 'acier', 0.016);
    }
    m.boite([0.56, 0.08, 0.08], [0, assise - 0.12, 0], 'acier');
    poigneesLaterales(m, assise);
    m.pile([0, -0.62], { hauteur: 1.4 });
  },

  'tirage-vertical'(m, { assise, poulie: [, py, pz], colonne = 0.95 }) {
    siege(m, { assise, avant: 0.2, largeur: 0.36, dossier: 0 });
    m.tubes([[0.26, 0.03, colonne], [0.26, py + 0.08, colonne]], 'acier', 0.03);
    m.tube([[-0.26, py + 0.08, colonne], [0.26, py + 0.08, colonne]], 'acier', 0.03);
    m.tube([[0, py + 0.08, colonne], [0, py + 0.08, pz - 0.08]], 'acier', 0.035);
    m.boite([0.09, 0.05, colonne], [0, 0.025, colonne / 2], 'acier');
    m.cylindre('x', 0.055, 0.025, [0, py, pz + 0.05], 'gomme');
    m.suivre({ suit: 'genoux' }, (p) => {
      p.cylindre('x', 0.05, 0.46, [0, 0.135, -0.06], 'mousse', { nom: 'cale' });
      p.tube([[0, 0.135, -0.06], [0, 0.135, 0.2]], 'acier', 0.02);
    });
    m.tube([[0, assise - 0.06, 0.1], [0, assise + 0.12, colonne]], 'acier', 0.022);
    m.suivre({ suit: 'mains' }, (b) => {
      barre(b, 1);
      for (const x of [-1, 1]) b.tube([[x * 0.5, 0, 0], [x * 0.58, -0.06, 0]], 'chrome', 0.014);
      b.tube([[0, 0, 0], [0, 0.07, 0]], 'chrome', 0.01);
    });
    m.lien([0, py, pz], { suit: 'mains', position: [0, 0.07, 0] });
    m.pile([0, colonne], { hauteur: py });
  },

  rowing(m, { assise, poulie: [, py, pz] }) {
    m.boite([0.32, 0.08, 0.62], [0, assise - 0.04, 0.05], 'mousse', { nom: 'assise', rayon: 0.03 });
    m.tube([[0, assise - 0.1, -0.2], [0, assise - 0.1, pz]], 'acier', 0.035);
    m.tube([[0, assise - 0.1, -0.15], [0, 0.03, -0.2]], 'acier', 0.03);
    m.boite([0.5, 0.05, 0.08], [0, 0.025, -0.2], 'acier');
    m.suivre({ suit: 'pieds' }, (p) => {
      for (const x of [-0.13, 0.13]) p.boite([0.16, 0.32, 0.025], [x, 0.07, 0.036], 'fonte', { tourne: [15, 0, 0], nom: 'cale-pieds' });
      p.tube([[-0.16, 0.05, 0.06], [0.16, 0.05, 0.06]], 'acier', 0.02);
    });
    m.cylindre('x', 0.055, 0.025, [0, py - 0.05, pz], 'gomme');
    m.suivre({ suit: 'mains' }, (v) => {
      for (const x of [-0.055, 0.055]) v.cylindre('y', 0.015, 0.13, [x, 0, 0], 'gomme');
      for (const y of [-0.065, 0.065]) v.tube([[-0.055, y, 0], [0, 0, 0.13], [0.055, y, 0]], 'chrome', 0.008);
    });
    m.lien([0, py, pz], { suit: 'mains', position: [0, 0, 0.13] });
    m.pile([0, pz + 0.12], { hauteur: 1.5 });
  },

  developpe(m, { assise, inclinaison, pivot: [px, py, pz] }) {
    siege(m, { assise, inclinaison, avant: 0.24, dossier: 0.74 });
    m.tubes([[0.24, 0.03, -0.62], [0.24, py + 0.06, -0.62], [px, py + 0.06, -0.3], [px, py, pz]], 'acier', 0.03);
    m.tube([[-0.24, py + 0.06, -0.62], [0.24, py + 0.06, -0.62]], 'acier', 0.03);
    for (const [c, s] of [['G', 1], ['D', -1]]) {
      m.cylindre('x', 0.05, 0.06, [s * px, py, pz], 'fonte');
      m.suivre({ suit: `main${c}` }, (p) => p.cylindre('x', 0.016, 0.14, [0, 0, 0], 'gomme'));
      m.lien([s * px, py, pz], { suit: `main${c}`, position: [s * 0.085, 0, 0] }, 'acier', 0.022);
      m.lien({ suit: `main${c}`, position: [s * 0.095, 0, 0] }, { suit: `main${c}`, position: [s * 0.06, 0, 0] }, 'acier', 0.022);
    }
    m.pile([0, -0.62], { hauteur: 1.45 });
  },

  'mollets-debout'(m, { marche, colonne = 0.85 }) {
    m.boite([0.6, marche, 0.3], [0, marche / 2, 0.245], 'gomme', { nom: 'marche', rayon: 0.012 });
    m.tubes([[0.26, 0.03, 0.2], [0.26, 0.03, colonne], [0.26, 1.75, colonne]], 'acier', 0.03);
    m.tube([[-0.26, 1.75, colonne], [0.26, 1.75, colonne]], 'acier', 0.03);
    m.suivre({ suit: 'epaules' }, (p) => {
      for (const x of [-0.15, 0.15]) p.boite([0.11, 0.06, 0.24], [x, 0.125, 0], 'mousse', { nom: 'epauliere', rayon: 0.028 });
      p.tubes([[0.15, 0.17, -0.08], [0.15, 0.17, 0.2], [0.26, 0.17, 0.32]], 'acier', 0.02);
    });
    for (const s of [1, -1]) {
      m.lien({ suit: 'epaules', position: [s * 0.26, 0.17, 0.32] }, [s * 0.26, 1.5, colonne], 'acier', 0.022);
      const c = s > 0 ? 'G' : 'D';
      m.suivre({ suit: `main${c}` }, (p) => p.cylindre('y', 0.015, 0.13, [0, 0, 0], 'gomme'));
      m.lien({ suit: `main${c}`, position: [0, 0.06, 0] }, { suit: 'epaules', position: [s * 0.26, 0.17, 0.32] }, 'acier', 0.012);
    }
    m.pile([0, colonne], { hauteur: 1.6 });
  },

  /** Haltère tenu dans une main (`suit: 'mainG'`). */
  haltere(m, { suit, rayon = 0.055, tete = 0.075 }) {
    m.suivre({ suit, oriente: true }, (h) => {
      h.cylindre('z', 0.015, 0.14, [0, 0, 0], 'chrome');
      for (const c of [-1, 1]) {
        h.cylindre('z', rayon, tete, [0, 0, c * (0.065 + tete / 2)], 'fonte', { nom: 'haltere' });
        h.cylindre('z', rayon * 0.72, 0.012, [0, 0, c * (0.071 + tete)], 'gomme');
      }
    });
  },

  box(m, { taille: [largeur, hauteur, profondeur] }) {
    m.boite([largeur, hauteur - 0.02, profondeur], [0, (hauteur - 0.02) / 2, 0], 'fonte', { rayon: 0.015, nom: 'box' });
    m.boite([largeur, 0.02, profondeur], [0, hauteur - 0.01, 0], 'tapis', { rayon: 0.008, nom: 'dessus' });
  },

  /** Rouleau sur pied qui porte la cheville arrière de la fente. */
  rouleau(m, { centre: [x, y, z] }) {
    m.cylindre('x', 0.05, 0.42, [x, y, z], 'mousse', { nom: 'rouleau' });
    m.cylindre('x', 0.014, 0.5, [x, y, z], 'chrome');
    for (const c of [-1, 1]) m.tube([[x + c * 0.25, y, z], [x + c * 0.25, 0.03, z]], 'acier', 0.022);
    m.boite([0.56, 0.04, 0.07], [x, 0.02, z], 'acier');
    m.boite([0.07, 0.04, 0.5], [x, 0.02, z - 0.05], 'acier');
  },

  'banc-dossier'(m, { assise, inclinaison }) {
    siege(m, { assise, inclinaison, avant: 0.24, largeur: 0.36, dossier: 0.74 });
  },

  /** Chariot sur rails inclinés ; le dos glisse le long des rails. `depart` : hanches jambes tendues. */
  'hack-squat'(m, { inclinaison, depart: [, hy, hz], plateau }) {
    const s = Math.sin(inclinaison * RAD);
    const c = Math.cos(inclinaison * RAD);
    const lelong = (x, t, n, [y0, z0] = [0, 0]) => [x, y0 + t * c - n * s, z0 - t * s - n * c]; // t : vers la tête, n : derrière
    const bas = -(hy - 0.24 * s - 0.06) / c;
    m.tubes([lelong(0.3, bas, 0.24, [hy, hz]), lelong(0.3, 0.85, 0.24, [hy, hz])], 'chrome', 0.026);
    const [, yh, zh] = lelong(0.3, 0.82, 0.24, [hy, hz]);
    m.tubes([[0.3, yh, zh], [0.3, 0.03, zh]], 'acier', 0.03);
    m.tube([[-0.3, yh, zh], [0.3, yh, zh]], 'acier', 0.026);
    const [, , zb] = lelong(0, bas, 0.24, [hy, hz]);
    m.tubes([[0.3, 0.04, zh], [0.3, 0.04, plateau.position[2] + 0.2]], 'acier', 0.03);
    m.boite([0.66, 0.05, 0.07], [0, 0.035, zh], 'acier');
    m.boite([0.66, 0.05, 0.07], [0, 0.035, zb], 'acier');
    const p = plateau.inclinaison * RAD;
    const [, py, pz] = plateau.position;
    m.boite([0.66, 0.03, 0.44], [0, py + 0.05 * Math.sin(p) - 0.016 * Math.cos(p), pz + 0.05 * Math.cos(p) + 0.016 * Math.sin(p)], 'fonte', { tourne: [-plateau.inclinaison, 0, 0], nom: 'plateau', rayon: 0.012 });
    m.tubes([[0.26, py + 0.08, pz + 0.2], [0.26, 0.04, pz + 0.2]], 'acier', 0.025);
    m.suivre({ suit: 'hanches' }, (g) => {
      g.boite([0.4, 0.84, 0.07], lelong(0, 0.28, 0.135), 'mousse', { tourne: [-inclinaison, 0, 0], nom: 'dossier', rayon: 0.03 });
      for (const x of [-1, 1]) {
        g.boite([0.11, 0.06, 0.24], lelong(x * 0.15, 0.565, -0.01), 'mousse', { tourne: [-inclinaison, 0, 0], nom: 'epauliere', rayon: 0.028 });
        g.tube([lelong(x * 0.18, 0.6, 0.18), lelong(x * 0.18, 0.6, -0.12), lelong(x * 0.2, 0.52, -0.2)], 'acier', 0.018);
        g.tube([lelong(x * 0.3, 0.55, 0.24), lelong(x * 0.18, 0.6, 0.18)], 'acier', 0.02);
        for (const t of [-0.05, 0.6]) g.boite([0.08, 0.12, 0.09], lelong(x * 0.3, t, 0.24), 'fonte', { tourne: [-inclinaison, 0, 0] });
        g.cylindre('x', 0.022, 0.24, lelong(x * 0.42, 0.25, 0.24), 'chrome');
        for (const i of [0, 1]) g.cylindre('x', 0.19, 0.04, lelong(x * (0.4 + i * 0.045), 0.25, 0.24), i ? 'gomme' : 'fonte');
      }
      g.tube([lelong(-0.3, 0.25, 0.24), lelong(0.3, 0.25, 0.24)], 'acier', 0.022);
    });
    for (const c2 of ['G', 'D']) m.suivre({ suit: `main${c2}` }, (g) => g.boite([0.03, 0.13, 0.03], [0, 0, 0], 'gomme', { tourne: [-inclinaison, 0, 0], rayon: 0.013 }));
  },

  /** Banc à 45° : coussin sous le haut des cuisses, chevilles calées sous un rouleau. */
  'banc-lombaire'(m, { hanches: [, hy, hz], inclinaison }) {
    const s = Math.sin(inclinaison * RAD);
    const c = Math.cos(inclinaison * RAD);
    const lelong = (x, t, n) => [x, hy - t * c - n * s, hz - t * s + n * c]; // t : vers les pieds, n : devant
    for (const x of [-0.1, 0.1]) m.boite([0.17, 0.3, 0.08], lelong(x, 0.2, 0.143), 'mousse', { tourne: [inclinaison, 0, 0], nom: 'coussin', rayon: 0.03 });
    m.tube([lelong(-0.16, 0.2, 0.19), lelong(0.16, 0.2, 0.19)], 'acier', 0.025);
    m.tube([lelong(0, 0.2, 0.19), lelong(0, 0.92, 0.19)], 'acier', 0.035);
    m.cylindre('x', 0.045, 0.44, lelong(0, 0.72, -0.1), 'mousse', { nom: 'rouleau' });
    m.tubes([lelong(0.22, 0.72, -0.1), lelong(0.22, 0.72, 0.19)], 'acier', 0.016);
    m.tube([lelong(-0.22, 0.72, 0.19), lelong(0.22, 0.72, 0.19)], 'acier', 0.018);
    m.boite([0.44, 0.03, 0.32], lelong(0, 0.934, 0.05), 'fonte', { tourne: [inclinaison, 0, 0], nom: 'repose-pieds', rayon: 0.012 });
    const [, ya, za] = lelong(0, 0.24, 0.19);
    m.tube([[0, ya, za], [0, 0.03, za + 0.18]], 'acier', 0.035);
    const arriere = lelong(0, 0.93, 0.1)[2];
    m.boite([0.09, 0.05, za + 0.2 - arriere], [0, 0.03, (za + 0.2 + arriere) / 2], 'acier');
    for (const z of [za + 0.2, arriere]) m.boite([0.56, 0.05, 0.08], [0, 0.028, z], 'acier');
  },

  /** Piste dont les repères reculent à la vitesse des pas. */
  piste(m, { foulee, longueur = 3.36 }) {
    m.boite([0.95, 0.012, longueur], [0, -0.006, 0], 'tapis', { rayon: 0.005 });
    const pas = foulee / 2;
    const n = Math.round(longueur / pas);
    for (let i = 0; i < n; i++) {
      const trait = m.boite([0.95, 0.003, 0.03], [0, 0.0005, 0], 'chrome', { rayon: 0 });
      m.suiveurs.push((_, pose) => {
        const z = (((i * pas - (pose.parcours ?? 0)) % longueur) + longueur) % longueur;
        trait.position.z = z - longueur / 2;
        trait.visible = z > 0.03 && z < longueur - 0.03;
      });
    }
  },

  /** Poulie haute devant le personnage, avec une corde. */
  corde(m, { poulie: [, py, pz] }) {
    m.pile([0, pz + 0.12], { hauteur: 2.05 });
    m.boite([0.1, 0.12, 0.1], [0, py, pz + 0.05], 'fonte');
    m.cylindre('x', 0.045, 0.025, [0, py, pz - 0.02], 'gomme');
    const noeud = { suit: 'mains', position: [0, 0.03, 0.22] };
    m.lien([0, py, pz - 0.03], noeud);
    for (const c of ['G', 'D']) {
      m.lien(noeud, { suit: `main${c}` }, 'corde', 0.012);
      m.lien({ suit: `main${c}` }, { suit: `main${c}`, oriente: true, position: [0, 0, -0.075] }, 'corde', 0.013);
      m.suivre({ suit: `main${c}`, oriente: true }, (b) => b.cylindre('z', 0.024, 0.035, [0, 0, -0.09], 'gomme'));
    }
  },

  /** Colonne à poulie réglable, d'un côté ou de l'autre selon le signe de x. */
  poulie(m, { position: [x, y, z] }) {
    const s = Math.sign(x);
    m.pile([x + s * 0.14, z], { hauteur: 1.85, tourne: 90 });
    m.tube([[x + s * 0.03, 0.03, z], [x + s * 0.03, 1.85, z]], 'chrome', 0.02);
    m.boite([0.09, 0.12, 0.08], [x + s * 0.03, y, z], 'fonte');
    m.boite([0.5, 0.04, 0.5], [x + s * 0.14, 0.02, z], 'acier');
    m.cylindre('z', 0.045, 0.025, [x - s * 0.02, y, z], 'gomme');
    m.suivre({ suit: 'mains' }, (p) => {
      p.cylindre('y', 0.016, 0.12, [0, 0, 0], 'gomme');
      p.tube([[0, 0.06, 0], [s * 0.1, 0, 0], [0, -0.06, 0]], 'chrome', 0.006);
    });
    m.lien([x - s * 0.02, y, z], { suit: 'mains', position: [s * 0.1, 0, 0] });
  },
};
