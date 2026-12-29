import { ajouterJours, aujourdhui, dateLongue, ecart } from '../../../socle/dates.js';
import { montrerAvis, ouvrirDialogue } from '../../../socle/dialogue.js';
import { blocs, courses } from '../../../socle/donnees.js';
import { echapper } from '../../../socle/texte.js';
import { blocDuJour, ecrireChrono, rebours } from '../services/planning.js';
import { quandModifie } from './suivi.js';

const attribut = (valeur) => echapper(valeur ?? '');
const FORMATS = ['Triathlon S', 'Triathlon M', 'Triathlon L', '70.3', 'IRONMAN', '5 km', '10 km', 'Semi-marathon', 'Marathon', 'Cyclosportive', 'Natation en eau libre'];

/** Courses à venir, de la plus proche à la plus lointaine. */
export const coursesAVenir = () => courses.lire().filter((c) => c.jour >= aujourdhui()).sort((a, b) => a.jour.localeCompare(b.jour));

const champChrono = (nom, titre, secondes) => {
  const parts = secondes ? [Math.floor(secondes / 3600), Math.floor(secondes / 60) % 60, secondes % 60] : ['', '', ''];
  return `<fieldset class="chrono-saisi"><legend>${titre}</legend>${['h', 'min', 's'].map((unite, i) => `
    <label><input name="${nom}-${unite}" inputmode="numeric" pattern="[0-9]*" maxlength="2" autocomplete="off" value="${parts[i]}" aria-label="${titre}, ${unite}"><span>${unite}</span></label>`).join('')}</fieldset>`;
};
const lireChrono = (champs, nom) => Number(champs[`${nom}-h`]) * 3600 + Number(champs[`${nom}-min`]) * 60 + Number(champs[`${nom}-s`]) || null;

async function editerCourse(course) {
  const c = course ?? { jour: '' };
  const passee = c.jour && c.jour <= aujourdhui();
  const reponse = await ouvrirDialogue({
    titre: course ? 'Course' : 'Nouvelle course',
    corps: `
      <label>Nom<input name="nom" required maxlength="80" autocomplete="off" value="${attribut(c.nom)}"></label>
      <div class="duo">
        <label>Date<input type="date" name="jour" required value="${c.jour}"></label>
        <label>Distance ou format<input name="format" list="formats" autocomplete="off" value="${attribut(c.format)}"></label>
      </div>
      <datalist id="formats">${FORMATS.map((f) => `<option value="${f}">`).join('')}</datalist>
      <label>Lieu<input name="lieu" autocomplete="off" value="${attribut(c.lieu)}"></label>
      ${champChrono('objectif', 'Objectif', c.objectif)}
      <div class="apres-course"${passee ? '' : ' hidden'}>${champChrono('resultat', 'Résultat', c.resultat)}</div>
      <label>Note<textarea name="note" rows="2">${attribut(c.note)}</textarea></label>`,
    pied: `${course ? '<button class="secondaire danger" value="supprimer" formnovalidate>Supprimer</button>' : ''}<button class="principal" value="enregistrer">${course ? 'Enregistrer' : 'Ajouter'}</button>`,
    brancher: (f) => f.elements.jour.addEventListener('change', ({ target }) => {
      f.querySelector('.apres-course').hidden = !target.value || target.value > aujourdhui();
    }),
  });
  if (!reponse) return;
  if (reponse.action === 'supprimer') return montrerAvis('Course supprimée.', courses.supprimer([course]));
  const { champs } = reponse;
  courses.noter([{
    ...course,
    id: course?.id ?? crypto.randomUUID(),
    nom: champs.nom.trim(),
    jour: champs.jour,
    format: champs.format.trim() || null,
    lieu: champs.lieu.trim() || null,
    objectif: lireChrono(champs, 'objectif'),
    resultat: lireChrono(champs, 'resultat'),
    note: champs.note.trim() || null,
  }]);
}

async function editerBloc(bloc) {
  const tous = blocs.lire().sort((a, b) => a.fin.localeCompare(b.fin));
  const debut = tous.length ? ajouterJours(tous.at(-1).fin, 1) : aujourdhui(); // à la suite du dernier
  const b = bloc ?? { nom: ['P1', 'P2', 'P3', 'P4'].find((p) => !tous.some((t) => t.nom.startsWith(p))) ?? '', debut, fin: ajouterJours(debut, 27) };
  const reponse = await ouvrirDialogue({
    titre: bloc ? 'Bloc' : 'Nouveau bloc',
    corps: `
      <label>Nom<input name="nom" required maxlength="60" autocomplete="off" value="${attribut(b.nom)}" placeholder="P1, affûtage…"></label>
      <div class="duo">
        <label>Début<input type="date" name="debut" required value="${b.debut}"></label>
        <label>Fin<input type="date" name="fin" required value="${b.fin}"></label>
      </div>
      <p class="aide" role="status"></p>
      <label>Objectif du bloc<textarea name="objectif" rows="2">${attribut(b.objectif)}</textarea></label>`,
    pied: `${bloc ? '<button class="secondaire danger" value="supprimer" formnovalidate>Supprimer</button>' : ''}<button class="principal" value="enregistrer">${bloc ? 'Enregistrer' : 'Ajouter'}</button>`,
    brancher(f) {
      const { debut: d, fin } = f.elements;
      const verifier = () => {
        const n = d.value && fin.value ? ecart(d.value, fin.value) + 1 : null;
        fin.setCustomValidity(n !== null && n < 1 ? 'La fin est avant le début.' : '');
        f.querySelector('.aide').textContent = n > 0 ? dureeBloc(n) : '';
      };
      f.addEventListener('input', verifier);
      verifier();
    },
  });
  if (!reponse) return;
  if (reponse.action === 'supprimer') return montrerAvis('Bloc supprimé.', blocs.supprimer([bloc]));
  const { champs } = reponse;
  blocs.noter([{
    ...bloc, id: bloc?.id ?? crypto.randomUUID(), nom: champs.nom.trim(), debut: champs.debut, fin: champs.fin, objectif: champs.objectif.trim() || null,
  }]);
}

const pluriel = (n, mot) => `${n}\u00a0${mot}${n > 1 ? 's' : ''}`;
const dureeBloc = (jours) => [Math.floor(jours / 7) && pluriel(Math.floor(jours / 7), 'semaine'), jours % 7 && pluriel(jours % 7, 'jour')].filter(Boolean).join(' et ');

/** Objectifs : courses à venir, blocs d'entraînement, courses passées. */
export function afficherObjectifs(racine) {
  const ligneCourse = (c, ce) => {
    const passee = c.jour < ce;
    const infos = [c.format, c.lieu].filter(Boolean).map(echapper).join(', ');
    const chronos = [c.objectif && `Objectif ${ecrireChrono(c.objectif)}`, c.resultat && `<b>Résultat ${ecrireChrono(c.resultat)}</b>`].filter(Boolean).join(' · ');
    return `
      <li><button type="button" data-course="${c.id}"><span class="texte"><b>${echapper(c.nom)}</b>
        <span>${dateLongue(c.jour)}${infos ? `, ${infos}` : ''}</span>${chronos ? `<span>${chronos}</span>` : ''}</span>
        <strong>${passee && !c.resultat ? 'Noter le résultat' : passee ? '' : rebours(ce, c.jour)}</strong></button></li>`;
  };

  function dessiner() {
    const ce = aujourdhui();
    const venir = coursesAVenir();
    const passees = courses.lire().filter((c) => c.jour < ce).sort((a, b) => b.jour.localeCompare(a.jour));
    const liste = blocs.lire().sort((a, b) => a.debut.localeCompare(b.debut));
    racine.innerHTML = `
      <main class="page objectifs">
        <header><h1 tabindex="-1">Objectifs</h1></header>
        <section>
          <h2>Courses à venir</h2>
          ${venir.length ? `<ul class="lignes">${venir.map((c) => ligneCourse(c, ce)).join('')}</ul>` : '<p>Aucune course prévue. Ajoute ta prochaine course pour voir le compte à rebours sur l’accueil.</p>'}
          <button type="button" class="secondaire" data-nouveau="course">Ajouter une course</button>
        </section>
        <section>
          <h2>Blocs d’entraînement</h2>
          ${liste.length ? `<ul class="lignes">${liste.map((b) => {
            const actuel = blocDuJour([b], ce);
            return `
            <li><button type="button" data-bloc="${b.id}"${b.fin < ce ? ' class="passe"' : ''}><span class="texte"><b>${echapper(b.nom)}</b>
              <span>${dateLongue(b.debut)} au ${dateLongue(b.fin)}, ${dureeBloc(ecart(b.debut, b.fin) + 1)}</span>${b.objectif ? `<span>${echapper(b.objectif)}</span>` : ''}</span>
              <strong>${actuel ? `Semaine ${actuel.semaine} sur ${actuel.sur}` : ''}</strong></button></li>`;
          }).join('')}</ul>` : '<p>Découpe ta préparation en blocs, de P1 à P4 par exemple. Le bloc en cours s’affiche dans le calendrier.</p>'}
          <button type="button" class="secondaire" data-nouveau="bloc">Ajouter un bloc</button>
        </section>
        ${passees.length ? `<section><h2>Courses passées</h2><ul class="lignes">${passees.map((c) => ligneCourse(c, ce)).join('')}</ul></section>` : ''}
      </main>`;
  }

  async function surClic({ target }) {
    const { course, bloc, nouveau } = target.closest('button')?.dataset ?? {};
    if (!course && !bloc && !nouveau) return;
    if (course) await editerCourse(courses.trouver({ id: course }));
    if (bloc) await editerBloc(blocs.trouver({ id: bloc }));
    if (nouveau) await (nouveau === 'course' ? editerCourse() : editerBloc());
    const viser = course ? `[data-course="${course}"]` : bloc ? `[data-bloc="${bloc}"]` : `[data-nouveau="${nouveau}"]`;
    setTimeout(() => { if (document.activeElement === document.body) racine.querySelector(viser)?.focus(); });
  }
  dessiner();
  racine.addEventListener('click', surClic);
  const arreterSuivi = quandModifie([courses, blocs], dessiner);
  return () => {
    racine.removeEventListener('click', surClic);
    arreterSuivi();
  };
}
