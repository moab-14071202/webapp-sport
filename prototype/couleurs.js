// Ambiances proposées. Les teintes sont dans style.css, sous [data-ambiance] et [data-couleurs-sports].
const AMBIANCES = {
  machine: { nom: 'Vert machine', dit: 'Celle que tu connais : le vert et l’orange des personnages.', present: 'orange tenue', sports: 'rose' },
  encre: { nom: 'Encre', dit: 'Noir et blanc, une touche de vermillon. La plus sobre.', present: 'vermillon', sports: 'rose' },
  nuit: { nom: 'Bleu nuit', dit: 'Bleu profond et menthe. Calme et sportive.', present: 'menthe', sports: 'rose' },
  prune: { nom: 'Prune', dit: 'Aubergine et miel. La plus chaleureuse.', present: 'miel', sports: 'vert' },
  ciel: { nom: 'Ciel', dit: 'Bandeau clair, bleu franc et soleil. La plus lumineuse.', present: 'soleil', sports: 'vert' },
};
const SPORTS_COULEURS = { rose: 'Ocre et rose', vert: 'Orange et vert' };
Object.assign(etat, { ambiance: 'machine', sports: 'rose' });

/** Petit accueil dans une ambiance donnée, pour comparer sans changer d'écran. */
const apercu = (id, mode) => `<span class="apercu" data-ambiance="${id}" data-couleurs-sports="${AMBIANCES[id].sports}" style="color-scheme:${mode}">
  <span class="ap-haut"><span class="chiffre">Tu es en forme</span><span class="ap-regles">${SIGNAUX.slice(0, 3).map(reperes).join('')}</span></span>
  <span class="ap-bas"><b class="chiffre">Seuil, 5 × 4 min</b>${silhouette(SEANCES.seuil)}<span class="ap-bouton">Voir la séance</span>
  <span class="ap-semaine">${[['velo', 50, 1], ['course', 38], ['muscu', 36], ['natation', 30], ['repos', 4], ['velo', 100], ['course', 44]].map(([s, h, f], i) => `<span><i data-sport="${s}" class="${f ? 'fait' : ''}" style="--t:${h}%"></i><em class="${i === 1 ? 'ici' : ''}">${29 + i - 1 > 31 ? i - 3 : 28 + i}</em></span>`).join('')}</span></span></span>`;

ECRANS.couleurs = () => `<div class="cadre"><div class="retour-l"><button class="lien" data-dos>${icone('precedent', 22)}Retour</button></div><h1 tabindex="-1">Couleurs</h1>
  <p class="phrase" style="margin-top:.4rem">Chaque ambiance existe en clair et en sombre. Touche celle que tu veux essayer dans tous les écrans.</p>
  ${Object.entries(AMBIANCES).map(([id, a]) => `<section class="bloc"><button class="ap-choix" data-ambiance-choix="${id}" aria-pressed="${etat.ambiance === id}"><span class="entete" style="align-items:center"><span><h2>${a.nom}</h2><span class="doux">${a.dit}</span></span><span class="ap-coche">${icone('fait', 20)}</span></span><span class="ap-duo">${apercu(id, 'light')}${apercu(id, 'dark')}</span></button></section>`).join('')}</div>`;

const essai = document.createElement('aside');
essai.id = 'essai'; essai.setAttribute('aria-label', 'Essayer d’autres couleurs');
document.body.append(essai);
function dessinerEssai() {
  essai.className = etat.essai ? 'ouvert' : '';
  essai.innerHTML = etat.essai ? `<div class="entete"><b>Couleurs</b><span style="display:flex;align-items:center;gap:.25rem"><a class="lien" href="#couleurs">Tout comparer</a><button class="rondbt" data-essai aria-label="Fermer les couleurs">${icone('bas')}</button></span></div>
    <div class="ambiances">${Object.entries(AMBIANCES).map(([id, a]) => `<button data-ambiance-choix="${id}" aria-pressed="${etat.ambiance === id}"><span class="pastille" data-ambiance="${id}"><i></i></span>${a.nom}</button>`).join('')}</div>
    <div class="entete ligne"><span>Sports</span><div class="segments">${Object.entries(SPORTS_COULEURS).map(([id, n]) => `<button data-sports-choix="${id}" aria-pressed="${etat.sports === id}">${n}</button>`).join('')}</div></div>
    <div class="entete ligne"><span>Mode</span><div class="segments">${[['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(([v, n]) => `<button data-theme-choix="${v}" aria-pressed="${etat.theme === v}">${n}</button>`).join('')}</div></div>`
    : '<button class="essai-b" data-essai><span class="gouttes"><i data-sport="natation"></i><i class="p"></i><i data-sport="course"></i></span>Couleurs</button>';
}
function colorer() {
  document.documentElement.dataset.ambiance = etat.ambiance;
  document.documentElement.dataset.couleursSports = etat.sports;
  for (const b of $$('[data-ambiance-choix]')) b.setAttribute('aria-pressed', b.dataset.ambianceChoix === etat.ambiance);
  dessinerEssai();
}
document.addEventListener('click', (ev) => {
  const d = ev.target.closest('button')?.dataset;
  if (!d) return;
  if ('essai' in d) { etat.essai = !etat.essai; dessinerEssai(); $('[data-essai]').focus(); }
  if (d.ambianceChoix) { etat.ambiance = d.ambianceChoix; etat.sports = AMBIANCES[etat.ambiance].sports; colorer(); if (location.hash === '#couleurs') avis(`${AMBIANCES[etat.ambiance].nom} : c’est appliqué partout.`); }
  if (d.sportsChoix) { etat.sports = d.sportsChoix; colorer(); }
});
colorer();
