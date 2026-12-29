// Musculation : choix de la séance, puis exécution, série par série.
const kg = (c) => (c ? `${nb(c, c % 1 ? 1 : 0)}` : '0');
const salle = { exercice: 0, serie: 0, charges: EXERCICES.map((x) => x.charge), reps: EXERCICES.map((x) => x.reps), repos: 0, minuteur: null, lecture: true };

ECRANS.muscu = () => `<div class="cadre"><h1 tabindex="-1">Muscu</h1>
  <section class="affiche"><div><p class="doux">Prévue demain</p><h2>Séance B1</h2><p class="doux">7 exercices, 50 min, effort 6 à 7 sur 10</p></div><img src="images/hack-squat-pause.webp" alt="Démonstration du hack squat"><a class="principal" href="#seance-b1">Voir la séance</a></section>
  <div class="duo"><section class="bloc"><div class="titre"><h2>Programmes</h2></div><div class="rangees">${PROGRAMMES.map((p) => (p.id === 'b1' ? `<a class="rangee" href="#seance-b1">` : '<button class="rangee" data-tard>') + `<img class="vignette" src="images/${p.image}.webp" alt=""><span class="dit"><b>${p.nom}</b><span>${p.detail}</span></span>${icone('suivant', 20)}` + (p.id === 'b1' ? '</a>' : '</button>')).join('')}</div></section>
  <section class="bloc"><div class="titre"><h2>Tes charges</h2><button class="lien" data-tard>Journal</button></div><div class="rangees">${CHARGES.map((c) => `<button class="rangee" data-tard><span class="dit"><b>${c.nom}</b><span>7 séances</span></span>${etincelle(c.valeurs)}<span class="droite" style="min-width:4.4rem"><span class="chiffre" style="color:var(--encre)">${kg(c.valeurs.at(-1))}&nbsp;kg</span><span>+${kg(c.valeurs.at(-1) - c.valeurs[0])}&nbsp;kg</span></span></button>`).join('')}</div></section></div></div>`;

const consignes = (x) => `<div class="consignes">${x.cle ? `<h2>Point clé</h2><p>${x.cle}</p><h2>À éviter</h2><ul>${x.erreurs.map((t) => `<li>${t}</li>`).join('')}</ul><h2>Rythme</h2><p class="doux">${x.tempo.map(([n, s]) => `${n} ${nb(s, 1)} s`).join(', ')}</p>` : '<p style="margin-top:1rem">Les consignes de cet exercice sont déjà dans l’app. Le prototype montre celles du hack squat.</p>'}</div>`;

ECRANS.salle = () => {
  const n = salle.exercice, x = EXERCICES[n];
  if (!x) return `<div class="fin"><span class="rond">${icone('fait', 40)}</span><h1 tabindex="-1">Séance terminée</h1><p class="doux">23 séries, 7 exercices. Bien joué.</p><a class="principal" href="#accueil" style="margin-top:1rem">Retour à l’accueil</a></div>`;
  const suivant = salle.serie >= x.series ? EXERCICES[n + 1] : null;
  const panneau = salle.repos ? `<div class="panneau pause"><p>Repos</p><div class="chiffre" id="temps" role="timer">${minutes(salle.repos)}</div><div class="rail"><i style="--l:${salle.repos / 90 * 100}%"></i></div>
      <p style="margin-bottom:1rem">Ensuite : ${suivant ? suivant.nom : `série ${salle.serie + 1}, ${kg(salle.charges[n])} kg × ${salle.reps[n]}`}</p><p class="ressenti">Effort de la série, sur 10</p><div class="efforts" role="group" aria-label="Effort de la série">${[5, 6, 7, 8, 9, 10].map((v) => `<button data-serie-effort="${v}" aria-pressed="${etat.effort === v}">${v === 5 ? '≤\u00a05' : v}</button>`).join('')}</div><div class="deux"><button data-plus30>+ 30 s</button><button data-passer>Reprendre</button></div></div>`
    : `<div class="panneau"><h1 tabindex="-1">${x.nom}</h1><div class="series-l"><span>Série ${salle.serie + 1} sur ${x.series}${x.cote ? ', par côté' : ''}</span><span class="points" aria-hidden="true">${Array.from({ length: x.series }, (_, i) => `<i class="${i < salle.serie ? 'fait' : i === salle.serie ? 'ici' : ''}"></i>`).join('')}</span></div>
      <div class="reglages">${[['charge', kg(salle.charges[n]), 'kg', 2.5], ['reps', salle.reps[n], x.metres ? 'mètres' : 'répét.', x.metres ? 5 : 1]].map(([c, v, u, p]) => `<div class="compteur"><button data-regle="${c}" data-de="${-p}" aria-label="Moins, ${u}">${icone('moins')}</button><div><div class="chiffre">${v}</div><span>${u}</span></div><button data-regle="${c}" data-de="${p}" aria-label="Plus, ${u}">${icone('plus')}</button></div>`).join('')}</div>
      <div class="series-l" style="font-size:.9375rem"><span>La dernière fois : ${x.avant}</span><button class="lien aide-b" data-conseils>Conseils</button></div>
      <button class="principal" data-terminee>Série terminée</button><div class="cote-salle">${consignes(x)}</div></div>`;
  return `<div class="salle"><div class="haut"><button class="rondbt" data-quitter aria-label="Quitter la séance">${icone('fermer')}</button><span class="avance" role="img" aria-label="Exercice ${n + 1} sur ${EXERCICES.length}">${EXERCICES.map((y, i) => `<i style="--l:${i < n ? 100 : i === n ? salle.serie / y.series * 100 : 0}%"></i>`).join('')}</span><span class="doux chiffre" style="font-size:.9375rem">${n + 1}/${EXERCICES.length}</span></div>
    <div class="scene"><img src="images/${x.id === 'hack-squat' ? (salle.lecture ? 'hack-squat-boucle' : 'hack-squat-pause') : x.id}.webp" alt="Démonstration : ${x.nom}"><div class="outils"><button data-lecture aria-label="${salle.lecture ? 'Pause' : 'Lecture'}">${icone(salle.lecture ? 'pause' : 'lecture', 20)}</button><button data-scene>Profil${icone('bas', 18)}</button></div></div>${panneau}</div>`;
};

function finRepos() {
  clearInterval(salle.minuteur); salle.repos = 0;
  if (salle.serie >= EXERCICES[salle.exercice].series) { salle.exercice += 1; salle.serie = 0; }
  afficher(true);
}
function lancerRepos() {
  salle.repos = 90; etat.effort = null; afficher(true);
  salle.minuteur = setInterval(() => {
    salle.repos -= 1;
    if (salle.repos <= 0) { finRepos(); return; }
    if ($('#temps')) { $('#temps').textContent = minutes(salle.repos); $('.pause .rail i').style.setProperty('--l', `${Math.min(100, salle.repos / 90 * 100)}%`); }
  }, 1000);
}
