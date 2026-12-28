import './style.css';
import { afficherExercice } from './ecrans/exercice.js';
import { chargerPersonnage, PERSONNAGES } from './mannequin/personnage.js';
import { lireReglages } from './services/reglages.js';

const racine = document.querySelector('#app');

/** Personnage choisi lors de la dernière visite, Maya la première fois. */
function personnageActuel() {
  const { personnage } = lireReglages();
  return chargerPersonnage(PERSONNAGES[personnage] ? personnage : 'maya');
}

async function demarrer() {
  racine.innerHTML = '<p class="attente" role="status">Chargement…</p>';
  personnageActuel().catch(() => {}); // commence en même temps que les données
  const reponse = await fetch(`${import.meta.env.BASE_URL}exercises.json`);
  if (!reponse.ok) throw new Error(`exercises.json : ${reponse.status}`);
  const donnees = await reponse.json();
  const { programmes } = donnees;
  let nettoyer = null;

  async function ouvrir(programme, index) {
    const prescription = programme.exercices[index];
    if (!prescription) return;
    const personnage = await personnageActuel();
    nettoyer?.();
    const exercice = donnees.exercices[prescription.exercice];
    document.title = `${exercice.nom} · Muscu 3D`;
    history.replaceState(null, '', `#${programme.id}/${index + 1}`);
    nettoyer = afficherExercice(racine, {
      programmes,
      programme,
      prescription,
      exercice,
      animation: donnees.animations[exercice.animation],
      personnage,
      index,
      voisin: (pas) => ouvrir(programme, index + pas),
      choisirProgramme: (id) => ouvrir(programmes.find((p) => p.id === id), 0),
    });
  }

  /** L'adresse garde l'exercice ouvert : #seance-a/3. */
  function ouvrirAdresse() {
    const [id, numero] = location.hash.slice(1).split('/');
    const programme = programmes.find((p) => p.id === id) ?? programmes[0];
    return ouvrir(programme, programme.exercices[numero - 1] ? numero - 1 : 0);
  }
  window.addEventListener('hashchange', ouvrirAdresse);
  await ouvrirAdresse();
}

demarrer().catch((erreur) => {
  console.error(erreur);
  racine.innerHTML = '<p class="panne">Les exercices n’ont pas pu être chargés. Vérifie ta connexion, puis recharge la page.</p>';
});
