const PREPARATION = 5; // s
const RELACHE = 5;
const CHANGEMENT = 10; // pour passer d'un côté à l'autre quand on n'alterne pas

/** Liste les maintiens d'un exercice tenu, dans l'ordre : { cote, numero, avant }. */
export function planifier({ series, parCote, alterne, relache = RELACHE }, premier = 'G') {
  const cotes = !parCote ? [null] : premier === 'G' ? ['G', 'D'] : ['D', 'G'];
  const liste = [];
  if (alterne) {
    for (let numero = 1; numero <= series; numero++) for (const cote of cotes) liste.push({ cote, numero });
  } else {
    for (const cote of cotes) for (let numero = 1; numero <= series; numero++) liste.push({ cote, numero });
  }
  return liste.map((m, i) => {
    const change = i > 0 && liste[i - 1].cote !== m.cote;
    return { ...m, change, avant: i === 0 ? PREPARATION : change && !alterne ? CHANGEMENT : relache };
  });
}

export const dureeRelache = ({ relache = RELACHE }) => relache;
