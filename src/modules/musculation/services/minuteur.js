/**
 * Compte à rebours fondé sur l'heure réelle : il reste juste même si
 * l'onglet passe en arrière-plan. Renvoie une fonction d'arrêt.
 */
export function lancerMinuteur(secondes, { surSeconde, surFin }) {
  const fin = Date.now() + secondes * 1000;
  let affiche = null;
  const battre = () => {
    const restant = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
    if (restant !== affiche) {
      affiche = restant;
      surSeconde(restant);
    }
    if (restant === 0) {
      clearInterval(horloge);
      surFin();
    }
  };
  const horloge = setInterval(battre, 100);
  battre();
  return () => clearInterval(horloge);
}
