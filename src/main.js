import './style.css';
import { afficherExercice } from './ecrans/exercice.js';

const racine = document.querySelector('#app');

async function demarrer() {
  const reponse = await fetch(`${import.meta.env.BASE_URL}exercises.json`);
  if (!reponse.ok) throw new Error(`exercises.json : ${reponse.status}`);
  const donnees = await reponse.json();
  const [programme] = donnees.programmes;
  let nettoyer = null;

  function ouvrir(index) {
    const prescription = programme.exercices[index];
    if (!prescription) return;
    nettoyer?.();
    const exercice = donnees.exercices[prescription.exercice];
    document.title = `${exercice.nom} · Muscu 3D`;
    nettoyer = afficherExercice(racine, {
      programme,
      prescription,
      exercice,
      animation: donnees.animations[exercice.animation],
      voisin: (pas) => ouvrir(index + pas),
    });
  }
  ouvrir(0);
}

demarrer().catch((erreur) => {
  console.error(erreur);
  racine.innerHTML = '<p class="panne">Les exercices n’ont pas pu être chargés. Vérifie ta connexion, puis recharge la page.</p>';
});
