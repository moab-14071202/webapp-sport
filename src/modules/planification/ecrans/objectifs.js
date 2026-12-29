import { ajouterJours, aujourdhui, dateLongue, ecart, jourCourtMois } from '../../../socle/dates.js';
import { rangee, retourTelephone } from '../../../socle/dessin.js';
import { montrerAvis, ouvrirDialogue } from '../../../socle/dialogue.js';
import { blocs, courses } from '../../../socle/donnees.js';
import { champChrono, lireChrono } from '../../../socle/champs.js';
import { ICONES } from '../../../socle/icones.js';
import { echapper } from '../../../socle/texte.js';
import { blocDuJour, ecrireChrono } from '../services/planning.js';
import { quandModifie } from '../../../socle/suivi.js';

const attribut = (valeur) => echapper(valeur ?? '');
const FORMATS = ['Triathlon S', 'Triathlon M', 'Triathlon L', '70.3', 'IRONMAN', '5 km', '10 km', 'Semi-marathon', 'Marathon', 'Cyclosportive', 'Natation en eau libre'];

/** Courses à venir, de la plus proche à la plus lointaine. */
export const coursesAVenir = () => courses.lire().filter((c) => c.jour >= aujourdhui()).sort((a, b) => a.jour.localeCompare(b.jour));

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
    pied: `${course ? '<button class="lien danger" value="supprimer" formnovalidate>Supprimer</button>' : ''}<button class="principal" value="enregistrer">${course ? 'Enregistrer' : 'Ajouter'}</button>`,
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
    pied: `${bloc ? '<button class="lien danger" value="supprimer" formnovalidate>Supprimer</button>' : ''}<button class="principal" value="enregistrer">${bloc ? 'Enregistrer' : 'Ajouter'}</button>`,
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
    const n = ecart(ce, c.jour);
    return rangee({
      titre: echapper(c.nom), attributs: `data-course="${c.id}"`,
      detail: [dateLongue(c.jour), c.format && echapper(c.format), c.lieu && echapper(c.lieu), !passee && c.objectif && `Objectif ${ecrireChrono(c.objectif)}`].filter(Boolean).join(' · '),
      droite: !passee ? `<span class="droite"><span class="chiffre">${n || 'Jour J'}</span>${n ? `<span>jour${n > 1 ? 's' : ''}</span>` : ''}</span>`
        : c.resultat ? `<span class="droite"><span class="chiffre">${ecrireChrono(c.resultat)}</span>${c.objectif ? `<span>visé ${ecrireChrono(c.objectif)}</span>` : ''}</span>` : '<span class="agir">Noter le résultat</span>',
    });
  };

  function dessiner() {
    const ce = aujourdhui();
    const venir = coursesAVenir();
    const passees = courses.lire().filter((c) => c.jour < ce).sort((a, b) => b.jour.localeCompare(a.jour));
    const liste = blocs.lire().sort((a, b) => a.debut.localeCompare(b.debut));
    racine.innerHTML = `
      <main class="page etroite objectifs">
        ${retourTelephone('#', 'Accueil')}
        <h1 tabindex="-1">Objectifs</h1>
        <section class="bloc">
          <div class="titre"><h2>Courses à venir</h2><button type="button" class="lien" data-nouveau="course">${ICONES.plus}Course</button></div>
          ${venir.length ? `<div class="rangees">${venir.map((c) => ligneCourse(c, ce)).join('')}</div>` : '<p class="doux">Aucune course prévue. Ajoute la prochaine pour voir le compte à rebours sur l’accueil.</p>'}
        </section>
        <section class="bloc">
          <div class="titre"><h2>Blocs d’entraînement</h2><button type="button" class="lien" data-nouveau="bloc">${ICONES.plus}Bloc</button></div>
          ${liste.length ? `<div class="rangees blocs">${liste.map((b) => {
            const actuel = blocDuJour([b], ce);
            const etat = b.fin < ce ? 'fait' : actuel ? 'ici' : 'reste';
            return rangee({
              tete: `<span class="jalon ${etat}"></span>`, titre: echapper(b.nom), attributs: `data-bloc="${b.id}"`,
              detail: [`${jourCourtMois(b.debut)} au ${jourCourtMois(b.fin)}`, dureeBloc(ecart(b.debut, b.fin) + 1), b.objectif && echapper(b.objectif)].filter(Boolean).join(' · '),
              droite: actuel ? `<span class="agir present">Semaine ${actuel.semaine} sur ${actuel.sur}</span>` : etat === 'fait' ? ICONES.faite : ICONES.suivant,
            });
          }).join('')}</div>` : '<p class="doux">Découpe ta préparation en blocs, de P1 à P4 par exemple. Le bloc en cours s’affiche dans le calendrier.</p>'}
        </section>
        ${passees.length ? `<section class="bloc"><div class="titre"><h2>Courses passées</h2></div><div class="rangees">${passees.map((c) => ligneCourse(c, ce)).join('')}</div></section>` : ''}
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
