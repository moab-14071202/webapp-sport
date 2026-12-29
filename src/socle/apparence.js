// Apparence choisie dans « Compte et réglages » : ambiance, couleurs des sports, clair ou sombre.
// Gardée sur cet appareil seulement, à part des données du compte.
const CLE = 'webapp-sport.apparence';

/** Les teintes sont dans style/couleurs.css. `sports` : couleurs des sports conseillées avec cette ambiance. */
export const AMBIANCES = {
  machine: { nom: 'Vert machine', dit: 'Le vert et l’orange des personnages.', sports: 'rose' },
  encre: { nom: 'Encre', dit: 'Noir et blanc, une touche de vermillon.', sports: 'rose' },
  nuit: { nom: 'Bleu nuit', dit: 'Bleu profond et menthe.', sports: 'rose' },
  prune: { nom: 'Prune', dit: 'Aubergine et miel.', sports: 'vert' },
  ciel: { nom: 'Ciel', dit: 'Bandeau clair, bleu franc et soleil.', sports: 'vert' },
};
export const COULEURS_SPORTS = { rose: 'Ocre et rose', vert: 'Orange et vert' };
export const MODES = { auto: 'Auto', clair: 'Clair', sombre: 'Sombre' };

/** Complète un choix lu sur l'appareil : une valeur inconnue reprend celle de départ. */
export function completer(choix) {
  const ambiance = Object.hasOwn(AMBIANCES, choix?.ambiance) ? choix.ambiance : 'machine';
  return {
    ambiance,
    sports: Object.hasOwn(COULEURS_SPORTS, choix?.sports) ? choix.sports : AMBIANCES[ambiance].sports,
    mode: Object.hasOwn(MODES, choix?.mode) ? choix.mode : 'auto',
  };
}

/** Change un choix. Une nouvelle ambiance apporte ses couleurs de sports, que l'on peut ensuite changer à part. */
export const changer = (choix, changement) => completer({
  ...choix, ...(changement.ambiance && { sports: AMBIANCES[changement.ambiance]?.sports }), ...changement,
});

let choix = null;
export function lireApparence() {
  if (!choix) {
    let garde = null;
    try {
      garde = JSON.parse(localStorage.getItem(CLE));
    } catch {
      // stockage indisponible ou illisible : les couleurs de départ
    }
    choix = completer(garde);
  }
  return choix;
}

export function choisirApparence(changement) {
  choix = changer(lireApparence(), changement);
  try {
    localStorage.setItem(CLE, JSON.stringify(choix));
  } catch {
    // Le choix vaut pour cette visite.
  }
  appliquerApparence();
}

let teinte = '';
/** Accorde la zone de l'heure, en haut du téléphone, à ce qui se trouve juste dessous : le bandeau, puis la page une fois qu'il est passé. */
export function teinterBarre() {
  const bandeau = document.querySelector('.forme, .salle');
  const haut = bandeau?.getBoundingClientRect().bottom > 12 ? bandeau : document.body;
  const { backgroundColor } = getComputedStyle(haut);
  if (backgroundColor === teinte) return;
  teinte = backgroundColor;
  const bande = document.querySelector('.bande');
  const neuve = bande.cloneNode(); // iOS garde la couleur d'un élément déjà vu : il en faut un nouveau
  neuve.style.backgroundColor = teinte;
  bande.replaceWith(neuve);
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = backgroundColor;
}

/** Pose le choix sur la page. Le même calcul, réduit, est dans index.html pour éviter un éclair de couleur au démarrage. */
function appliquerApparence() {
  const { ambiance, sports, mode } = lireApparence();
  Object.assign(document.documentElement.dataset, { ambiance, couleursSports: sports, mode });
  teinterBarre();
}

/** Applique le choix, puis suit le passage du téléphone en clair ou en sombre et les choix faits dans un autre onglet. */
export function lancerApparence() {
  appliquerApparence();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', teinterBarre);
  window.addEventListener('scroll', teinterBarre, { passive: true });
  window.addEventListener('storage', ({ key }) => {
    if (key !== CLE) return;
    choix = null;
    appliquerApparence();
  });
}
