import { chargerPersonnage, PERSONNAGES } from '../mannequin/personnage.js';
import { miroir } from '../mannequin/miroir.js';
import { monterVue, vuesDe } from '../scene/scene.js';
import { biper, preparerSon } from '../services/bip.js';
import { garderAllume } from '../services/ecran.js';
import { dureeRelache, planifier } from '../services/maintiens.js';
import { lancerMinuteur } from '../services/minuteur.js';
import { majuscule } from '../../../socle/dates.js';
import { enregistrerReglage } from '../../../socle/reglages.js';
import { echapper } from '../../../socle/texte.js';
import { resumer } from '../services/progression.js';
import { choix, choixEffort, choixRepos, dose, enregistrerRepos, icone, ICONES, lireRepos, marquer, nombre, typo } from './commun.js';
import { brancherSaisie, formulaireSaisie } from './saisie.js';

const VITESSES = [0.5, 1, 1.5];
const PROLONGATION = 30; // s ajoutées au repos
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
  let restant = 0; // s de repos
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
    <main class="salle${seance ? ' en-seance' : ''}">
      <div class="haut">
        <a class="rondbt" href="#${programme.id}" aria-label="${seance ? 'Quitter la séance' : `Retour à ${echapper(programme.nom)}`}">${icone(seance ? 'fermer' : 'precedent')}</a>
        ${seance ? `<span class="avance" aria-hidden="true">${seance.finis.map((fini, i) => `<i class="${fini ? 'faite' : i === index ? 'ici' : ''}"></i>`).join('')}</span>` : `<span class="nom">${echapper(programme.nom)}</span>`}
        <nav aria-label="Exercices du programme">
          <button type="button" class="rondbt" data-pas="-1" aria-label="Exercice précédent"${index === 0 ? ' disabled' : ''}>${icone('precedent')}</button>
          <span class="chiffre" aria-label="Exercice ${index + 1} sur ${programme.exercices.length}">${index + 1}/${programme.exercices.length}</span>
          <button type="button" class="rondbt" data-pas="1" aria-label="${dernier && seance ? 'Bilan de la séance' : 'Exercice suivant'}"${dernier && !seance ? ' disabled' : ''}>${icone('suivant')}</button>
        </nav>
      </div>
      <section class="scene" aria-label="Démonstration animée">
        <div class="toile"></div>
        <div class="outils">
          <div class="commandes"><button type="button" class="jouer" data-lecture></button>
            ${choix('vue', 'Vue', Object.entries(vuesDe(animation)).map(([id, v]) => [id, v.nom]), animation.cadrage.vue)}</div>
          <ol class="tempo">${animation.phases.map((p, i) => `
            <li style="flex-grow:${p.duree}"><span class="jauge"><i></i></span><b>${p.nom}</b> <small>${nombre(dureePhase(p, prescription, i === animation.phases.length - 1))}\u00a0s</small></li>`).join('')}
          </ol>
        </div>
      </section>
      <section class="panneau${tenu ? ' tenu' : ''}">
        <div class="tete-panneau"><h1 tabindex="-1">${exercice.nom}</h1>
          <p class="dose">${dose(prescription)}</p></div>
        <div class="series-l"><p class="etat" role="status"></p><div class="points" role="img"></div></div>
        <p class="chrono chiffre" role="timer" hidden></p>
        <div class="rail" hidden><i></i></div>
        ${seance ? '<p class="suite" hidden></p><div class="ressenti" hidden></div>' : ''}
        ${seance && !tenu ? formulaireSaisie(!prescription.distance) : ''}
        ${prescription.parCote && tenu ? `<div class="reglage"><span>Côté</span>${choix('cote', 'Côté', ['G', 'D'].map((c) => [c, nomCote(c)]), cote)}</div>` : ''}
        <div class="aide-panneau">${seance?.derniere ? `<p class="derniere">Le ${jourCourt.format(seance.derniere.debut)}\u00a0: ${resumer(seance.derniere.series)}</p>` : '<p class="derniere"></p>'}
          <button type="button" class="lien" popovertarget="consignes">Conseils</button></div>
        <div class="gestes"><button type="button" class="second" data-prolonger hidden>+ ${PROLONGATION}\u00a0s</button><button type="button" class="principal"></button></div>
        <div class="consignes" id="consignes" popover>
          <button type="button" class="rondbt fermer" popovertarget="consignes" popovertargetaction="hide" aria-label="Fermer">${icone('fermer')}</button>
          <h2>Point clé</h2><p>${typo(echapper(prescription.pointCle))}</p>
          <h2>À éviter</h2><ul class="puces">${exercice.erreurs.map((e) => `<li>${typo(e)}</li>`).join('')}</ul>
          ${programme.effort ? `<h2>Effort</h2><p>${majuscule(typo(echapper(programme.effort)))}</p>` : ''}
          ${suivi ? `<p><a class="lien" href="#journal/${prescription.exercice}">Voir ma progression${ICONES.suivant}</a></p>` : ''}
          <h2>Réglages</h2>
          ${prescription.parCote && !tenu ? `<div class="reglage"><span>Côté montré</span>${choix('cote', 'Côté montré', ['G', 'D'].map((c) => [c, nomCote(c)]), cote)}</div>` : ''}
          ${tenu && !seance ? '' : choixRepos(repos)}
          <div class="reglage"><span>Vitesse</span>${choix('vitesse', 'Vitesse', VITESSES.map((v) => [v, `${nombre(v)}×`]), 1)}</div>
          <label class="reglage personnages"><span>Personnage</span>
            <select>${Object.entries(PERSONNAGES).map(([id, nom]) => `<option value="${id}"${id === personnage.id ? ' selected' : ''}>${nom}</option>`).join('')}</select></label>
        </div>
      </section>
    </main>`;

  const $ = (s) => racine.querySelector(s);
  const panneau = $('.panneau');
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
    saisie.montrer(serie <= prescription.series && (Boolean(corrigee) || !arreterRepos), Boolean(corrigee));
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
    boutonLecture.innerHTML = icone(enLecture ? 'pause' : 'lecture');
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
    panneau.classList.add('signal');
    setTimeout(() => panneau.classList.remove('signal'), 1200);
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

  /** Pendant un repos : ce qui vient ensuite, et l'effort de la série qui vient d'être faite. */
  function majPause() {
    const enRepos = Boolean(arreterRepos) && !corrigee;
    $('[data-prolonger]').hidden = !enRepos;
    $('.rail').hidden = !enRepos;
    if (!seance) return;
    const suite = $('.suite');
    suite.hidden = !enRepos;
    if (enRepos) suite.textContent = `Ensuite\u00a0: ${ecrireSuite()}`;
    const effort = enRepos && seance.effortRecent();
    const ressenti = $('.ressenti');
    ressenti.hidden = !effort;
    if (effort) ressenti.innerHTML = `<p>Effort de la série, sur 10</p>${choixEffort(effort.valeur)}`;
  }

  /** Ce qui vient après le repos : « série 2, 42,5 kg × 12 », ou l'exercice s'il commence. */
  function ecrireSuite() {
    const { charge, repetitions } = tenu ? {} : seance.relire(faites + 1) ?? seance.proposer(faites + 1);
    const valeurs = [charge && `${nombre(charge)}\u00a0kg`, repetitions && `${repetitions}${charge ? '' : ' rép.'}`].filter(Boolean).join(' × ');
    return `${faites ? `série ${faites + 1}` : exercice.nom}${valeurs ? `, ${valeurs}` : ''}`;
  }

  function majPastilles(n, mot) {
    const total = prescription.series;
    const pastilles = $('.points');
    pastilles.setAttribute('aria-label', `${n} ${mot}${n > 1 ? 's' : ''} sur ${total}`);
    pastilles.innerHTML = Array.from({ length: total }, (_, i) => {
      const classe = i < n ? 'faite' : i === n ? 'ici' : '';
      return saisie && i < n
        ? `<button type="button" class="${classe}" data-serie="${i + 1}" aria-pressed="${corrigee === i + 1}" aria-label="Corriger la série ${i + 1}"></button>`
        : `<i class="${classe}"></i>`;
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
    majPause();
    panneau.classList.toggle('pause', Boolean(etape));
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
    chrono.hidden = !arreterRepos || Boolean(corrigee);
    majPause();
    panneau.classList.toggle('pause', Boolean(arreterRepos) && !corrigee);
    if (corrigee) {
      $('.etat').textContent = `Correction de la série ${corrigee}`;
      boutonPrincipal.textContent = 'Fin de la correction';
    } else if (arreterRepos) {
      $('.etat').textContent = seance ? 'Repos' : `Repos avant la série ${faites + 1}`;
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

  function demarrerRepos(duree = repos) {
    arreterRepos?.();
    arreterRepos = lancerMinuteur(duree, {
      surSeconde: (s) => {
        restant = s;
        $('.rail i').style.width = `${Math.min(100, s / repos * 100)}%`;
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
      seance?.consigner(faites, { ...saisie.lire(), effort: null });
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
    const { vue: nomVue, vitesse, repos: duree, cote: nouveauCote, pas, serie, effort, prolonger } = bouton.dataset;
    if (effort) {
      const n = bouton.getAttribute('aria-pressed') === 'true' ? null : Number(effort); // une seconde touche l'efface
      if (corrigee) saisie.choisirEffort(n);
      else {
        seance.effortRecent()?.noter(n);
        majPause();
      }
    } else if (prolonger !== undefined) {
      demarrerRepos(restant + PROLONGATION);
    } else if (pas) {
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
