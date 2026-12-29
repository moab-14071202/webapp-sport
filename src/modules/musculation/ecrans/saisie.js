import { choixEffort, icone, nombre } from './commun.js';

const PAS = 2.5; // kg
const CHARGE_MAX = 999;
const REPETITIONS_MAX = 999;

/** Nombre écrit à la française, ou null. */
export function lireNombre(texte, max, decimales) {
  const n = Number(texte.trim().replace(',', '.'));
  if (!texte.trim() || !Number.isFinite(n) || n < 0) return null;
  return Math.min(max, Number(n.toFixed(decimales)));
}

const compteur = (id, nom, mode, pas) => `
  <div class="compteur"><button type="button" data-ajout="${-pas}" data-champ="${id}" aria-label="${nom}\u00a0: ${nombre(pas)} de moins">${icone('moins')}</button>
    <label><input id="saisie-${id}" class="chiffre" inputmode="${mode}" autocomplete="off" placeholder="0" /><span>${nom}</span></label>
    <button type="button" data-ajout="${pas}" data-champ="${id}" aria-label="${nom}\u00a0: ${nombre(pas)} de plus">${icone('plus')}</button></div>`;

export const formulaireSaisie = (avecRepetitions) => `
  <div class="saisie${avecRepetitions ? '' : ' seule'}" role="group" aria-label="Série à noter">
    ${compteur('charge', 'kg', 'decimal', PAS)}${avecRepetitions ? compteur('repetitions', 'répétitions', 'numeric', 1) : ''}
    <div class="correction" hidden></div>
  </div>`;

/** Champs d'une série : charge, répétitions, et son effort pendant une correction. `surChangement` est appelé après chaque modification. */
export function brancherSaisie(racine, surChangement) {
  const bloc = racine.querySelector('.saisie');
  const charge = bloc.querySelector('#saisie-charge');
  const repetitions = bloc.querySelector('#saisie-repetitions');
  const correction = bloc.querySelector('.correction');
  let effort = null;
  const ecrire = (champ, n) => { if (champ) champ.value = n === null || n === undefined ? '' : nombre(n); };
  const lire = () => ({
    charge: lireNombre(charge.value, CHARGE_MAX, 2) || null, // 0 kg : sans charge
    repetitions: repetitions ? lireNombre(repetitions.value, REPETITIONS_MAX, 0) : null,
    effort,
  });
  const montrerEffort = () => { correction.innerHTML = `<p>Effort, sur 10</p>${choixEffort(effort)}`; };
  const remplir = (serie) => {
    ecrire(charge, serie.charge);
    ecrire(repetitions, serie.repetitions);
    effort = serie.effort ?? null;
    montrerEffort();
  };
  bloc.addEventListener('change', () => {
    remplir(lire()); // montre ce qui a été compris
    surChangement();
  });
  bloc.addEventListener('click', ({ target }) => {
    const { ajout, champ } = target.closest('[data-ajout]')?.dataset ?? {};
    if (!ajout) return;
    const [zone, maxi] = champ === 'charge' ? [charge, CHARGE_MAX] : [repetitions, REPETITIONS_MAX];
    ecrire(zone, Math.min(maxi, Math.max(0, (lire()[champ] ?? 0) + Number(ajout))) || null);
    surChangement();
  });
  bloc.addEventListener('focusin', ({ target }) => { if (target.tagName === 'INPUT') target.select(); });
  return {
    lire,
    remplir,
    /** `avecEffort` : on corrige une série, son effort se corrige aussi. */
    montrer(oui, avecEffort) {
      bloc.hidden = !oui;
      correction.hidden = !avecEffort;
    },
    choisirEffort(n) {
      effort = n;
      montrerEffort();
      surChangement();
    },
  };
}
