import { chargerPersonnage, PERSONNAGES } from '../mannequin/personnage.js';
import { miroir } from '../mannequin/miroir.js';
import { monterVue, vuesDe } from '../scene/scene.js';
import { biper, preparerSon } from '../services/bip.js';
import { garderAllume } from '../services/ecran.js';
import { dureeRelache, planifier } from '../services/maintiens.js';
import { lancerMinuteur } from '../services/minuteur.js';
import { enregistrerReglage } from '../../../socle/reglages.js';
import { echapper } from '../../../socle/texte.js';
import { resumer } from '../services/progression.js';
import { choix, choixRepos, dose, enregistrerRepos, ICONES, lireRepos, marquer, nombre, typo } from './commun.js';
import { brancherSaisie, formulaireSaisie } from './saisie.js';

const VITESSES = [0.5, 1, 1.5];
const jourCourt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });

/** Durée affichée sous une phase : celle de l'exercice pour les maintiens, que la démonstration abrège. */
function dureePhase(phase, prescription, derniere) {
  if (!prescription.duree) return phase.duree;
  return phase.maintien ? prescription.duree : derniere ? dureeRelache(prescription) : phase.duree;
}

/**
 * Écran d'un exercice. `voisin(±1)` ouvre l'exercice précédent ou suivant.
 * `seance` (mode séance) retient les séries faites, les note dans le journal et enchaîne sur l'exercice suivant.
 * `suivi` : l'exercice a déjà un historique à montrer.
 */
export function afficherExercice(racine, { programme, prescription, exercice, animation, personnage, index, seance, suivi, voisin }) {
  let repos = lireRepos(programme);
  let faites = seance?.faites ?? 0;
  let arreterRepos = null;
  let ferme = false;
  // Exercice tenu : le minuteur enchaîne les maintiens et mène le mouvement.
  const tenu = Boolean(prescription.duree);
  const versions = { G: animation, D: prescription.parCote ? miroir(animation) : animation };
  const nomCote = (c) => exercice.cotes?.[c] ?? { G: 'Gauche', D: 'Droite' }[c];
  let cote = 'G';
  let plan = planifier(prescription, seance?.cote);
  let etape = null; // 'avant' ou 'maintien' pendant que le minuteur tourne
  let arreterEtape = null;

  const dernier = index === programme.exercices.length - 1;
  racine.innerHTML = `
    <main class="exercice${seance ? ' en-seance' : ''}">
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
            <a class="retour" href="#${programme.id}">${ICONES.precedent}${seance ? 'Quitter' : echapper(programme.nom)}</a>
            <nav aria-label="Exercices du programme">
              <button type="button" data-pas="-1" aria-label="Exercice précédent"${index === 0 ? ' disabled' : ''}>${ICONES.precedent}</button>
              <span>${index + 1} sur ${programme.exercices.length}</span>
              <button type="button" data-pas="1" aria-label="${dernier && seance ? 'Bilan de la séance' : 'Exercice suivant'}"${dernier && !seance ? ' disabled' : ''}>${ICONES.suivant}</button>
            </nav>
          </div>
          ${seance ? `<div class="avancee" aria-hidden="true">${seance.finis.map((fini, i) => `<i class="${i === index ? 'ici' : fini ? 'faite' : ''}"></i>`).join('')}</div>` : ''}
          <h1 tabindex="-1">${exercice.nom}</h1>
          <p class="dose">${dose(prescription)}</p>
          ${programme.effort ? `<p class="effort">${typo(echapper(`Effort ${programme.effort}`))}</p>` : ''}
        </header>
        <div class="series${tenu ? ' tenu' : ''}">
          <div class="pastilles" role="img"></div>
          <p class="etat" role="status"></p>
          <p class="chrono" role="timer" hidden></p>
          ${seance && !tenu ? formulaireSaisie(!prescription.distance) : ''}
          <button type="button" class="principal"></button>
          ${prescription.parCote ? `<div class="reglage"><span>Côté</span>${choix('cote', 'Côté', ['G', 'D'].map((c) => [c, nomCote(c)]), cote)}</div>` : ''}
          ${tenu && !seance ? '' : choixRepos(repos)}
          ${seance?.derniere ? `<p class="derniere">Dernière fois, le ${jourCourt.format(seance.derniere.debut)}\u00a0: ${resumer(seance.derniere.series)}</p>` : ''}
          ${seance ? `<p class="apres">Ensuite\u00a0: ${seance.apres ?? 'fin de la séance'}</p>` : ''}
        </div>
        ${suivi ? `<a class="progression" href="#journal/${prescription.exercice}">Voir ma progression${ICONES.suivant}</a>` : ''}
        <div class="conseil">
          <h2>Point clé</h2>
          <p>${typo(echapper(prescription.pointCle))}</p>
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

  // Mode séance : la série à noter, ou `corrigee` quand on revient sur une série déjà faite.
  let corrigee = null;
  let affichee = null;
  const saisie = seance && !tenu && brancherSaisie(racine, () => { if (corrigee) seance.consigner(corrigee, saisie.lire()); });

  function majSaisie() {
    if (!saisie) return;
    const serie = corrigee ?? faites + 1;
    saisie.montrer(serie <= prescription.series);
    if (serie !== affichee && serie <= prescription.series) saisie.remplir(seance.relire(serie) ?? seance.proposer(serie));
    affichee = serie;
  }

  function corriger(serie) {
    corrigee = serie === corrigee ? null : serie;
    majSeries();
  }

  /** Un maintien noté par série, une fois tous ses côtés tenus. */
  function noterMaintien() {
    const { numero } = plan[faites - 1];
    const tenus = plan.slice(0, faites).filter((m) => m.numero === numero).length;
    if (tenus === (prescription.parCote ? 2 : 1)) seance?.consigner(numero, { duree: prescription.duree });
  }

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
        seance?.noter(faites, plan[0].cote);
        noterMaintien();
        if (faites < plan.length) return lancerEtape('avant');
        arreterMaintiens();
        if (seance) return seance.avancer();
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
    garderAllume(Boolean(seance)); // en séance, l'écran reste allumé d'un bout à l'autre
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

  function majPastilles(n, mot) {
    const total = prescription.series;
    const pastilles = $('.pastilles');
    pastilles.setAttribute('aria-label', `${n} ${mot}${n > 1 ? 's' : ''} sur ${total}`);
    pastilles.innerHTML = Array.from({ length: total }, (_, i) => {
      const classe = i < n ? 'faite' : i === n ? 'encours' : '';
      return saisie && i < n
        ? `<button type="button" class="${classe}" data-serie="${i + 1}" aria-pressed="${corrigee === i + 1}" aria-label="Corriger la série ${i + 1}">${i + 1}</button>`
        : `<span class="${classe}">${i + 1}</span>`;
    }).join('');
    if (saisie) pastilles.setAttribute('role', 'group');
  }

  const finExercice = seance ? (seance.apres ? 'Exercice suivant' : 'Voir le bilan') : 'Recommencer';

  function majMaintiens() {
    const maintien = plan[Math.min(faites, plan.length - 1)];
    const fini = faites >= plan.length;
    const total = prescription.series;
    majPastilles(fini ? total : maintien.numero - 1, 'maintien');
    chrono.hidden = !etape;
    fiche.classList.toggle('repos', Boolean(etape));
    const lieu = maintien.cote ? ` · ${nomCote(maintien.cote)}` : '';
    $('.etat').textContent = fini ? 'Exercice terminé'
      : etape === 'maintien' ? `Tiens la position${lieu}`
      : etape && maintien.change ? `Change de côté${lieu}`
      : etape ? `${faites === 0 ? 'Prépare-toi' : 'Relâche'}${lieu}`
      : `Maintien ${maintien.numero} sur ${total}${faites ? lieu : ''}`;
    boutonPrincipal.textContent = fini ? finExercice : etape ? 'Interrompre' : faites ? 'Reprendre' : 'Démarrer';
  }

  function majSeries() {
    if (tenu && !arreterRepos) return majMaintiens();
    const total = prescription.series;
    majPastilles(faites, tenu ? 'maintien' : 'série');
    majSaisie();
    chrono.hidden = !arreterRepos;
    fiche.classList.toggle('repos', Boolean(arreterRepos));
    if (corrigee) {
      $('.etat').textContent = `Correction de la série ${corrigee}`;
      boutonPrincipal.textContent = 'Fin de la correction';
    } else if (arreterRepos) {
      $('.etat').textContent = faites ? `Repos avant la série ${faites + 1}` : 'Repos avant cet exercice';
      boutonPrincipal.textContent = 'Passer le repos';
    } else if (faites >= total) {
      $('.etat').textContent = 'Exercice terminé';
      boutonPrincipal.textContent = finExercice;
    } else {
      $('.etat').textContent = `Série ${faites + 1} sur ${total}`;
      boutonPrincipal.textContent = 'Série terminée';
    }
  }

  function finirRepos() {
    arreterRepos?.();
    arreterRepos = null;
    majSeries();
    if (tenu) demarrerMaintiens(); // en séance, le maintien suit le repos
  }

  function demarrerRepos() {
    arreterRepos?.();
    arreterRepos = lancerMinuteur(repos, {
      surSeconde: (s) => {
        chrono.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      },
      surFin: () => {
        biper();
        signaler();
        finirRepos();
      },
    });
    majSeries();
  }

  function surAppuiPrincipal() {
    preparerSon();
    if (corrigee) return corriger(null);
    if (arreterRepos) return finirRepos();
    if (seance && faites >= (tenu ? plan.length : prescription.series)) return seance.avancer();
    if (tenu) return etape ? interrompre() : demarrerMaintiens();
    if (faites >= prescription.series) {
      faites = 0;
    } else {
      faites += 1;
      seance?.noter(faites);
      seance?.consigner(faites, saisie.lire());
      if (faites < prescription.series) return demarrerRepos();
      if (seance) return seance.avancer();
    }
    majSeries();
  }

  function surClic(evenement) {
    const bouton = evenement.target.closest('button');
    if (!bouton) return;
    // Après un clic à la souris, Espace doit rester le raccourci de pause.
    if (evenement.detail > 0) bouton.blur();
    const { vue: nomVue, vitesse, repos: duree, cote: nouveauCote, pas, serie } = bouton.dataset;
    if (pas) {
      voisin(Number(pas));
    } else if (serie) {
      corriger(Number(serie));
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
      enregistrerRepos(programme, repos);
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
    if (evenement.metaKey || evenement.ctrlKey || evenement.altKey || evenement.target.matches('select, input')) return;
    if (evenement.code === 'Space' && !evenement.target.closest?.('button, a')) {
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
  if (seance) garderAllume(true);
  if (seance?.repos) demarrerRepos();
  else majSeries();

  return () => {
    ferme = true;
    arreterRepos?.();
    arreterMaintiens();
    garderAllume(false);
    racine.removeEventListener('click', surClic);
    window.removeEventListener('keydown', surTouche);
    vue.detruire();
  };
}
