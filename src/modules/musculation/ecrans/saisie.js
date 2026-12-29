import { nombre } from './commun.js';

const PAS = 2.5; // kg
const CHARGE_MAX = 999;

/** Nombre écrit à la française, ou null. */
export function lireNombre(texte, max, decimales) {
  const n = Number(texte.trim().replace(',', '.'));
  if (!texte.trim() || !Number.isFinite(n) || n < 0) return null;
  return Math.min(max, Number(n.toFixed(decimales)));
}

export const formulaireSaisie = (avecRepetitions) => `
  <div class="saisie${avecRepetitions ? '' : ' sans-repetitions'}" role="group" aria-label="Série à noter">
    <div><label for="saisie-charge">Charge (kg)</label>
      <span class="pas">
        <button type="button" data-ajout="-1" aria-label="Moins ${nombre(PAS)} kg">−</button>
        <input id="saisie-charge" inputmode="decimal" autocomplete="off" placeholder="0" />
        <button type="button" data-ajout="1" aria-label="Plus ${nombre(PAS)} kg">+</button>
      </span></div>
    ${avecRepetitions ? '<div><label for="saisie-repetitions">Répét.</label><input id="saisie-repetitions" inputmode="numeric" autocomplete="off" /></div>' : ''}
    <div><label for="saisie-effort">Effort</label>
      <select id="saisie-effort"><option value="">?</option>${Array.from({ length: 10 }, (_, i) => `<option>${i + 1}</option>`).join('')}</select></div>
  </div>`;

/** Champs d'une série : charge, répétitions, effort. `surChangement` est appelé après chaque modification. */
export function brancherSaisie(racine, surChangement) {
  const bloc = racine.querySelector('.saisie');
  const charge = bloc.querySelector('#saisie-charge');
  const repetitions = bloc.querySelector('#saisie-repetitions');
  const effort = bloc.querySelector('#saisie-effort');
  const ecrire = (champ, n) => { if (champ) champ.value = n === null || n === undefined ? '' : nombre(n); };
  const lire = () => ({
    charge: lireNombre(charge.value, CHARGE_MAX, 2) || null, // 0 kg : sans charge
    repetitions: repetitions ? lireNombre(repetitions.value, 999, 0) : null,
    effort: Number(effort.value) || null,
  });
  const remplir = (serie) => {
    ecrire(charge, serie.charge);
    ecrire(repetitions, serie.repetitions);
    effort.value = serie.effort ?? '';
  };
  bloc.addEventListener('change', () => {
    remplir(lire()); // montre ce qui a été compris
    surChangement();
  });
  bloc.addEventListener('click', ({ target }) => {
    const sens = Number(target.closest('[data-ajout]')?.dataset.ajout);
    if (!sens) return;
    const actuelle = lire().charge ?? 0;
    ecrire(charge, Math.min(CHARGE_MAX, Math.max(0, actuelle + sens * PAS)) || null);
    surChangement();
  });
  bloc.addEventListener('focusin', ({ target }) => { if (target.tagName === 'INPUT') target.select(); });
  return { lire, remplir, montrer: (oui) => { bloc.hidden = !oui; } };
}
