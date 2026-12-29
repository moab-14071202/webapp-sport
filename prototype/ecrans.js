// Accueil, calendrier, séance, analyse et direction artistique.
const embleme = (sport) => `<span class="embleme" data-sport="${sport}">${icone(sport)}</span>`;
const dansSemaine = (n) => { const l = ajouter('2026-12-28', n * 7); return Array.from({ length: 7 }, (_, i) => ajouter(l, i)); };
const duJour = (j) => Object.keys(SEANCES).filter((id) => SEANCES[id].jour === j);
const reperes = ({ place, zone }) => `<span class="reperes"><b style="left:${zone[0] * 100}%;width:${(zone[1] - zone[0]) * 100}%"></b><i style="left:${place * 100}%"></i></span>`;
const bilan = (jours) => {
  const par = {};
  for (const id of jours.flatMap(duJour)) { const s = SEANCES[id]; par[s.sport] ??= { prevu: 0, fait: 0 }; par[s.sport].prevu += s.duree; if (estFaite(id)) par[s.sport].fait += realise(id).duree; }
  const liste = ['natation', 'velo', 'course', 'muscu'].filter((s) => par[s]).map((s) => ({ sport: s, ...par[s] }));
  return { liste, prevu: liste.reduce((t, s) => t + s.prevu, 0), fait: liste.reduce((t, s) => t + s.fait, 0) };
};
const legende = (liste, faits) => `<div class="legende${faits ? ' deux' : ''}">${liste.map((s) => `<span data-sport="${s.sport}">${icone(s.sport, 18)}${faits ? `<b>${s.fait ? heures(s.fait) : '0'}</b> sur ${heures(s.prevu)}` : `${SPORTS[s.sport].nom} <b>${heures(s.prevu)}</b>`}</span>`).join('')}</div>`;

// Mêmes seuils que l'app : douleur gênante, puis forte.
const DOULEUR_GENANTE = 3, DOULEUR_FORTE = 6;
const feu = () => (etat.douleur >= DOULEUR_FORTE ? 'rouge' : etat.douleur >= DOULEUR_GENANTE ? 'orange' : 'vert');
const FEUX = {
  vert: ['Tu es en forme', 'Rien ne s’oppose à un entraînement normal.'],
  orange: ['Vas-y doucement', 'Mieux vaut une séance plus courte ou plus facile.'],
  rouge: ['Repose-toi', 'Mieux vaut du repos, ou une séance très douce.'],
};

const ECRANS = {
  accueil() {
    const jours = dansSemaine(0), b = bilan(jours), id = estFaite('seuil') ? 'b1' : 'seuil', s = SEANCES[id];
    const suite = id === 'seuil' ? 'b1' : 'nage';
    const max = 150;
    const semaines = BLOCS.reduce((t, x) => t + x.semaines, 0);
    let rang = 0;
    return `
    <section class="forme" data-feu="${feu()}"><div class="cadre">
      <div class="haut"><span>Mardi 29 décembre</span><button class="rondbt" data-menu aria-label="Mon compte et réglages">${icone('profil', 28)}</button></div>
      <div><h1 tabindex="-1">${FEUX[feu()][0]}</h1>
        <p class="dire">${FEUX[feu()][1]}</p></div>
      <div><button class="signaux" data-forme aria-label="Voir le détail de ma forme">${SIGNAUX.slice(0, 3).map((x) => `<span><span class="nom">${x.id === 'coeur' ? 'Au repos' : x.nom}</span><span class="chiffre">${x.valeur}</span>${reperes(x)}</span>`).join('')}</button>
      <div class="douleur">${etat.douleur === null ? `<span>Une douleur&nbsp;?</span><div><button class="nu" data-douleur>Oui, noter</button><button data-rien>Non, rien</button></div>`
    : `<span>${etat.douleur ? `Douleur ${etat.douleur} sur 10` : 'Aucune douleur aujourd’hui'}</span><div><button class="nu" data-douleur>Modifier</button></div>`}</div></div>
    </div></section>
    <div class="feuille"><div class="cadre duo"><div>
      <section class="bloc vedette" data-sport="${s.sport}">
        <div class="quoi">${embleme(s.sport)}<div><b>${id === 'seuil' ? 'Aujourd’hui' : 'Demain'}</b><span class="doux">${SPORTS[s.sport].nom}</span></div></div>
        <h2>${nomDe(s)}</h2><p class="doux">${[heures(s.duree), s.cible ?? '7 exercices'].join(' · ')}</p>
        ${silhouette(s)}<div class="socle"><span>${s.programme ? `${EXERCICES.reduce((t, x) => t + x.series, 0)} séries` : 'Départ'}</span><span>${heures(s.duree)}</span></div>
        <a class="principal" href="#seance-${id}">Voir la séance</a>${feu() !== 'vert' && id === 'seuil' ? '<button class="second" data-tard style="margin-top:.6rem">Alléger ou décaler</button>' : ''}
      </section>
      <section class="bloc rangees" style="padding:0.5rem 0"><a class="rangee" href="#seance-${suite}">${embleme(SEANCES[suite].sport)}<span class="dit"><b>${id === 'seuil' ? 'Demain' : 'Jeudi'}, ${nomDe(SEANCES[suite]).toLowerCase().replace('b1', 'B1')}</b><span>${SPORTS[SEANCES[suite].sport].nom} · ${heures(SEANCES[suite].duree)}</span></span>${silhouette(SEANCES[suite], 'mini')}</a></section>
    </div><div>
      <section class="bloc"><div class="titre"><h2>Ta semaine</h2><span class="doux"><b class="chiffre" style="color:var(--encre)">${heures(b.fait)}</b> sur ${heures(b.prevu)}</span></div>
        <div class="colonnes7">${jours.map((j) => { const l = duJour(j); return `<button data-aller="calendrier" class="${j === AUJOURDHUI ? 'ici' : ''}" aria-label="${dit(jourDe(j), { weekday: 'long', day: 'numeric' })} : ${l.map((x) => `${nomDe(SEANCES[x])}, ${heures(SEANCES[x].duree)}`).join(', ') || 'repos'}"><span class="pile">${l.map((x) => `<i data-sport="${SEANCES[x].sport}" class="${estFaite(x) ? 'fait' : ''}" style="--t:${SEANCES[x].duree / max * 6}rem"></i>`).join('') || '<i class="vide"></i>'}</span>${dit(jourDe(j), { weekday: 'narrow' }).toUpperCase()}</button>`; }).join('')}</div>
        ${legende(b.liste, true)}</section>
      <section class="bloc prepa"><div class="titre"><h2>${COURSE.nom}</h2><button class="lien" data-prepa>Ma préparation</button></div>
        <div class="jours"><span class="chiffre">159</span><span class="doux">jours, le 6 juin 2027<br>Objectif ${COURSE.objectif}</span></div>
        <div class="frise" role="img" aria-label="Semaine ${SEMAINE_PREPA} sur ${semaines} de ta préparation">${BLOCS.map((bl, n) => Array.from({ length: bl.semaines }, (_, i) => { rang += 1; const fait = VOLUMES_PREPA[rang - 1]; return `<i class="${n && !i ? 'debut ' : ''}${fait ? 'fait' : rang === SEMAINE_PREPA ? 'ici' : ''}" style="${fait ? `--t:${fait / 450 * 100}%` : rang === SEMAINE_PREPA ? `--t:${b.prevu / 450 * 100}%` : ''}"></i>`; }).join('')).join('')}${icone('arrivee', 20)}</div>
        <div class="etapes">${BLOCS.map((bl, n) => `<span class="${n ? '' : 'ici'}" style="flex:${bl.semaines} 1 0">${n ? '' : `Base, semaine ${SEMAINE_PREPA} sur 6`}</span>`).join('')}</div></section>
      <section class="bloc rangees" style="padding:0.5rem 0">
        <button class="rangee" data-tard>${icone('repas')}<span class="dit"><b>Noter un repas</b><span>Rien de noté aujourd’hui</span></span>${icone('suivant', 20)}</button>
        <button class="rangee" data-tard>${icone('glucides')}<span class="dit"><b>Glucides de ta sortie d’hier</b><span>Vélo, 1 h 10</span></span>${icone('plus', 20)}</button></section>
    </div></div></div>`;
  },

  calendrier() {
    const jours = dansSemaine(etat.decalage), b = bilan(jours);
    const [d, f] = [jourDe(jours[0]), jourDe(jours[6])];
    const titres = { '-1': 'Semaine passée', 0: 'Cette semaine', 1: 'Semaine prochaine' };
    const moisVu = new Date(2026, 11 + etat.mois, 1);
    const tete = etat.vue === 'semaine' ? [titres[etat.decalage], `${dit(d, { day: 'numeric', month: 'short' })} au ${dit(f, { day: 'numeric', month: 'short' })} · Base, semaine ${SEMAINE_PREPA + etat.decalage}`]
      : [dit(moisVu, { month: 'long' }).replace(/^./, (c) => c.toUpperCase()), String(moisVu.getFullYear())];
    const [min, max, ou] = etat.vue === 'semaine' ? [-1, 1, etat.decalage] : [0, 1, etat.mois];
    return `<div class="cadre"><div class="entete"><div><h1 tabindex="-1">${tete[0]}</h1><p class="doux" style="margin-top:.3rem">${tete[1]}</p></div>
      <div style="display:flex;margin-right:-.6rem"><button class="rondbt" data-pas="-1" aria-label="Avant"${ou <= min ? ' disabled style="opacity:.25"' : ''}>${icone('precedent')}</button><button class="rondbt" data-pas="1" aria-label="Après"${ou >= max ? ' disabled style="opacity:.25"' : ''}>${icone('suivant')}</button></div></div>
      <div class="entete" style="align-items:center;margin-top:1rem"><div class="segments">${['semaine', 'mois'].map((v) => `<button data-vue="${v}" aria-pressed="${etat.vue === v}">${v === 'mois' ? 'Mois' : 'Semaine'}</button>`).join('')}</div><button class="lien" data-tard>${icone('plus', 20)}Séance</button></div>
      ${etat.vue === 'mois' ? moisDe(moisVu) : `
      <div style="margin:1.1rem 0 .9rem"><div class="entete" style="align-items:baseline"><b class="chiffre" style="font-size:1.1875rem">${b.fait ? `${heures(b.fait)} sur ${heures(b.prevu)}` : `${heures(b.prevu)} prévues`}</b></div>
        <div class="barre-sports">${b.liste.map((s) => `<i data-sport="${s.sport}" style="--m:${s.prevu};--f:${Math.min(100, s.fait / s.prevu * 100)}%"></i>`).join('')}</div>${legende(b.liste)}</div>
      <ul class="jours-liste semaine">${jours.map((j) => { const l = duJour(j); const x = SEANCES[l[0]]; return `<li class="${j === AUJOURDHUI ? 'ici' : ''}">${dateDe(j)}<div>${x?.lieu ? `<p class="lieu">${icone('lieu', 16)}${x.lieu}${x.train ? `, ${icone('train', 16)}train` : ''}</p>` : ''}${l.map(ligneSeance).join('') || `<div class="libre"><span>Repos</span><button class="rondbt" data-tard aria-label="Ajouter une séance">${icone('plus', 20)}</button></div>`}</div></li>`; }).join('')}</ul>
      <div class="sem7">${jours.map((j) => { const l = duJour(j); const x = SEANCES[l[0]]; return `<div class="${j === AUJOURDHUI ? 'ici' : ''}">${dateDe(j)}${l.map((id) => { const s = SEANCES[id]; return `<a class="tuile" data-sport="${s.sport}" href="#seance-${id}">${silhouette(s, 'tuile-p')}<span class="sp">${icone(s.sport, 18)}${SPORTS[s.sport].nom}</span><b>${nomDe(s)}</b><span>${estFaite(id) ? `<span style="color:var(--lien)">${icone('fait', 17)}</span>` : ''}${resume(id)}</span></a>`; }).join('') || '<span class="doux">Repos</span>'}${x?.lieu ? `<span class="lieu">${icone('lieu', 16)}${x.lieu}, train</span>` : ''}<button class="ajout" data-tard aria-label="Ajouter une séance">${icone('plus', 20)}</button></div>`; }).join('')}</div>`}</div>`;
  },

  analyse() {
    return `<div class="cadre"><h1 tabindex="-1">Analyse</h1>
      <div class="choix-sport">${['tous', 'natation', 'velo', 'course', 'muscu'].map((s) => `<button data-sport="${s}" data-choix-sport="${s}" aria-pressed="${etat.sport === s}">${icone(s === 'tous' ? 'analyse' : s)}${s === 'tous' ? 'Tout' : SPORTS[s].nom}</button>`).join('')}</div>
      <div class="onglets-mesure">${[['temps', 'Temps'], ['distance', 'Distance'], ['charge', 'Charge']].filter(([m]) => m !== 'distance' || !['tous', 'muscu'].includes(etat.sport)).map(([m, n]) => `<button data-mesure="${m}" aria-pressed="${etat.mesure === m}">${n}</button>`).join('')}
        <select id="periode" aria-label="Période">${[[12, '12 semaines'], [26, '6 mois'], [52, '1 an']].map(([v, n]) => `<option value="${v}"${etat.periode === v ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
      <section data-sport="${etat.sport}" style="padding-bottom:1.75rem"><div class="lecture" id="lecture"></div><svg class="trace" id="suivi" role="img" aria-label="Évolution par semaine"></svg><div id="parts"></div></section>
      <div class="duo egal"><section class="bloc" data-sport="tous"><div class="titre"><h2>Fatigue et habitude</h2></div><p class="phrase" id="dit-charge"></p><svg class="trace bas" id="charge" role="img" aria-label="Charge par semaine et couloir habituel"></svg><button class="lien" data-chiffres>Voir les chiffres</button><div id="chiffres" hidden></div></section>
      <section class="bloc"><div class="titre"><h2>Intensité</h2></div><p class="phrase"><b>80&nbsp;% à allure facile.</b> C’est l’équilibre visé en endurance.</p>${zones([1300, 2850, 570, 370, 90])}</section></div>
      <section class="bloc"><div class="titre"><h2>Efficacité</h2></div><p class="phrase">À effort cardiaque égal, tu avances plus vite qu’à l’automne.</p><div class="petits">${[['course', 'Course', '+3 %'], ['velo', 'Vélo', '+5 %']].map(([s, n, v]) => `<div data-sport="${s}"><div class="tete"><span style="display:flex;gap:.5rem;align-items:center"><span style="color:var(--s)">${icone(s, 20)}</span>${n}</span><span class="chiffre" style="font-size:1.25rem">${v}</span></div><svg class="trace" style="--h:8.5rem" id="eff-${s}" role="img" aria-label="Efficacité en ${n}"></svg></div>`).join('')}</div></section>
      <section class="bloc"><div class="titre"><h2>Tests</h2><button class="lien" data-tard>${icone('plus', 20)}Test</button></div><div class="rangees">${TESTS.map((t) => `<button class="rangee" data-tard>${embleme(t.sport)}<span class="dit"><b>${t.nom}</b><span>${t.quand}</span></span>${etincelle(t.valeurs, t.sport)}<span class="droite"><span class="chiffre" style="color:var(--encre)">${t.valeur}</span><span>${t.ecart}</span></span></button>`).join('')}</div></section></div>`;
  },

  direction() {
    return `<div class="cadre"><div class="retour-l"><button class="lien" data-dos>${icone('precedent', 22)}Retour</button></div><h1 tabindex="-1">Direction artistique</h1>
      <section class="bloc"><h2>La séance est une silhouette</h2><p class="phrase" style="margin-top:.4rem">Largeur : la durée. Hauteur : l’intensité. Couleur : le sport. On la retrouve partout, on reconnaît une séance sans la lire.</p>
        <div class="rangees">${['seuil', 'longue', 'nage', 'b1'].map((id) => `<a class="rangee" href="#seance-${id}">${embleme(SEANCES[id].sport)}<span class="dit"><b>${nomDe(SEANCES[id])}</b><span>${heures(SEANCES[id].duree)}</span></span>${silhouette(SEANCES[id], 'mini')}</a>`).join('')}</div></section>
      <section class="bloc"><h2 style="margin-bottom:.9rem">Couleurs</h2><div class="nuancier"><div style="background:var(--marque);color:var(--sur-marque)">${AMBIANCES[etat.ambiance].nom}<br>la marque</div><div style="background:var(--present);color:var(--sur-present)">${AMBIANCES[etat.ambiance].present.replace(/^./, (c) => c.toUpperCase())}<br>le présent</div><div style="background:var(--creux)">Craie<br>les fonds</div><div style="background:var(--natation);color:#fff">Natation</div><div style="background:var(--velo);color:#1d1300">Vélo</div><div style="background:var(--course);color:#fff">Course</div></div><p class="doux" style="margin-top:.8rem">Trois sports, trois couleurs. La muscu reste en encre.</p></section>
      <section class="bloc"><h2 style="margin-bottom:.9rem">Lettres</h2><div class="entete" style="align-items:flex-end"><div><p class="chiffre lettre">4:15</p><p class="doux">Archivo large, titres et chiffres</p></div></div><p style="font-size:1.375rem;margin-top:1rem">Pars tranquille, garde la même allure.</p><p class="doux">Figtree, textes</p></section>
      <section class="bloc"><h2 style="margin-bottom:1.1rem">Icônes</h2><div class="icones">${['natation', 'velo', 'course', 'muscu', 'sommeil', 'coeur', 'vfc', 'charge', 'repas', 'glucides', 'arrivee', 'repos'].map((n) => icone(n, 30)).join('')}</div></section></div>`;
  },
};

const dateDe = (j) => `<div class="date">${dit(jourDe(j), { weekday: 'short' }).replace(/^./, (c) => c.toUpperCase())}<span class="chiffre">${jourDe(j).getDate()}</span></div>`;
const ligneSeance = (id) => { const s = SEANCES[id]; return `<a class="seance-l" href="#seance-${id}">${embleme(s.sport)}<span class="dit"><b>${nomDe(s)}</b><span>${estFaite(id) ? `<span class="ok" aria-label="Faite">${icone('fait', 18)}</span>` : ''}${resume(id)}</span></span>${silhouette(s, 'mini')}</a>`; };

function moisDe(mois) {
  const debut = new Date(mois); debut.setDate(1 - (debut.getDay() + 6) % 7);
  const fin = new Date(mois.getFullYear(), mois.getMonth() + 1, 0);
  const n = Math.ceil((fin - debut) / 864e5 / 7 + 0.01) * 7;
  const exemple = [[['natation', 45]], [['course', 50]], [['muscu', 50]], [['velo', 70]], [], [['velo', 140]], [['course', 60]]];
  return `<div class="mois">${'LMMJVSD'.split('').map((l) => `<span>${l}</span>`).join('')}${Array.from({ length: n }, (_, i) => {
    const d = new Date(debut); d.setDate(d.getDate() + i); const j = cle(d);
    const ids = duJour(j); const connu = j >= '2026-12-21' && j <= '2027-01-10';
    const traits = connu ? ids.map((id) => [SEANCES[id].sport, SEANCES[id].duree, estFaite(id)]) : j < '2026-12-21' ? exemple[i % 7].map(([s, m]) => [s, m * (0.75 + (i * 7 % 5) / 12), true]) : [];
    return `<button data-jour="${j}" class="${d.getMonth() !== mois.getMonth() ? 'hors ' : ''}${j === AUJOURDHUI ? 'ici' : ''}" aria-label="${dit(d, { day: 'numeric', month: 'long' })}, ${traits.map((t) => SPORTS[t[0]].nom).join(', ') || 'rien'}"><span class="n">${d.getDate()}</span><span class="traits">${traits.map(([s, m, f]) => `<i data-sport="${s}" class="${f ? 'fait' : ''}" style="--t:${Math.min(100, 18 + m / 165 * 82)}%"></i>`).join('')}</span></button>`;
  }).join('')}</div><p class="doux" style="margin:1rem 0">Un trait par séance, plus haut si elle est longue. Plein : faite. Clair : prévue.</p>`;
}

const zones = (t) => { const total = t.reduce((a, b) => a + b, 0); const noms = ['Très facile', 'Facile', 'Modérée', 'Soutenue', 'Maximale']; const c = (i) => `${28 + i * 18}%`;
  return `<div class="zones-b" aria-hidden="true">${t.map((m, i) => (m ? `<i style="--m:${m};--c:${c(i)}"></i>` : '')).join('')}</div><ul class="zones-l">${t.map((m, i) => `<li style="--c:${c(i)}"><span>Zone ${i + 1}, ${noms[i].toLowerCase()}</span><span class="doux">${heures(m)}</span><b>${nb(m / total * 100)}&nbsp;%</b></li>`).join('')}</ul>`; };

function ecranSeance(id) {
  const s = SEANCES[id], r = estFaite(id) ? realise(id) : null, detail = r?.tours, vuFait = detail && etat.cote === 'fait';
  const max = detail && Math.max(...r.tours.map((t) => (r.temps ? 1 / t[1] : t[1]))), min = detail && Math.min(...r.tours.map((t) => (r.temps ? 1 / t[1] : t[1])));
  const mesures = r ? [['Durée', heures(r.duree)], ...(r.distance ? [['Distance', nb(r.distance, 1), 'km'], [r.unite === '/km' ? 'Allure' : 'Vitesse', r.allure, r.unite], ['Cœur moyen', r.fc, 'bpm']] : [['Réalisé', r.texte]])]
    : [['Durée', heures(s.duree)], ...(s.cible ? [['Cible', s.cible]] : []), ...(s.programme ? [['Exercices', '7'], ['Séries', EXERCICES.reduce((t, x) => t + x.series, 0)]] : [])];
  return `<div class="cadre seance" data-sport="${s.sport}"><div class="retour-l"><button class="lien" data-dos>${icone('precedent', 22)}Retour</button><button class="rondbt" data-tard aria-label="Modifier la séance">${icone('modifier', 22)}</button></div>
    <div class="duo"><div><div class="rangee" style="min-height:0;padding:0">${embleme(s.sport)}<span class="dit"><b>${SPORTS[s.sport].nom}</b><span>${dit(jourDe(s.jour), { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase())}${s.lieu ? `, ${s.lieu}` : ''}</span></span>${r ? `<span class="lien" style="min-height:0">${icone('fait', 20)}Faite</span>` : ''}</div>
      <h1 tabindex="-1">${nomDe(s)}</h1>
      <dl class="mesures${mesures.length > 3 ? ' quatre' : ''}">${mesures.map(([n, v, u]) => `<div><dt>${n}</dt><dd class="chiffre">${v}${u ? `<small>${u}</small>` : ''}</dd></div>`).join('')}</dl>
      ${detail ? `<div class="segments" style="margin-top:1.4rem">${[['prevu', 'Prévu'], ['fait', 'Réalisé']].map(([v, n]) => `<button data-cote="${v}" aria-pressed="${etat.cote === v}">${n}</button>`).join('')}</div>` : ''}
      ${vuFait ? `<div class="bloc"><div class="titre"><h2>Tours</h2><span class="doux">${r.par}, ${r.temps ? 'temps' : r.unite} et bpm</span></div><ul class="tours">${r.tours.map(([n, v, fc]) => `<li><span class="doux">${n}</span><span><span class="trait" style="display:block;--l:${45 + ((r.temps ? 1 / v : v) - min) / (max - min || 1) * 55}%"></span></span><b>${r.temps ? minutes(v) : nb(v, 1)}</b><span>${fc}</span></li>`).join('')}</ul></div>`
    : `${silhouette(s, 'grand-profil')}<div class="socle"><span id="lu">${s.programme ? 'Une barre par série' : 'Touche une barre pour voir l’étape'}</span><span>${heures(s.duree)}</span></div>
      <ol class="pas-liste" style="margin-top:1rem">${s.programme ? EXERCICES.map((x, i) => `<li><button data-etape="${i}" class="rangee"><img class="vignette" src="images/${x.id}.webp" alt=""><span class="dit"><b>${x.nom}</b><span>${x.series} × ${x.reps}${x.metres ? ' m' : ''}${x.cote ? ' par côté' : ''}${x.charge ? `, ${nb(x.charge, x.charge % 1 ? 1 : 0)} kg` : ''}</span></span></button></li>`).join('')
      : s.contenu.map((p, i) => `<li><button data-etape="${i}"><span class="etape" style="--n:${p.niveau}"><span><b style="color:var(--encre)">${ecrire(p.valeur, p.unite)}</b><span>${p.consigne.replace(/^./, (c) => c.toUpperCase())}</span></span></span>${p.recup ? `<span class="etape" style="--n:1"><span><b style="color:var(--encre)">${ecrire(p.recup, p.uniteRecup)}</b><span>Récupération</span></span></span>` : ''}</button>${p.repetitions > 1 ? `<span class="fois" aria-label="${p.repetitions} fois">${icone('repeter', 18)}${p.repetitions}</span>` : ''}</li>`).join('')}</ol>`}
      ${s.note && !r ? `<p class="note">${s.note}</p>` : ''}</div>
    <div>${vuFait ? `<section class="bloc"><h2 style="margin-bottom:.9rem">Zones cardiaques</h2>${zones(r.zones)}</section>` : ''}
      <section class="bloc rangees" style="padding:.5rem 0">
        <button class="rangee" data-tard>${icone('glucides')}<span class="dit"><b>Glucides</b><span>${r ? 'Ajouter ce que tu as pris' : s.glucides ? `Vise ${s.glucides}` : 'Pas besoin sous 1 h 30'}</span></span>${icone(r ? 'plus' : 'suivant', 20)}</button>
        ${r ? `<button class="rangee" data-effort>${icone('charge')}<span class="dit"><b>Effort ressenti</b><span>${r.effort ? `${r.effort} sur 10` : 'À noter'}</span></span>${icone('suivant', 20)}</button>` : ''}
        <button class="rangee" data-tard>${icone('deplacer')}<span class="dit"><b>${r ? 'Revoir le rapprochement' : 'Déplacer'}</b><span>${r ? 'Relié à ta montre' : 'Un autre jour de la semaine'}</span></span>${icone('suivant', 20)}</button></section>
      ${r ? '' : `<div class="gestes${s.programme ? ' tenir' : ''}">${s.programme ? '<a class="principal" href="#salle">Commencer</a>' : `<button class="principal" data-faite="${id}">Marquer comme faite</button>`}</div>`}</div></div></div>`;
}

/** Courbes de l'analyse, tracées une fois l'écran en place. */
function tracerAnalyse() {
  const n = etat.periode, tous = ['natation', 'velo', 'course', 'muscu'], sports = etat.sport === 'tous' ? tous : [etat.sport];
  const lire = (sem) => sports.reduce((t, s) => t + (etat.mesure === 'temps' ? sem.sports[s] / 60 : etat.mesure === 'distance' ? sem.sports[s] / 60 * VITESSE[s] : sem.sports[s] * DURETE[s]), 0);
  const maintenant = HISTORIQUE.slice(-n), avant = HISTORIQUE.slice(-2 * n, -n);
  const [v, w] = [maintenant.map(lire), avant.map(lire)];
  const dire = (x) => (etat.mesure === 'temps' ? heures(x * 60) : etat.mesure === 'distance' ? `${nb(x, x < 20 ? 1 : 0)}\u00a0km` : nb(x));
  const somme = (l) => l.reduce((a, b) => a + b, 0);
  const semaine = (d) => { const f = new Date(d); f.setDate(f.getDate() + 6); return `${dit(d, { day: 'numeric', month: d.getMonth() === f.getMonth() ? undefined : 'short' })} au ${dit(f, { day: 'numeric', month: 'short' })}`; };
  const montrer = (i) => {
    const [a, b] = i === null ? [somme(v), somme(w)] : [v[i], w[i]]; const e = Math.round((a / b - 1) * 100);
    $('#lecture').innerHTML = `<div><span class="cle">${i === null ? { 12: '12 dernières semaines', 26: '6 derniers mois', 52: '12 derniers mois' }[n] : semaine(maintenant[i].lundi)}</span><div class="chiffre">${dire(a)}<span class="hausse ${e < 0 ? 'moins' : ''}">${e < 0 ? '−' : '+'}${Math.abs(e)}&nbsp;%</span></div></div><div class="avant"><span class="cle">Avant</span><div class="chiffre">${dire(b)}</div></div>`;
  };
  montrer(null);
  courbe($('#suivi'), { valeurs: v, avant: w, dates: maintenant.map((x) => x.lundi), unite: { temps: 'h', distance: 'km', charge: '' }[etat.mesure], surLecture: montrer });
  if (etat.sport === 'tous') {
    const par = tous.map((s) => [s, somme(maintenant.map((x) => x.sports[s] * (etat.mesure === 'charge' ? DURETE[s] : 1)))]); const plus = Math.max(...par.map((p) => p[1]));
    $('#parts').innerHTML = `<ul class="parts">${par.map(([s, m]) => `<li data-sport="${s}">${icone(s, 20)}<span>${SPORTS[s].nom}</span><span class="rail"><i style="--l:${m / plus * 100}%"></i></span><b>${etat.mesure === 'charge' ? nb(m) : heures(m)}</b></li>`).join('')}</ul>`;
  }
  const charge = HISTORIQUE.map((x) => tous.reduce((t, s) => t + x.sports[s] * DURETE[s], 0));
  const habitude = charge.map((_, i) => somme(charge.slice(Math.max(0, i - 4), i || 1)) / Math.min(4, i || 1));
  const [c, h] = [charge.slice(-n), habitude.slice(-n)]; const rapport = c.at(-1) / h.at(-1);
  const direCharge = (i) => { const q = i === null ? rapport : c[i] / h[i]; const k = i ?? n - 1; $('#dit-charge').innerHTML = `<b>${q > 1.3 ? 'Bien plus que d’habitude.' : q < 0.8 ? 'Semaine allégée.' : 'Dans tes habitudes.'}</b> ${i === null ? '' : `${semaine(maintenant[k].lundi)} : `}${nb(c[k])} de charge, pour ${nb(h[k])} d’habitude.`; };
  direCharge(null);
  courbe($('#charge'), { valeurs: c, couloir: h.map((x) => [x * 0.8, x * 1.3]), dates: maintenant.map((x) => x.lundi), surLecture: direCharge });
  $('#chiffres').innerHTML = `<table><thead><tr><th>Semaine</th><th>Charge</th><th>Habitude</th><th>Rapport</th></tr></thead><tbody>${c.map((x, i) => `<tr><th>${dit(maintenant[i].lundi, { day: 'numeric', month: 'short' })}</th><td>${nb(x)}</td><td>${nb(h[i])}</td><td>${nb(x / h[i], 2)}</td></tr>`).reverse().join('')}</tbody></table>`;
  for (const [s, base, gain] of [['course', 1.12, 0.036], ['velo', 1.31, 0.066]]) courbe($(`#eff-${s}`), { valeurs: maintenant.map((_, i) => base + gain * i / (n - 1) + 0.008 * Math.sin(i * 1.7)), dates: maintenant.map((x) => x.lundi), depuisZero: false });
}
