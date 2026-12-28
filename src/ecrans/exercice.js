import { chargerPersonnage, PERSONNAGES } from '../mannequin/personnage.js';
import { monterVue, VUES } from '../scene/scene.js';
import { biper, preparerSon } from '../services/bip.js';
import { lancerMinuteur } from '../services/minuteur.js';
import { enregistrerReglage, lireReglages } from '../services/reglages.js';

const VITESSES = [0.5, 1, 1.5];
const REPOS = [60, 90];
// Espace insécable avant la ponctuation double, comme le veut l'usage français.
const typo = (texte) => texte.replace(/ ([:;!?])/g, '\u00a0$1');
const nombre = (n) => String(n).replace('.', ',');

const ICONES = {
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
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

/** Écran d'un exercice. `voisin(±1)` ouvre l'exercice précédent ou suivant. */
export function afficherExercice(racine, { programme, prescription, exercice, animation, personnage, voisin }) {
  const reglages = lireReglages();
  let repos = REPOS.includes(reglages.repos) ? reglages.repos : programme.repos;
  let faites = 0;
  let arreterRepos = null;
  let ferme = false;

  racine.innerHTML = `
    <main class="exercice">
      <section class="scene" aria-label="Démonstration animée">
        <div class="toile"></div>
        <div class="vues">${choix('vue', 'Vue', Object.entries(VUES).map(([id, v]) => [id, v.nom]), animation.cadrage.vue)}</div>
        <label class="personnages">
          <span class="invisible">Personnage</span>
          <select>${Object.entries(PERSONNAGES).map(([id, nom]) => `<option value="${id}"${id === personnage.id ? ' selected' : ''}>${nom}</option>`).join('')}</select>
        </label>
        <div class="lecture">
          <ol class="tempo">${animation.phases.map((p) => `
            <li style="flex-grow:${p.duree}"><span class="jauge"><i></i></span><b>${p.nom}</b><small>${nombre(p.duree)} s</small></li>`).join('')}
          </ol>
          <div class="commandes">
            <button type="button" class="rond" data-lecture></button>
            ${choix('vitesse', 'Vitesse', VITESSES.map((v) => [v, `${nombre(v)}×`]), 1)}
          </div>
        </div>
      </section>
      <section class="fiche">
        <header>
          <p class="programme">${programme.nom}</p>
          <h1>${exercice.nom}</h1>
          <p class="dose"><b>${prescription.series}</b> séries de <b>${prescription.repetitions}</b> répétitions</p>
        </header>
        <div class="series">
          <div class="pastilles" role="img"></div>
          <p class="etat" role="status"></p>
          <p class="chrono" role="timer" hidden></p>
          <button type="button" class="principal"></button>
          <div class="reglage"><span>Repos</span>${choix('repos', 'Durée du repos', REPOS.map((s) => [s, `${s} s`]), repos)}</div>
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

  function majSeries() {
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
        fiche.classList.add('signal');
        setTimeout(() => fiche.classList.remove('signal'), 1200);
      },
    });
    majSeries();
  }

  function surAppuiPrincipal() {
    preparerSon();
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
    const { vue: nomVue, vitesse, repos: duree } = bouton.dataset;
    if (nomVue) {
      vue.choisirVue(nomVue);
      marquer(racine, 'vue', nomVue);
    } else if (vitesse) {
      vue.lecteur.vitesse = Number(vitesse);
      marquer(racine, 'vitesse', vitesse);
    } else if (duree) {
      repos = Number(duree);
      enregistrerReglage('repos', repos);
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

  function surTouche(evenement) {
    if (evenement.metaKey || evenement.ctrlKey || evenement.altKey || evenement.target === liste) return;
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
  window.addEventListener('keydown', surTouche);
  basculerLecture(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  majSeries();

  return () => {
    ferme = true;
    arreterRepos?.();
    racine.removeEventListener('click', surClic);
    window.removeEventListener('keydown', surTouche);
    vue.detruire();
  };
}
