import { ouvrirDialogue } from '../../../socle/dialogue.js';
import { ICONES } from '../../../socle/icones.js';
import { echapper, nombre } from '../../../socle/texte.js';
import { lireTable, mesProduits } from '../services/aliments.js';
import { ajouter, apport, totaliser } from '../services/calculs.js';
import { chercher, preparer } from '../services/recherche.js';
import { editerProduit, lireNombre } from './produit.js';

const QUANTITE_MAX = 5000;
const PAS = { g: 10, ml: 50, unite: 1 };
export const DEPART = { g: 100, ml: 250, unite: 1 }; // quantité proposée la première fois
const PROPOSES = 8;
const NOMS_UNITES = { g: 'g', ml: 'ml', unite: '×' };

const grammes = (g) => `${Math.round(g)}\u00a0g`;
const base = (a) => (a.unite === 'unite' ? 'l’unité' : `100\u00a0${a.unite}`);

/** « 85 g de glucides, 24 g de protéines, 520 kcal », et ce qui manque. */
export function ecrireTotal(lignes) {
  const t = totaliser(lignes);
  const manque = t.inconnus.length ? ' Un aliment n’a pas toutes ses valeurs\u00a0: le total est un minimum.' : '';
  return `<b>${t.glucides}\u00a0g</b> de glucides, ${t.proteines}\u00a0g de protéines, ${t.kcal}\u00a0kcal.${manque}`;
}

/**
 * Fenêtre où l'on compose une liste d'aliments : recherche, puis quantités. Renvoie `{ action, champs, lignes }`, ou null.
 * `lignes` : aliments déjà là ; `connus` : aliments déjà notés, avec leur dernière quantité ;
 * `raccourcis` : [{ valeur, nom, detail, lignes }], listes entières ajoutées et enregistrées d'une seule touche ;
 * `bas` : champs en plus ; `resumer(lignes)` : phrase de total ; `vide` : peut-on enregistrer sans aliment ?
 */
export async function composer({ titre, lignes: depart, connus, raccourcis = [], bas = '', pied, resumer = ecrireTotal, vide = false, brancher }) {
  let lignes = depart.map((l) => ({ ...l }));
  let table = null;
  const dernieres = new Map(connus.map((l) => [l.aliment, l]));
  const versLigne = (a) => ({ ...a, quantite: dernieres.get(a.aliment)?.unite === a.unite ? dernieres.get(a.aliment).quantite : DEPART[a.unite] });
  const reponse = await ouvrirDialogue({
    titre,
    classe: 'haute',
    corps: `
      <label class="cherche"><span class="cache">Chercher un aliment</span><input type="search" name="recherche" placeholder="Ajouter un aliment" autocomplete="off" autocorrect="off" enterkeyhint="search"></label>
      <div class="trouves" role="group" aria-label="Aliments trouvés" hidden></div>
      <div class="composition">
        <ul class="aliments"></ul>
        <p class="total" role="status"></p>
        ${raccourcis.length ? `<section class="raccourcis"><h3>${depart.length ? 'Ajouter' : 'Noter en une touche'}</h3>${raccourcis.map((r) => `
          <button class="vers-activite" value="raccourci:${echapper(r.valeur)}" formnovalidate><span class="texte"><b>${echapper(r.nom)}</b><span>${echapper(r.detail)}</span></span>${ICONES.suivant}</button>`).join('')}</section>` : ''}
        <section class="proposes" hidden><h3>Déjà notés</h3><div></div></section>
        ${bas}
      </div>`,
    pied,
    brancher(f) {
      const champ = f.elements.recherche;
      const zone = f.querySelector('.trouves');
      const liste = f.querySelector('.aliments');
      const proposer = (a) => `<button type="button" data-aliment="${echapper(a.aliment)}"><span>${echapper(a.nom)}</span><small>${a.glucides === null ? 'glucides inconnus' : `${nombre(a.glucides)}\u00a0g de glucides`} pour ${base(a)}</small></button>`;
      const offerts = new Map(); // aliments à l'écran, par identifiant

      const totaux = () => {
        const valables = lignes.filter((l) => l.quantite > 0);
        f.querySelector('.total').innerHTML = valables.length || vide ? resumer(valables) : '';
        for (const [i, li] of [...liste.children].entries()) {
          const g = apport(lignes[i], 'glucides');
          li.querySelector('small').textContent = g === null ? 'glucides inconnus' : `${grammes(g || 0)} de glucides`;
        }
        const manque = !valables.length && !vide;
        for (const b of f.querySelectorAll('footer .principal')) b.disabled = manque;
      };
      const dessiner = () => {
        liste.innerHTML = lignes.map((l, i) => `
          <li data-rang="${i}"><b>${echapper(l.nom)}</b><small></small>
            <span class="pas"><button type="button" data-pas="-1" aria-label="Moins de ${echapper(l.nom)}">−</button>
              <input inputmode="decimal" autocomplete="off" aria-label="Quantité de ${echapper(l.nom)}, ${l.unite === 'unite' ? 'en unités' : `en ${l.unite}`}" value="${nombre(l.quantite)}"><i>${NOMS_UNITES[l.unite]}</i>
              <button type="button" data-pas="1" aria-label="Plus de ${echapper(l.nom)}">+</button></span>
            <button type="button" class="retirer" aria-label="Retirer ${echapper(l.nom)}">${ICONES.fermer}</button></li>`).join('');
        const restants = connus.filter((c) => !lignes.some((l) => l.aliment === c.aliment)).slice(0, PROPOSES);
        f.querySelector('.proposes').hidden = !restants.length;
        f.querySelector('.proposes div').innerHTML = restants.map(proposer).join('');
        for (const c of restants) offerts.set(c.aliment, c);
        totaux();
      };
      const montrerTrouves = () => {
        const texte = champ.value.trim();
        zone.hidden = !texte;
        f.querySelector('.composition').hidden = Boolean(texte);
        if (!texte) return;
        const sources = [...preparer(mesProduits()), ...table?.prets ?? []];
        const trouves = chercher(sources, texte, { connus: new Set(dernieres.keys()) });
        for (const a of trouves) offerts.set(a.aliment, a);
        zone.innerHTML = `${trouves.map(proposer).join('')}
          ${trouves.length ? '' : `<p class="aide">${table ? 'Aucun aliment trouvé.' : 'Lecture de la table des aliments…'}</p>`}
          <button type="button" class="creer" data-creer>${ICONES.plus}<span>Créer «\u00a0${echapper(texte)}\u00a0» avec son étiquette</span></button>`;
      };
      const prendre = (aliment) => {
        lignes = ajouter(lignes, [versLigne(aliment)]);
        champ.value = '';
        montrerTrouves();
        dessiner();
        const rang = lignes.findIndex((l) => l.aliment === aliment.aliment);
        const saisie = liste.children[rang].querySelector('input');
        saisie.focus();
        saisie.select();
      };

      champ.addEventListener('input', montrerTrouves);
      f.addEventListener('input', ({ target }) => {
        const li = target.closest('[data-rang]');
        if (!li) return;
        const q = lireNombre(target.value);
        const valable = q > 0 && q <= QUANTITE_MAX;
        target.setCustomValidity(valable ? '' : 'Indique une quantité.');
        lignes[li.dataset.rang].quantite = valable ? q : 0;
        totaux();
      });
      f.addEventListener('invalid', () => { // le champ à corriger peut être caché par la recherche
        champ.value = '';
        montrerTrouves();
      }, true);
      f.addEventListener('keydown', (evenement) => { // Entrée choisit ou passe à la suite, sans envoyer
        if (evenement.key !== 'Enter' || !['search', 'text'].includes(evenement.target.type) || evenement.target.closest('.nom-habituel')) return;
        evenement.preventDefault();
        if (evenement.target === champ) zone.querySelector('[data-aliment]')?.click();
        else champ.focus();
      });
      f.addEventListener('click', async ({ target }) => {
        const bouton = target.closest('button');
        if (!bouton) return;
        const rang = bouton.closest('[data-rang]')?.dataset.rang;
        if (bouton.dataset.aliment) prendre(offerts.get(bouton.dataset.aliment));
        if (bouton.dataset.pas) {
          const l = lignes[rang];
          const pas = PAS[l.unite];
          l.quantite = Math.min(QUANTITE_MAX, Math.max(l.unite === 'unite' ? 0.5 : pas, l.quantite + bouton.dataset.pas * (l.unite === 'unite' && l.quantite <= 1 && bouton.dataset.pas < 0 ? 0.5 : pas)));
          const saisie = bouton.parentElement.querySelector('input');
          saisie.value = nombre(l.quantite);
          saisie.setCustomValidity('');
          totaux();
        }
        if (bouton.classList.contains('retirer')) {
          lignes.splice(rang, 1);
          dessiner();
          champ.focus({ preventScroll: true });
        }
        if (bouton.dataset.creer !== undefined) {
          const cree = await editerProduit(null, champ.value.trim());
          if (cree) prendre(cree);
        }
      });
      lireTable().then((t) => { table = t; }).catch((erreur) => console.error(erreur)).then(() => { if (champ.value) montrerTrouves(); });
      dessiner();
      brancher?.(f);
    },
  });
  if (!reponse) return null;
  const raccourci = reponse.action.startsWith('raccourci:') && raccourcis.find((r) => r.valeur === reponse.action.slice(10));
  lignes = lignes.filter((l) => l.quantite > 0);
  return { ...reponse, action: raccourci ? 'enregistrer' : reponse.action, lignes: raccourci ? ajouter(lignes, raccourci.lignes) : lignes };
}
