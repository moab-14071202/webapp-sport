/** Appelle `dessiner` une seule fois après chaque groupe de modifications des collections. Renvoie une fonction d'arrêt. */
export function quandModifie(collections, dessiner) {
  let prevu = false;
  let arrete = false;
  const prevoir = () => {
    if (prevu) return;
    prevu = true;
    queueMicrotask(() => {
      prevu = false;
      if (!arrete) dessiner();
    });
  };
  const arrets = collections.map((c) => c.surModification(prevoir));
  return () => {
    arrete = true;
    for (const arreter of arrets) arreter();
  };
}
