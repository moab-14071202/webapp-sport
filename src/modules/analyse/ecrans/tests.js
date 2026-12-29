import { champChrono, lireChrono } from '../../../socle/champs.js';
import { ligne, ronds, tracer } from '../../../socle/courbes.js';
import { aujourdhui, dateLongue, majuscule } from '../../../socle/dates.js';
import { embleme, etincelle, rangee } from '../../../socle/dessin.js';
import { montrerAvis, ouvrirDialogue } from '../../../socle/dialogue.js';
import { courses, tests } from '../../../socle/donnees.js';
import { ICONES } from '../../../socle/icones.js';
import { ecrireTemps } from '../../../socle/sports.js';
import { echapper } from '../../../socle/texte.js';
import { cssDepuis, ftpDepuis, resultats } from '../services/calculs.js';

const TYPES = {
  ftp: { nom: 'FTP', sport: 'velo', aide: 'Puissance tenable une heure à vélo.', ecrire: (v) => `${Math.round(v)}\u00a0W`, ecart: (d) => `${Math.abs(Math.round(d))}\u00a0W de ${d > 0 ? 'plus' : 'moins'} que la fois d’avant` },
  css: { nom: 'CSS', sport: 'natation', aide: 'Allure tenable longtemps en natation.', ecrire: (v) => `${ecrireTemps(Math.round(v))}/100\u00a0m`, ecart: (d) => `${Math.abs(Math.round(d))}\u00a0s plus ${d > 0 ? 'lent' : 'rapide'} que la fois d’avant` },
  '10km': { nom: '10 km', sport: 'course', aide: 'Meilleure référence en course.', ecrire: (v) => ecrireTemps(Math.round(v)), unite: 60, ecart: (d) => `${ecrireTemps(Math.abs(Math.round(d)))} plus ${d > 0 ? 'lent' : 'rapide'} que la fois d’avant` },
};

/** Saisie ou correction d'un test. `type` : type proposé pour un nouveau test. */
export async function editerTest(test, type = 'ftp') {
  const t = test ?? { type, jour: aujourdhui() };
  const de = (nom) => (t.type === nom ? Number(t.valeur) || null : null);
  const reponse = await ouvrirDialogue({
    titre: test ? 'Test' : 'Nouveau test',
    corps: `
      <div class="duo">
        <label>Test<select name="type">${Object.entries(TYPES).map(([id, { nom }]) => `<option value="${id}"${id === t.type ? ' selected' : ''}>${nom}</option>`).join('')}</select></label>
        <label>Date<input type="date" name="jour" required max="${aujourdhui()}" value="${t.jour}"></label>
      </div>
      <fieldset data-type="ftp">
        <label>FTP (W)<input name="ftp" inputmode="numeric" pattern="[0-9]{2,3}" title="Un nombre de watts, par exemple 210" required autocomplete="off" value="${de('ftp') ? Math.round(de('ftp')) : ''}"></label>
        <label>Ou puissance moyenne d’un test de 20 minutes (W)<input name="vingt" inputmode="numeric" pattern="[0-9]*" autocomplete="off"></label>
        <p class="aide">La FTP vaut 95 % de la puissance tenue 20 minutes.</p>
      </fieldset>
      <fieldset data-type="css">
        ${champChrono('css', 'CSS, temps aux 100 m', de('css'), ['min', 's'])}
        ${champChrono('t400', 'Ou temps d’un 400 m à fond', null, ['min', 's'])}
        ${champChrono('t200', 'Et d’un 200 m à fond', null, ['min', 's'])}
        <p class="aide">Avec ces deux temps, l’app calcule la CSS.</p>
      </fieldset>
      <fieldset data-type="10km">${champChrono('10km', 'Temps sur 10 km', de('10km'))}
        <p class="aide">Une course notée « 10 km » dans Objectifs, avec son résultat, s’ajoute toute seule.</p></fieldset>
      <label>Note<textarea name="note" rows="2" placeholder="Bassin, home trainer, météo…">${echapper(t.note ?? '')}</textarea></label>`,
    pied: `${test ? '<button class="lien danger" value="supprimer" formnovalidate>Supprimer</button>' : ''}<button class="principal" value="enregistrer">${test ? 'Enregistrer' : 'Ajouter'}</button>`,
    brancher(f) {
      const e = f.elements;
      const champs = () => Object.fromEntries(new FormData(f));
      const verifier = () => {
        for (const groupe of f.querySelectorAll('[data-type]')) {
          groupe.hidden = groupe.dataset.type !== e.type.value;
          groupe.disabled = groupe.hidden; // un champ caché ne bloque pas l'envoi
        }
        const chrono = e[`${e.type.value}-s`];
        chrono?.setCustomValidity(lireChrono(champs(), e.type.value) ? '' : 'Indique un temps.');
      };
      f.addEventListener('input', ({ target }) => {
        if (target.name === 'vingt') e.ftp.value = ftpDepuis(Number(target.value)) ?? '';
        if (/^t[24]00/.test(target.name)) {
          const css = cssDepuis(lireChrono(champs(), 't400'), lireChrono(champs(), 't200'));
          if (css) [e['css-min'].value, e['css-s'].value] = [Math.floor(Math.round(css) / 60), Math.round(css) % 60];
        }
        verifier();
      });
      verifier();
    },
  });
  if (!reponse) return;
  if (reponse.action === 'supprimer') return montrerAvis('Test supprimé.', tests.supprimer([test]));
  const { champs } = reponse;
  tests.noter([{
    ...test,
    id: test?.id ?? crypto.randomUUID(),
    type: champs.type,
    jour: champs.jour,
    valeur: champs.type === 'ftp' ? Number(champs.ftp) : lireChrono(champs, champs.type),
    note: champs.note.trim() || null,
  }]);
}

/** Partie « Tests » : dernier résultat de chaque type, puis sa progression et sa liste. `ouvert(type)` : est-elle dépliée ? */
export const partieTests = (ouvert) => `
  <section class="bloc tests"><div class="titre"><h2>Tests</h2><button type="button" class="lien" data-nouveau="ftp">${ICONES.plus}Test</button></div>
    <div class="rangees">${Object.entries(TYPES).map(([type, { nom, sport, aide, ecrire, ecart }]) => {
    const liste = resultats(type, tests.lire(), courses.lire());
    const [dernier, avant] = [liste.at(-1), liste.at(-2)];
    if (!dernier) return rangee({ tete: embleme(sport), titre: nom, detail: aide, droite: '<span class="agir">Ajouter</span>', attributs: `data-nouveau="${type}"` });
    return `
      <details data-ouvert="${type}" data-sport="${sport}"${ouvert(type) ? ' open' : ''}>
        <summary class="rangee">${embleme(sport)}<span class="dit"><b>${nom}</b><span>${dateLongue(dernier.jour)}</span></span>${etincelle(liste.map((r) => r.valeur))}<span class="droite"><span class="chiffre">${ecrire(dernier.valeur)}</span></span></summary>
        ${avant ? `<p class="phrase">${dernier.valeur === avant.valeur ? 'Comme la fois d’avant.' : majuscule(`${ecart(dernier.valeur - avant.valeur)}.`)}</p><div class="graphique" data-test="${type}"></div>` : `<p class="aide">${aide}</p>`}
        <div class="rangees">${[...liste].reverse().map((r) => {
      const [titre, detail] = [ecrire(r.valeur), `${dateLongue(r.jour)}${r.note ? `, ${echapper(r.note)}` : ''}`];
      return r.id ? rangee({ titre, detail, attributs: `data-modifier="${r.id}"` }) : `<div class="rangee"><span class="dit"><b>${titre}</b><span>${detail}</span></span></div>`;
    }).join('')}</div>
        <button type="button" class="lien" data-nouveau="${type}">${ICONES.plus}Ajouter un test</button>
      </details>`;
  }).join('')}</div>
  </section>`;

/** Trace la progression de chaque type. Renvoie les fonctions d'arrêt. */
export const tracerTests = (racine) => [...racine.querySelectorAll('[data-test]')].map((boite) => {
  const { nom, ecrire, unite } = TYPES[boite.dataset.test];
  const points = resultats(boite.dataset.test, tests.lire(), courses.lire());
  const valeurDe = (p) => p.valeur;
  const dessins = [ligne(points, valeurDe), ronds(points, valeurDe)];
  return tracer(boite, {
    nom: `${nom} : ${points.length} résultats`,
    periode: [points[0].jour, points.at(-1).jour],
    points,
    valeurs: points.map(valeurDe),
    unite,
    ecrire: boite.dataset.test === 'ftp' ? undefined : (v) => ecrireTemps(Math.round(v)),
    lecture: (p) => `<span><b>${ecrire(p.valeur)}</b>${dateLongue(p.jour)}</span>`,
    motif: (repere) => dessins.map((d) => d(repere)).join(''),
    hauteurDe: valeurDe,
  });
});
