// Navigation et gestes du prototype. Rien n'est enregistré : recharger la page remet tout à zéro.
const MENU = [['accueil', 'Accueil'], ['calendrier', 'Calendrier'], ['muscu', 'Muscu'], ['analyse', 'Analyse']];
$('#menu').innerHTML = `<span class="nom"><span class="marque"><i style="height:45%"></i><i style="height:100%"></i><i style="height:70%"></i></span>Muscu 3D</span>${MENU.map(([a, n]) => `<a href="#${a}">${icone(a)}<span>${n}</span></a>`).join('')}
  <button class="plus premier" data-forme>${icone('coeur')}Santé</button><button class="plus" data-tard>${icone('repas')}Nutrition</button><button class="plus" data-prepa>${icone('arrivee')}Objectifs</button><button class="plus" data-menu>${icone('profil')}Compte et réglages</button>`;

function afficher(surPlace = false) {
  const adresse = location.hash.slice(1) || 'accueil';
  const seance = adresse.startsWith('seance-') && SEANCES[adresse.slice(7)] ? adresse.slice(7) : null;
  const ecran = seance || ECRANS[adresse] ? adresse : 'accueil';
  if (ecran !== 'salle' && salle.minuteur) { clearInterval(salle.minuteur); salle.repos = 0; if (EXERCICES[salle.exercice]?.series <= salle.serie) { salle.exercice += 1; salle.serie = 0; } }
  for (const s of suivis.splice(0)) s.disconnect();
  document.body.classList.toggle('plein', ecran === 'salle');
  $('#ecran').innerHTML = seance ? ecranSeance(seance) : ECRANS[ecran]();
  const onglet = seance ? (SEANCES[seance].sport === 'muscu' ? 'muscu' : 'calendrier') : ecran;
  for (const a of $$('#menu a')) a.toggleAttribute('aria-current', a.hash === `#${onglet}`);
  if (ecran === 'analyse') tracerAnalyse();
  if (!surPlace) { scrollTo(0, 0); $('#ecran h1')?.focus({ preventScroll: true }); }
}

function ouvrirForme() {
  fenetre('Ta forme', `<p class="doux">Quatre signaux, comparés à tes habitudes.</p>${SIGNAUX.map((s) => `<div class="signal"><div class="tete"><b>${s.nom}</b><span class="chiffre" style="font-size:1.25rem">${s.valeur}</span></div>${reperes(s)}<p>${s.detail}</p></div>`).join('')}<p class="doux" style="font-size:.9375rem">Bande verte : ta zone habituelle. Ce sont des repères, pas un avis médical.</p>`);
}
function noterDouleur() {
  fenetre('Une douleur ?', `<p class="doux">De 0, aucune, à 10.</p><div class="dixieme">${Array.from({ length: 11 }, (_, i) => `<button data-note="${i}" aria-pressed="${etat.douleur === i}">${i}</button>`).join('')}</div>`, (d) => d.addEventListener('click', ({ target }) => {
    const n = target.closest('[data-note]')?.dataset.note; if (n === undefined) return;
    etat.douleur = Number(n); d.close(); afficher(true); avis(etat.douleur ? 'C’est noté. Dans l’app, tu précises aussi l’endroit.' : 'Aucune douleur aujourd’hui, c’est noté.');
  }));
}
function ouvrirPrepa() {
  fenetre('Ta préparation', `<div class="rangees">${BLOCS.map((b, i) => `<div class="rangee"><span class="chiffre" style="width:2rem;color:${i ? 'var(--doux)' : 'var(--present-texte)'};font-size:1.25rem">${b.semaines}</span><span class="dit"><b>${b.nom}</b><span>${b.semaines} semaines, dès le ${b.debut}${i ? '' : ` · semaine ${SEMAINE_PREPA} en cours`}</span></span></div>`).join('')}<div class="rangee">${icone('arrivee')}<span class="dit"><b>${COURSE.nom}</b><span>6 juin 2027, format ${COURSE.format}, objectif ${COURSE.objectif}</span></span></div></div>`);
}
function ouvrirMenu() {
  fenetre('Compte et réglages', `<div class="rangees">${[['coeur', 'Santé', 'data-forme'], ['repas', 'Nutrition', 'data-tard'], ['arrivee', 'Objectifs', 'data-prepa'], ['assistants', 'Mes assistants', 'data-tard'], ['exporter', 'Exporter mes données', 'data-tard']].map(([i, n, a]) => `<button class="rangee" ${a} data-fermer>${icone(i)}<span class="dit"><b>${n}</b></span>${icone('suivant', 20)}</button>`).join('')}<a class="rangee" href="#direction" data-fermer>${icone('analyse')}<span class="dit"><b>Direction artistique</b><span>Couleurs, lettres et icônes du prototype</span></span>${icone('suivant', 20)}</a></div>
    <div class="entete" style="align-items:center;margin-top:1rem"><b>Apparence</b><div class="segments">${[['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(([v, n]) => `<button data-theme-choix="${v}" aria-pressed="${etat.theme === v}">${n}</button>`).join('')}</div></div>`);
}
const themeRecu = document.documentElement.dataset.theme;

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button, a, .grand-profil');
  if (!b) return;
  const d = b.dataset, a = (n) => n in d;
  if (a('tard')) plusTard();
  if (a('menu')) ouvrirMenu();
  if (a('forme')) ouvrirForme();
  if (a('prepa')) ouvrirPrepa();
  if (a('douleur')) noterDouleur();
  if (a('rien')) { etat.douleur = 0; afficher(true); avis('Aucune douleur aujourd’hui, c’est noté.'); }
  if (a('aller')) location.hash = d.aller;
  if (a('dos')) location.hash = retour;
  if (a('themeChoix')) {
    etat.theme = d.themeChoix; const r = document.documentElement;
    if (etat.theme === 'auto') { if (themeRecu) r.dataset.theme = themeRecu; else delete r.dataset.theme; } else r.dataset.theme = etat.theme;
    for (const x of $$('[data-theme-choix]')) x.setAttribute('aria-pressed', x.dataset.themeChoix === etat.theme);
  }
  if (a('vue')) { etat.vue = d.vue; afficher(true); }
  if (a('pas') && b.classList.contains('rondbt')) { etat[etat.vue === 'mois' ? 'mois' : 'decalage'] += Number(d.pas); afficher(true); }
  if (a('jour')) { const n = [-1, 0, 1].find((x) => dansSemaine(x).includes(d.jour)); if (n === undefined) avis('Le prototype détaille seulement les semaines du 21 décembre au 10 janvier.'); else { etat.decalage = n; etat.vue = 'semaine'; afficher(true); } }
  if (a('cote')) { etat.cote = d.cote; afficher(true); }
  if (a('faite')) { etat.faites.add(d.faite); etat.cote = 'fait'; afficher(true); avis('Séance faite. Dans l’app, la montre remplit le réalisé toute seule.'); }
  if (a('effort')) avis('L’effort se note de 1 à 10, comme aujourd’hui.');
  if (a('choixSport')) { etat.sport = d.choixSport; if (['tous', 'muscu'].includes(etat.sport) && etat.mesure === 'distance') etat.mesure = 'temps'; afficher(true); }
  if (a('mesure')) { etat.mesure = d.mesure; afficher(true); }
  if (a('chiffres')) { const t = $('#chiffres'); t.hidden = !t.hidden; b.textContent = t.hidden ? 'Voir les chiffres' : 'Masquer les chiffres'; }
  if (b.classList.contains('grand-profil') || a('etape')) {
    const barre = a('etape') ? d.etape : ev.target.closest('i')?.dataset.pas; const p = $('.grand-profil');
    if (barre === undefined || !p) return;
    const deja = p.dataset.ici === barre; p.dataset.ici = deja ? '' : barre; p.classList.toggle('choisi', !deja);
    for (const i of $$('i', p)) i.classList.toggle('ici', i.dataset.pas === barre);
    const s = SEANCES[location.hash.slice(8)]; const e2 = s.programme ? EXERCICES[barre] : s.contenu[barre];
    $('#lu').textContent = deja ? 'Touche une barre pour voir l’étape' : s.programme ? `${e2.nom}, ${e2.series} séries` : `${e2.repetitions > 1 ? `${e2.repetitions} × ` : ''}${ecrire(e2.valeur, e2.unite)}, ${e2.consigne}`;
  }
  // Salle
  const n = salle.exercice;
  if (a('regle')) { const l = d.regle === 'charge' ? salle.charges : salle.reps; l[n] = Math.max(d.regle === 'charge' ? 0 : 1, l[n] + Number(d.de)); afficher(true); }
  if (a('terminee')) { salle.serie += 1; if (n === EXERCICES.length - 1 && salle.serie >= EXERCICES[n].series) { salle.exercice += 1; salle.serie = 0; afficher(); } else lancerRepos(); }
  if (a('plus30')) { salle.repos += 30; $('#temps').textContent = minutes(salle.repos); }
  if (a('passer')) finRepos();
  if (a('serieEffort')) { etat.effort = Number(d.serieEffort); for (const x of $$('[data-serie-effort]')) x.setAttribute('aria-pressed', x === b); }
  if (a('conseils')) fenetre(EXERCICES[n].nom, consignes(EXERCICES[n]));
  if (a('lecture')) { salle.lecture = !salle.lecture; afficher(true); }
  if (a('scene')) avis('Vues, vitesse et personnage restent ceux de l’app, regroupés ici.');
  if (a('quitter')) location.hash = 'seance-b1';
  if (b.getAttribute('href') === '#salle' && !EXERCICES[n]) { salle.exercice = 0; salle.serie = 0; }
});
document.addEventListener('change', ({ target }) => { if (target.id === 'periode') { etat.periode = Number(target.value); afficher(true); } });
let retour = 'calendrier';
const choisirCote = () => { etat.cote = location.hash.startsWith('#seance-') && estFaite(location.hash.slice(8)) ? 'fait' : 'prevu'; };
addEventListener('hashchange', ({ oldURL }) => {
  const avant = new URL(oldURL).hash.slice(1) || 'accueil';
  if (['accueil', 'calendrier', 'muscu', 'analyse'].includes(avant)) retour = avant;
  $('#avis').classList.remove('vu');
  choisirCote(); afficher(); });
choisirCote();
afficher();
