import { chargerPersonnage, PERSONNAGES } from '../mannequin/personnage.js';
import { miroir } from '../mannequin/miroir.js';
import { monterVue, vuesDe } from '../scene/scene.js';
import { biper, preparerSon } from '../services/bip.js';
import { garderAllume } from '../services/ecran.js';
import { dureeRelache, planifier } from '../services/maintiens.js';
import { lancerMinuteur } from '../services/minuteur.js';
import { enregistrerReglage, lireReglages } from '../services/reglages.js';

const VITESSES = [0.5, 1, 1.5];
const REPOS = [60, 90];
// Espace insécable avant la ponctuation double, comme le veut l'usage français.
const typo = (texte) => texte.replace(/ ([:;!?])/g, '\u00a0$1').replace(/(\d) (?=(à \d|cm\b|s\b|m\b))/g, '$1\u00a0').replace(/à (?=\d)/g, 'à\u00a0');
const nombre = (n) => String(n).replace('.', ',');

const ICONES = {
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
  precedent: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 4.5 8 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
  suivant: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 4.5 16 12l-7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
  lecture: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4.8v14.4L19.5 12z"/></svg>',
};

function choix(nom, legende, options, actif) {
  return `<div class="choix" role="group" aria-label="${legende}">${options
    .map(([valeur, texte]) => `<button type="button" data-${nom}="${valeur}" aria-pressed="${valeur === actif}">${texte}</button>`)
    .join('')}</div>`;
}

function marquer(racine, nom, valeur) {
  for (const b of racine.querySelectorAll(`[data-${nom}]`)) {
    b.setAttribute('aria-pressed', String(b.dataset[nom] === String(valeur)));
  }
}

function dose({ series, repetitions, duree, distance, parCote }) {
  const cote = parCote ? ' par côté' : '';
  if (distance) return `<b>${series}</b> trajets de <b>${distance}</b> mètres`;
  return duree
    ? `<b>${series}</b> maintiens de <b>${duree}</b> secondes${cote}`
    : `<b>${series}</b> séries de <b>${repetitions}</b> répétitions${cote}`;
}

/** Durée affichée sous une phase : celle de l'exercice pour les maintiens, que la démonstration abrège. */
function dureePhase(phase, prescription, derniere) {
  if (!prescription.duree) return phase.duree;
  return phase.maintien ? prescription.duree : derniere ? dureeRelache(prescription) : phase.duree;
}

/** Écran d'un exercice. `voisin(±1)` ouvre l'exercice précédent ou suivant. */
export function afficherExercice(racine, { programmes, programme, prescription, exercice, animation, personnage, index, voisin, choisirProgramme }) {
  const reglages = lireReglages();
  const cleRepos = `repos-${programme.id}`; // chaque séance garde son propre repos
  let repos = REPOS.includes(reglages[cleRepos]) ? reglages[cleRepos] : programme.repos;
  let faites = 0;
  let arreterRepos = null;
  let ferme = false;
  // Exercice tenu : le minuteur enchaîne les maintiens et mène le mouvement.
  const tenu = Boolean(prescription.duree);
  const versions = { G: animation, D: prescription.parCote ? miroir(animation) : animation };
  const nomCote = (c) => exercice.cotes?.[c] ?? { G: 'Gauche', D: 'Droite' }[c];
  let cote = 'G';
  let plan = planifier(prescription);
  let etape = null; // 'avant' ou 'maintien' pendant que le minuteur tourne
  let arreterEtape = null;

  racine.innerHTML = `
    <main class="exercice">
      <section class="scene" aria-label="Démonstration animée">
        <div class="toile"></div>
        <div class="vues">${choix('vue', 'Vue', Object.entries(vuesDe(animation)).map(([id, v]) => [id, v.nom]), animation.cadrage.vue)}</div>
        <label class="personnages">
          <span class="invisible">Personnage</span>
          <select>${Object.entries(PERSONNAGES).map(([id, nom]) => `<option value="${id}"${id === personnage.id ? ' selected' : ''}>${nom}</option>`).join('')}</select>
        </label>
        <div class="lecture">
          <ol class="tempo">${animation.phases.map((p, i) => `
            <li style="flex-grow:${p.duree}"><span class="jauge"><i></i></span><b>${p.nom}</b><small>${nombre(dureePhase(p, prescription, i === animation.phases.length - 1))} s</small></li>`).join('')}
          </ol>
          <div class="commandes">
            <button type="button" class="rond" data-lecture></button>
            ${choix('vitesse', 'Vitesse', VITESSES.map((v) => [v, `${nombre(v)}×`]), 1)}
          </div>
        </div>
      </section>
      <section class="fiche">
        <header>
          <div class="fil">
            <label class="programme">
              <span class="invisible">Programme</span>
              <select>${programmes.map((p) => `<option value="${p.id}"${p === programme ? ' selected' : ''}>${p.nom}</option>`).join('')}</select>
            </label>
            <nav aria-label="Exercices du programme">
              <button type="button" data-pas="-1" aria-label="Exercice précédent"${index === 0 ? ' disabled' : ''}>${ICONES.precedent}</button>
              <span>${index + 1} sur ${programme.exercices.length}</span>
              <button type="button" data-pas="1" aria-label="Exercice suivant"${index === programme.exercices.length - 1 ? ' disabled' : ''}>${ICONES.suivant}</button>
            </nav>
          </div>
          <h1>${exercice.nom}</h1>
          <p class="dose">${dose(prescription)}</p>
          ${programme.effort ? `<p class="effort">Effort ${programme.effort}</p>` : ''}
        </header>
        <div class="series${tenu ? ' tenu' : ''}">
          <div class="pastilles" role="img"></div>
          <p class="etat" role="status"></p>
          <p class="chrono" role="timer" hidden></p>
          <button type="button" class="principal"></button>
          ${prescription.parCote ? `<div class="reglage"><span>Côté</span>${choix('cote', 'Côté', ['G', 'D'].map((c) => [c, nomCote(c)]), cote)}</div>` : ''}
          ${tenu ? '' : `<div class="reglage"><span>Repos</span>${choix('repos', 'Durée du repos', REPOS.map((s) => [s, `${s} s`]), repos)}</div>`}
        </div>
        <div class="conseil">
          <h2>Point clé</h2>
          <p>${typo(prescription.pointCle)}</p>
        </div>
        <div class="erreurs">
          <h2>Erreurs fréquentes</h2>
          <ul>${exercice.erreurs.map((e) => `<li>${typo(e)}</li>`).join('')}</ul>
        </div>
      </section>
    </main>`;

  const $ = (s) => racine.querySelector(s);
  const fiche = $('.fiche');
  const boutonLecture = $('[data-lecture]');
  const boutonPrincipal = $('.principal');
  const chrono = $('.chrono');
  const etapes = [...racine.querySelectorAll('.tempo li')];
  const jauges = etapes.map((e) => e.querySelector('i'));

  const vue = monterVue($('.toile'), animation, personnage, {
    surRotationManuelle: () => marquer(racine, 'vue', null),
    surImage: ({ indexPhase, progression }) => {
      jauges.forEach((jauge, i) => {
        const plein = i < indexPhase ? 1 : i === indexPhase ? progression : 0;
        jauge.style.transform = `scaleX(${plein})`;
        etapes[i].classList.toggle('active', i === indexPhase);
      });
    },
  });

  function basculerLecture(enLecture = !vue.lecteur.enLecture) {
    if (etape && !enLecture) interrompre();
    vue.lecteur.enLecture = enLecture;
    boutonLecture.innerHTML = enLecture ? ICONES.pause : ICONES.lecture;
    boutonLecture.setAttribute('aria-label', enLecture ? 'Pause' : 'Lecture');
  }

  const liste = $('.personnages select');
  let demande = personnage.id;
  async function choisirPersonnage(id) {
    const precedent = demande;
    demande = id;
    $('.personnages').setAttribute('aria-busy', 'true');
    try {
      const suivant = await chargerPersonnage(id);
      if (demande !== id || ferme) return; // un autre choix a été fait entre-temps
      vue.changerPersonnage(suivant);
      enregistrerReglage('personnage', id);
    } catch {
      if (demande === id) {
        demande = precedent;
        liste.value = precedent;
      }
    }
    $('.personnages')?.removeAttribute('aria-busy');
  }

  function choisirCote(nouveau) {
    if (!nouveau || nouveau === cote) return;
    cote = nouveau;
    vue.changerAnimation(versions[cote]);
    marquer(racine, 'cote', cote);
  }

  function signaler() {
    fiche.classList.add('signal');
    setTimeout(() => fiche.classList.remove('signal'), 1200);
  }

  /** Ce qui précède un maintien (préparation, relâche ou changement de côté), puis le maintien. */
  function lancerEtape(genre) {
    const maintien = plan[faites];
    const duree = genre === 'maintien' ? prescription.duree : maintien.avant;
    const debut = Date.now();
    etape = genre;
    vue.lecteur.consigne = {
      tenir: genre === 'maintien',
      get part() { return Math.min(1, (Date.now() - debut) / (duree * 1000)); },
    };
    const elan = Math.ceil(animation.phases[0].duree); // temps pour prendre la position
    arreterEtape = lancerMinuteur(duree, {
      surSeconde: (s) => {
        chrono.textContent = s;
        if (genre === 'maintien') return;
        if (s <= Math.floor(duree * 0.6)) choisirCote(maintien.cote);
        if (s <= elan) vue.lecteur.consigne.tenir = true;
      },
      surFin: () => {
        if (genre !== 'maintien') {
          biper('debut');
          return lancerEtape('maintien');
        }
        biper();
        signaler();
        faites += 1;
        if (faites < plan.length) return lancerEtape('avant');
        arreterMaintiens();
        majSeries();
      },
    });
    majSeries();
  }

  function arreterMaintiens() {
    arreterEtape?.();
    arreterEtape = null;
    etape = null;
    vue.lecteur.consigne = null;
    garderAllume(false);
  }

  function interrompre() {
    arreterMaintiens();
    majSeries();
  }

  function demarrerMaintiens() {
    if (faites >= plan.length) faites = 0;
    if (faites === 0) plan = planifier(prescription, cote);
    // Après une interruption, on reprend toujours par quelques secondes de préparation.
    choisirCote(plan[faites].cote);
    garderAllume(true);
    basculerLecture(true);
    lancerEtape('avant');
  }

  function majMaintiens() {
    const maintien = plan[Math.min(faites, plan.length - 1)];
    const fini = faites >= plan.length;
    const total = prescription.series;
    const n = fini ? total : maintien.numero - 1;
    const pastilles = $('.pastilles');
    pastilles.setAttribute('aria-label', `${n} maintien${n > 1 ? 's' : ''} sur ${total}`);
    pastilles.innerHTML = Array.from({ length: total }, (_, i) =>
      `<span class="${i < n ? 'faite' : i === n ? 'encours' : ''}">${i + 1}</span>`).join('');
    chrono.hidden = !etape;
    fiche.classList.toggle('repos', Boolean(etape));
    const lieu = maintien.cote ? ` · ${nomCote(maintien.cote)}` : '';
    $('.etat').textContent = fini ? 'Exercice terminé'
      : etape === 'maintien' ? `Tiens la position${lieu}`
      : etape && maintien.change ? `Change de côté${lieu}`
      : etape ? `${faites === 0 ? 'Prépare-toi' : 'Relâche'}${lieu}`
      : `Maintien ${maintien.numero} sur ${total}${faites ? lieu : ''}`;
    boutonPrincipal.textContent = fini ? 'Recommencer' : etape ? 'Interrompre' : faites ? 'Reprendre' : 'Démarrer';
  }

  function majSeries() {
    if (tenu) return majMaintiens();
    const total = prescription.series;
    const pastilles = $('.pastilles');
    pastilles.setAttribute('aria-label', `${faites} série${faites > 1 ? 's' : ''} sur ${total}`);
    pastilles.innerHTML = Array.from({ length: total }, (_, i) =>
      `<span class="${i < faites ? 'faite' : i === faites ? 'encours' : ''}">${i + 1}</span>`).join('');
    chrono.hidden = !arreterRepos;
    fiche.classList.toggle('repos', Boolean(arreterRepos));
    if (arreterRepos) {
      $('.etat').textContent = `Repos avant la série ${faites + 1}`;
      boutonPrincipal.textContent = 'Passer le repos';
    } else if (faites >= total) {
      $('.etat').textContent = 'Exercice terminé';
      boutonPrincipal.textContent = 'Recommencer';
    } else {
      $('.etat').textContent = `Série ${faites + 1} sur ${total}`;
      boutonPrincipal.textContent = 'Série terminée';
    }
  }

  function finirRepos() {
    arreterRepos?.();
    arreterRepos = null;
    majSeries();
  }

  function demarrerRepos() {
    arreterRepos?.();
    arreterRepos = lancerMinuteur(repos, {
      surSeconde: (s) => {
        chrono.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      },
      surFin: () => {
        finirRepos();
        biper();
        signaler();
      },
    });
    majSeries();
  }

  function surAppuiPrincipal() {
    preparerSon();
    if (tenu) return etape ? interrompre() : demarrerMaintiens();
    if (arreterRepos) return finirRepos();
    if (faites >= prescription.series) {
      faites = 0;
    } else {
      faites += 1;
      if (faites < prescription.series) return demarrerRepos();
    }
    majSeries();
  }

  function surClic(evenement) {
    const bouton = evenement.target.closest('button');
    if (!bouton) return;
    // Après un clic à la souris, Espace doit rester le raccourci de pause.
    if (evenement.detail > 0) bouton.blur();
    const { vue: nomVue, vitesse, repos: duree, cote: nouveauCote, pas } = bouton.dataset;
    if (pas) {
      voisin(Number(pas));
    } else if (nouveauCote) {
      if (etape) interrompre();
      choisirCote(nouveauCote);
    } else if (nomVue) {
      vue.choisirVue(nomVue);
      marquer(racine, 'vue', nomVue);
    } else if (vitesse) {
      vue.lecteur.vitesse = Number(vitesse);
      marquer(racine, 'vitesse', vitesse);
    } else if (duree) {
      repos = Number(duree);
      enregistrerReglage(cleRepos, repos);
      marquer(racine, 'repos', repos);
      if (arreterRepos) demarrerRepos();
    } else if (bouton === boutonLecture) {
      basculerLecture();
    } else if (bouton === boutonPrincipal) {
      surAppuiPrincipal();
    }
  }

  function surChoix() {
    choisirPersonnage(liste.value);
    liste.blur(); // rend Espace et les flèches à l'animation
  }

  const listeProgrammes = $('.programme select');
  const surProgramme = () => choisirProgramme(listeProgrammes.value);

  function surTouche(evenement) {
    if (evenement.metaKey || evenement.ctrlKey || evenement.altKey || evenement.target.tagName === 'SELECT') return;
    if (evenement.code === 'Space' && !evenement.target.closest?.('button')) {
      evenement.preventDefault();
      if (!evenement.repeat) basculerLecture();
    } else if (evenement.key === 'ArrowLeft') {
      voisin(-1);
    } else if (evenement.key === 'ArrowRight') {
      voisin(1);
    }
  }

  racine.addEventListener('click', surClic);
  liste.addEventListener('change', surChoix);
  listeProgrammes.addEventListener('change', surProgramme);
  window.addEventListener('keydown', surTouche);
  basculerLecture(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  majSeries();

  return () => {
    ferme = true;
    arreterRepos?.();
    arreterMaintiens();
    racine.removeEventListener('click', surClic);
    window.removeEventListener('keydown', surTouche);
    vue.detruire();
  };
}
