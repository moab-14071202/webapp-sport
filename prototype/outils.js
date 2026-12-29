// Écriture des valeurs, silhouettes et courbes.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const nb = (n, d = 0) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const heures = (m) => (m < 60 ? `${Math.round(m)}\u00a0min` : `${Math.floor(Math.round(m) / 60)}\u00a0h${Math.round(m) % 60 ? `\u00a0${String(Math.round(m) % 60).padStart(2, '0')}` : ''}`);
const minutes = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const jourDe = (j) => new Date(`${j}T12:00:00`);
const dit = (d, o) => d.toLocaleDateString('fr-FR', o);
const cle = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ajouter = (j, n) => { const d = jourDe(j); d.setDate(d.getDate() + n); return cle(d); };
const etat = { theme: 'auto', douleur: null, faites: new Set(['velo1', 'p1', 'p2', 'p3', 'p5', 'p6']), decalage: 0, vue: 'semaine', mois: 0, sport: 'tous', mesure: 'temps', periode: 12, cote: 'prevu', effort: null };

const enMinutes = (valeur, unite, niveau) => ({ min: valeur, s: valeur / 60, m: valeur / 100 * (niveau > 4 ? 1.7 : 2), km: valeur * 5 })[unite];
const ecrire = (valeur, unite) => (unite === 's' && valeur >= 60 ? `${Math.floor(valeur / 60)}\u00a0min${valeur % 60 ? ` ${valeur % 60}` : ''}` : `${nb(valeur, valeur % 1 ? 1 : 0)}\u00a0${unite}`);

/** Barres d'une séance : [{ m: minutes, n: intensité de 1 à 5, pas: rang de l'étape }]. */
function barresDe(seance, petit) {
  if (petit) return enPetit(seance);
  if (seance.programme) return EXERCICES.flatMap((x, pas) => [...(pas ? [{ pause: true }] : []), ...Array.from({ length: x.series }, () => ({ m: 1, n: 3 + (x.reps <= 8), pas }))]);
  return seance.contenu.flatMap((p, pas) => Array.from({ length: p.repetitions }, (_, i) => [
    { m: enMinutes(p.valeur, p.unite, p.niveau), n: p.niveau, pas },
    ...(p.recup && i < p.repetitions - (pas === seance.contenu.length - 1 ? 1 : 0) ? [{ m: enMinutes(p.recup, p.uniteRecup, 1), n: 1, pas }] : []),
  ]).flat());
}
/** Version réduite : un exercice, ou une suite de répétitions très courtes, devient un seul bloc. */
function enPetit(seance) {
  if (seance.programme) return EXERCICES.map((x) => ({ m: x.series, n: 3 + (x.reps <= 8) }));
  const total = seance.contenu.reduce((t, p) => t + dureeEtape(p), 0);
  return seance.contenu.flatMap((p, pas) => (p.repetitions > 1 && enMinutes(p.valeur, p.unite, p.niveau) < total * 0.05 ? [{ m: dureeEtape(p), n: p.niveau }] : barresDe({ contenu: [p, ...(pas < seance.contenu.length - 1 ? [{ repetitions: 0 }] : [])] })));
}
const dureeEtape = (p) => p.repetitions * (enMinutes(p.valeur, p.unite, p.niveau) + (p.recup ? enMinutes(p.recup, p.uniteRecup, 1) : 0));
const silhouette = (seance, classe = '') => `<span class="profil ${classe}" data-sport="${seance.sport}" aria-hidden="true">${barresDe(seance, /mini|tuile/.test(classe)).map((b) => (b.pause ? '<i class="pause"></i>' : `<i style="--m:${b.m};--n:${b.n}" data-pas="${b.pas}"></i>`)).join('')}</span>`;

/** « 5 × 4 min » : la partie qui se répète le plus longtemps, sinon rien. */
function coeurDe({ contenu }) {
  const repetees = contenu.filter((p) => p.repetitions > 1).sort((a, b) => b.repetitions * enMinutes(b.valeur, b.unite) - a.repetitions * enMinutes(a.valeur, a.unite));
  return repetees.length ? `${repetees[0].repetitions}\u00a0×\u00a0${ecrire(repetees[0].valeur, repetees[0].unite)}` : '';
}
const nomDe = (s) => [s.type, ['Seuil', 'VMA', 'Tempo'].includes(s.type) ? coeurDe(s) : ''].filter(Boolean).join(', ');
const estFaite = (id) => etat.faites.has(id);
const realise = (id) => { const s = SEANCES[id]; return s.fait ?? (s.simple ? { duree: s.simple[0], texte: s.simple[1] } : s.apres); };
const resume = (id) => { const s = SEANCES[id]; const r = estFaite(id) && realise(id); return r ? `${heures(r.duree)} · ${r.texte ?? `${nb(r.distance, 1)}\u00a0km`}` : [heures(s.duree), coeurDe(s) && !nomDe(s).includes('×') ? coeurDe(s) : ''].filter(Boolean).join(' · '); };

const etincelle = (valeurs, sport) => {
  const [bas, haut] = [Math.min(...valeurs), Math.max(...valeurs)];
  const p = valeurs.map((v, i) => [i / (valeurs.length - 1) * 82 + 3, 28 - (v - bas) / (haut - bas || 1) * 24]);
  return `<svg class="etincelle" viewBox="0 0 88 32"${sport ? ` data-sport="${sport}"` : ''} aria-hidden="true"><path d="M${p.map((q) => q.join(' ')).join('L')}"/><circle cx="${p.at(-1)[0]}" cy="${p.at(-1)[1]}" r="3.5"/></svg>`;
};

const suivis = [];
/** Courbe à lire au doigt. `valeurs` : série ; `avant` : même période d'avant ; `couloir` : [[bas, haut]] ; `surLecture(rang)` : null quand le doigt part. */
function courbe(svg, { valeurs, avant, couloir, dates, unite, surLecture, depuisZero = true }) {
  let choisi = null;
  const dessiner = () => {
    const [L, H] = [svg.clientWidth, svg.clientHeight];
    if (!L) return;
    const tout = [...valeurs, ...(avant ?? []), ...(couloir ?? []).flat()];
    const pas = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((p) => (Math.max(...tout) - (depuisZero ? 0 : Math.min(...tout))) / p <= 3.6) ?? 1000;
    const bas = depuisZero ? 0 : Math.floor(Math.min(...tout) / pas) * pas;
    const haut = Math.ceil(Math.max(...tout) / pas) * pas;
    const marge = 46;
    const x = (i) => 6 + i / (valeurs.length - 1) * (L - marge - 12);
    const y = (v) => 10 + (1 - (v - bas) / (haut - bas)) * (H - 38);
    const trait = (serie) => `M${serie.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}`;
    const lignes = Array.from({ length: Math.round((haut - bas) / pas) + 1 }, (_, i) => bas + i * pas);
    let dernier = -99;
    const mois = dates.map((d, i) => [d, i]).filter(([d, i]) => (i === 0 || d.getMonth() !== dates[i - 1].getMonth()) && (x(i) - dernier > 44) && x(i) < L - marge - 14 && (dernier = x(i)));
    const i = choisi ?? valeurs.length - 1;
    svg.innerHTML = `${lignes.map((v) => `<line class="grille" x1="0" x2="${L - marge}" y1="${y(v)}" y2="${y(v)}"/><text x="${L}" y="${y(v) + 4}" text-anchor="end">${nb(v, pas < 0.1 ? 2 : pas < 1 ? 1 : 0)}${v === haut && unite ? ` ${unite}` : ''}</text>`).join('')}
      ${mois.map(([d, n]) => `<text x="${x(n)}" y="${H - 4}">${dit(d, { month: 'short' })}</text>`).join('')}
      ${couloir ? `<path class="couloir" d="${trait(couloir.map((c) => c[1]))}L${couloir.map((c, n) => `${x(n).toFixed(1)} ${y(c[0]).toFixed(1)}`).reverse().join('L')}Z"/>` : ''}
      ${avant ? `<path class="ancienne" d="${trait(avant)}"/>` : ''}
      ${couloir ? '' : `<path class="aire" d="${trait(valeurs)}L${x(valeurs.length - 1)} ${y(bas)}L${x(0)} ${y(bas)}Z"/>`}
      <path class="serie" d="${trait(valeurs)}"/>
      ${choisi === null ? '' : `<line class="curseur" x1="${x(i)}" x2="${x(i)}" y1="4" y2="${H - 26}"/>`}<circle cx="${x(i)}" cy="${y(valeurs[i])}" r="5.5"/>`;
  };
  const lire = (ev) => {
    const r = svg.getBoundingClientRect();
    choisi = Math.max(0, Math.min(valeurs.length - 1, Math.round((ev.clientX - r.left - 6) / (r.width - 58) * (valeurs.length - 1))));
    dessiner(); surLecture?.(choisi);
  };
  svg.onpointermove = lire; svg.onpointerdown = lire;
  svg.onpointerleave = () => { choisi = null; dessiner(); surLecture?.(null); };
  const suivi = new ResizeObserver(dessiner);
  suivi.observe(svg); suivis.push(suivi);
}

let minuterie;
function avis(texte) { $('#avis').textContent = texte; $('#avis').classList.add('vu'); clearTimeout(minuterie); minuterie = setTimeout(() => $('#avis').classList.remove('vu'), 3200); }
const plusTard = () => avis('Cet écran existe déjà dans l’app. Il prendra ce style après ta validation.');
function fenetre(titre, corps, brancher) {
  const d = document.createElement('dialog');
  d.setAttribute('aria-label', titre);
  d.innerHTML = `<div class="dedans"><div class="entete"><h2>${titre}</h2><button class="rondbt" data-fermer aria-label="Fermer">${icone('fermer')}</button></div>${corps}</div>`;
  document.body.append(d);
  d.addEventListener('click', (ev) => { if (ev.target === d || ev.target.closest('[data-fermer]')) d.close(); });
  d.addEventListener('close', () => d.remove());
  brancher?.(d); d.showModal();
}
