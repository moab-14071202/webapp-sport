import { AMBIANCES, choisirApparence, COULEURS_SPORTS, lireApparence, MODES } from './socle/apparence.js';
import { brancherCompte, panneauCompte } from './socle/compte.js';
import { choix, embleme, rangee, reperes, retourTelephone, silhouette } from './socle/dessin.js';
import { reserveComplete } from './socle/horsligne.js';
import { icone, ICONES } from './socle/icones.js';
import { ENTRAINEMENT, SPORTS } from './socle/sports.js';

const EXEMPLE = {
  sport: 'course', type: 'Seuil', contenu: [
    { repetitions: 1, valeur: 15, unite: 'min', consigne: 'facile' }, { repetitions: 4, valeur: 5, unite: 'min', consigne: 'seuil', recup: 2, uniteRecup: 'min' }, { repetitions: 1, valeur: 10, unite: 'min', consigne: 'facile' },
  ],
};
const REGLES = [{ place: 0.62, zone: [0.4, 0.95] }, { place: 0.36, zone: [0.27, 0.86] }, { place: 0.4, zone: [0.2, 0.6] }];
const SEMAINE = [['velo', 50, true], ['course', 38], ['muscu', 36], ['natation', 30], ['repos', 4], ['velo', 100], ['course', 44]];
const PAGES = [['sante', 'Santé', 'Sommeil, VFC, poids, douleurs', 'coeur'], ['nutrition', 'Nutrition', 'Repas et glucides', 'repas'], ['objectifs', 'Objectifs', 'Courses et blocs d’entraînement', 'objectifs'], ['assistants', 'Mes assistants', 'Ceux qui lisent tes données', 'assistants']];

/** Petit accueil dans l'ambiance choisie. `mode` : clair ou sombre. */
const apercu = ({ ambiance, sports }, mode) => `
  <div class="apercu ${mode}" data-ambiance="${ambiance}" data-couleurs-sports="${sports}">
    <div class="ap-haut"><span class="chiffre">Tu es en forme</span><span class="ap-regles">${REGLES.map(reperes).join('')}</span></div>
    <div class="ap-bas"><b class="chiffre">Seuil, 4 × 5 min</b>${silhouette(EXEMPLE)}<span class="ap-bouton">Voir la séance</span>
      <span class="ap-semaine">${SEMAINE.map(([sport, h, fait], i) => `<span><i data-sport="${sport}"${fait ? ' class="fait"' : ''} style="--t:${h}%"></i><em${i === 1 ? ' class="ici"' : ''}>${'LMMJVSD'[i]}</em></span>`).join('')}</span></div>
  </div>`;

/** Compte et réglages : apparence, autres pages, données et déconnexion. */
export function afficherReglages(racine) {
  /** Marque les choix et redessine l'aperçu, sans perdre le bouton touché. */
  function montrerChoix() {
    const a = lireApparence();
    for (const nom of ['ambiance', 'sports', 'mode']) {
      for (const b of racine.querySelectorAll(`button[data-${nom}]`)) b.setAttribute('aria-pressed', b.dataset[nom] === a[nom]);
    }
    racine.querySelector('.ambiance-dite').innerHTML = `<b>${AMBIANCES[a.ambiance].nom}.</b> ${AMBIANCES[a.ambiance].dit}`;
    racine.querySelector('.ap-duo').innerHTML = apercu(a, 'clair') + apercu(a, 'sombre');
  }

  const a = lireApparence();
  racine.innerHTML = `
    <main class="page etroite reglages">
      ${retourTelephone('#', 'Accueil')}
      <h1 tabindex="-1">Compte et réglages</h1>
      <section class="bloc rangees">${PAGES.map(([adresse, titre, detail, dessin]) => rangee({ tete: icone(dessin), titre, detail, href: `#${adresse}` })).join('')}</section>
      <section class="bloc apparence"><div class="titre"><h2>Couleurs</h2></div>
        <div class="ambiances" role="group" aria-label="Ambiance">${Object.entries(AMBIANCES).map(([id, { nom }]) => `
          <button type="button" data-ambiance="${id}" aria-pressed="${a.ambiance === id}"><span class="goutte"><i></i></span><span>${nom}</span></button>`).join('')}</div>
        <p class="phrase ambiance-dite" role="status"></p>
        <div class="ap-duo" aria-hidden="true"></div>
        <div class="reglage"><span>Affichage</span>${choix('mode', 'Affichage', Object.entries(MODES), a.mode)}</div>
        <div class="reglage"><span>Sports</span>${choix('sports', 'Couleurs des sports', Object.entries(COULEURS_SPORTS), a.sports)}</div>
        <p class="exemples">${ENTRAINEMENT.map((s) => `<span data-sport="${s}">${embleme(s)}${SPORTS[s].nom}</span>`).join('')}</p>
        <p class="aide">Ces choix restent sur cet appareil\u00a0: tu peux en prendre d’autres sur ton ordinateur.</p>
      </section>
      ${panneauCompte()}
      <p class="aide reserve" hidden>${ICONES.synchro}Tout est enregistré sur cet appareil\u00a0: l’app marche sans réseau.</p>
    </main>`;
  montrerChoix();
  reserveComplete().then(() => { racine.querySelector('.reserve')?.removeAttribute('hidden'); });

  function surClic({ target }) {
    const { ambiance, sports, mode } = target.closest('.apparence button')?.dataset ?? {};
    if (!ambiance && !sports && !mode) return;
    choisirApparence({ ...(ambiance && { ambiance }), ...(sports && { sports }), ...(mode && { mode }) });
    montrerChoix();
  }
  racine.addEventListener('click', surClic);
  const arreterCompte = brancherCompte(racine);
  return () => {
    racine.removeEventListener('click', surClic);
    arreterCompte();
  };
}
