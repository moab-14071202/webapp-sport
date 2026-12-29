/** Écarte ce que l'app ne saurait pas montrer : un exercice absent du catalogue, un programme vide. */
export function programmesUtilisables(programmes, { exercices }) {
  return programmes.map((p) => {
    const connus = p.exercices.filter((e) => {
      if (exercices[e.exercice]) return true;
      console.warn(`${p.id} : exercice inconnu, ${e.exercice}`);
      return false;
    });
    return { ...p, vignette: exercices[p.vignette] ? p.vignette : undefined, exercices: connus };
  }).filter((p) => p.exercices.length);
}
