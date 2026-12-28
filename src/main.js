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
  const [programme] = donnees.programmes;
  let nettoyer = null;

  async function ouvrir(index) {
    const prescription = programme.exercices[index];
    if (!prescription) return;
    const personnage = await personnageActuel();
    nettoyer?.();
    const exercice = donnees.exercices[prescription.exercice];
    document.title = `${exercice.nom} · Muscu 3D`;
    nettoyer = afficherExercice(racine, {
      programme,
      prescription,
      exercice,
      animation: donnees.animations[exercice.animation],
      personnage,
      index,
      voisin: (pas) => ouvrir(index + pas),
    });
  }
  await ouvrir(0);
}

demarrer().catch((erreur) => {
  console.error(erreur);
  racine.innerHTML = '<p class="panne">Les exercices n’ont pas pu être chargés. Vérifie ta connexion, puis recharge la page.</p>';
});
