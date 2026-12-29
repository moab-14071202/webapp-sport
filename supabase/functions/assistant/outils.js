// Ce qu'un assistant peut faire. Les calculs sont ceux de l'app : il voit les mêmes chiffres que la personne.
import { z } from 'zod';
import { semaines, volumes } from '../../../src/modules/analyse/services/calculs.js';
import { blocDuJour, dureeContenu, ecrireEtape, rangSuivant, rebours, trier } from '../../../src/modules/planification/services/planning.js';
import { rapprocher } from '../../../src/modules/planification/services/rapprochement.js';
import { decider, lireDouleur, lirePoids, lireSignaux } from '../../../src/modules/sante/services/recuperation.js';
import { apport, glucidesDe, parHeure } from '../../../src/socle/apports.js';
import { chargesParJour, enReprise, lireEfforts, situation, suivreCharge } from '../../../src/socle/charge.js';
import { ajouterJours, ecart, estJour, jourLong } from '../../../src/socle/dates.js';
import { ecrireAllure, ecrireTemps, SPORTS } from '../../../src/socle/sports.js';

/** Demande que l'assistant peut corriger : le message lui est renvoyé. */
export class ErreurSaisie extends Error {}

const PERIODE_MAX = 100; // jours par lecture
const AVANCE_MAX = 500; // jours : au-delà, l'année est sans doute fausse
const LOT = 40; // séances par ajout
const DUREE_MAX = 1440; // min
const SUIVI = 56; // jours lus pour la charge et la santé : 28 affichés, 28 de référence
const MARGE = 7; // jours lus autour d'une période
const LEGERES = 'id,parent,jour,debut,sport,type,nom,duree,distance,denivele,fc_moyenne,fc_max,puissance_moyenne,puissance_normalisee,calories,charge,effort';

const jour = z.string().refine(estJour, 'jour attendu, écrit AAAA-MM-JJ').describe('Jour, écrit AAAA-MM-JJ');
const periode = z.object({ debut: jour, fin: jour });
const sports = Object.keys(SPORTS);

const etape = z.object({
  repetitions: z.number().int().min(1).max(100).default(1),
  valeur: z.number().positive().max(100000).describe('Durée ou distance d’une répétition'),
  unite: z.enum(['min', 's', 'm', 'km']),
  consigne: z.string().trim().max(200).nullish().describe('Allure, puissance, éducatif… par exemple « à 4:10/km »'),
  recup: z.number().positive().max(10000).nullish(),
  uniteRecup: z.enum(['s', 'min', 'm']).nullish(),
});
const texte = (longueur) => z.string().trim().max(longueur).nullish();
const champs = {
  type: texte(60).describe(`Type de séance. ${sports.filter((s) => SPORTS[s].types.length).map((s) => `${s} : ${SPORTS[s].types.join(', ')}`).join(' ; ')}`),
  programme: texte(60).describe('Musculation seulement : identifiant d’un programme, donné par lire_musculation'),
  duree: z.number().int().min(1).max(DUREE_MAX).nullish().describe('Durée totale en minutes'),
  cible: texte(200).describe('Allure, puissance ou fréquence cardiaque visée'),
  contenu: z.array(etape).max(40).optional().describe('Étapes dans l’ordre : échauffement, corps, retour au calme'),
  lieu: texte(100),
  note: texte(2000).describe('Conseil ou explication, affiché avec la séance'),
};
const seance = z.object({ jour, sport: z.enum(sports), ...champs });

const entre = ({ debut, fin }, colonne = 'jour') => [`${colonne}=gte.${debut}`, `${colonne}=lte.${fin}`];
/** Heures d'une période : une marge d'un jour de chaque côté, le tri se fait ensuite au jour près. */
const heures = ({ debut, fin }) => entre({ debut: ajouterJours(debut, -1), fin: ajouterJours(fin, 2) }, 'debut');

function verifier({ debut, fin }) {
  if (fin < debut) throw new ErreurSaisie('La fin est avant le début.');
  if (ecart(debut, fin) >= PERIODE_MAX) throw new ErreurSaisie(`Période trop longue : ${PERIODE_MAX} jours au plus. Découpe-la, ou utilise lire_evolution.`);
}

/** Retire ce qui est vide : moins à lire, rien de perdu. */
const net = (objet) => Object.fromEntries(Object.entries(objet).filter(([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)));
const jourParis = (temps) => new Date(temps).toLocaleDateString('sv', { timeZone: 'Europe/Paris' });

const direBloc = (b) => net({ nom: b.nom, debut: b.debut, fin: b.fin, objectif: b.objectif });
const direCourse = (c, ce) => net({
  jour: c.jour, nom: c.nom, format: c.format, lieu: c.lieu, dans: c.jour >= ce ? rebours(ce, c.jour) : null, dans_jours: c.jour >= ce ? ecart(ce, c.jour) : null,
  objectif: c.objectif && ecrireTemps(c.objectif), resultat: c.resultat && ecrireTemps(c.resultat), note: c.note,
});

const direActivite = (a, { suivi, ravitaillement } = {}) => net({
  id: a.id, sport: a.sport, type: a.type, nom: a.nom, duree_min: Math.round(a.duree / 60), distance_m: a.distance, allure: ecrireAllure(a), denivele_m: a.denivele,
  fc_moyenne: a.fc_moyenne, fc_max: a.fc_max, puissance_moyenne: a.puissance_moyenne, puissance_normalisee: a.puissance_normalisee, charge: a.charge,
  effort_sur_10: suivi?.effort ?? a.effort, note: suivi?.note, ...direRavitaillement(ravitaillement, a.duree),
});
const direRavitaillement = (r, duree) => (r ? net({
  glucides_g: Math.round(glucidesDe(r.lignes)), glucides_g_par_h: parHeure(r.lignes, duree), ventre: r.ventre,
}) : {});

const direSeance = (s, lien, notes) => net({
  id: s.id, sport: s.sport, type: s.type, programme: s.programme, duree_min: s.duree, cible: s.cible, contenu: s.contenu.map(ecrireEtape), lieu: s.lieu, note: s.note,
  statut: lien?.statut ?? s.statut,
  fait: lien?.activites.map((a) => direActivite(a, notes(a.id))),
  ...(lien?.activites.length ? {} : direRavitaillement(notes(`seance:${s.id}`).ravitaillement, s.duree ? s.duree * 60 : null)),
});

/** Prévu et réalisé, jour par jour : [{ jour, …contraintes, seances, hors_plan }]. Les jours vides sont omis. */
async function lireJournees(donnees, choix) {
  const large = { debut: ajouterJours(choix.debut, -MARGE), fin: ajouterJours(choix.fin, MARGE) }; // une activité peut être liée à une séance voisine
  const [prevues, activites, suivis, journal, jours, ravitaillements] = await Promise.all([
    donnees.lire('seances_prevues', entre(large)), donnees.lire('activites', entre(large), LEGERES), donnees.lire('suivis'),
    donnees.lire('journal_muscu', heures(large), 'debut,programme'), donnees.lire('jours', entre(choix)), donnees.lire('ravitaillements'),
  ]);
  const faites = journal.map((s) => ({ jour: jourParis(s.debut), programme: s.programme }));
  const muscuFaite = (j, programme) => faites.some((f) => f.jour === j && (!programme || f.programme === programme));
  const releve = rapprocher({ seances: prevues, activites, suivis, muscuFaite, aujourdhui: donnees.jour });
  const parActivite = (lignes) => new Map(lignes.map((l) => [l.activite, l]));
  const [s, r] = [parActivite(suivis), parActivite(ravitaillements)];
  const notes = (id) => ({ suivi: s.get(id), ravitaillement: r.get(id) });
  const contraintes = new Map(jours.map((j) => [j.jour, j]));
  return Array.from({ length: ecart(choix.debut, choix.fin) + 1 }, (_, i) => ajouterJours(choix.debut, i)).map((j) => {
    const c = contraintes.get(j);
    return net({
      jour: j, nom: jourLong(j), lieu: c?.lieu, train: c?.train || null, note: c?.note,
      seances: trier(prevues.filter((p) => p.jour === j)).map((p) => direSeance(p, releve.seances.get(p.id), notes)),
      hors_plan: releve.horsPlan.filter((a) => a.jour === j).map((a) => direActivite(a, notes(a.id))),
    });
  }).filter((j) => Object.keys(j).length > 2);
}

const suivreForme = (activites, suivis, debut, fin) => suivreCharge(chargesParJour(activites, lireEfforts(suivis)).jours, debut, fin);
const direCharge = ({ jour: j, aigue, chronique, ratio }) => net({
  jour: j, sept_jours: Math.round(aigue), semaine_habituelle: chronique === null ? null : Math.round(chronique), rapport: ratio === null ? null : Number(ratio.toFixed(2)), situation: situation(ratio),
});
const direVolume = ({ lundi: l, minutes, sports: detail }) => ({
  semaine_du: l, minutes, sports: Object.fromEntries(Object.entries(detail).map(([s, v]) => [s, { minutes: Math.round(v.minutes), km: Number((v.metres / 1000).toFixed(1)), seances: v.seances }])),
});
const direMesure = (m) => net({
  jour: m.jour, sommeil_min: m.sommeil, score_sommeil: m.score_sommeil, vfc_ms: m.vfc, vfc_7_nuits: m.vfc_semaine, vfc_zone: m.vfc_basse && [m.vfc_basse, m.vfc_haute], fc_repos: m.fc_repos, poids_kg: m.poids && Number(m.poids),
});
const direRessenti = (r) => net({ jour: r.jour, douleur_sur_10: r.douleur, zone: r.zone, cote: r.cote, poids_kg: r.poids && Number(r.poids), note: r.note });
const direTest = (t) => net({ jour: t.jour, type: t.type, valeur: Number(t.valeur), unite: t.type === 'ftp' ? 'W' : t.type === 'css' ? 's pour 100 m' : 's', note: t.note });

async function faireLePoint(donnees) {
  const ce = donnees.jour;
  const recent = [`jour=gte.${ajouterJours(ce, -SUIVI)}`];
  const [journees, activites, suivis, mesures, ressentis, blocs, courses, tests] = await Promise.all([
    lireJournees(donnees, { debut: ajouterJours(ce, -7), fin: ajouterJours(ce, 14) }),
    donnees.lire('activites', [], 'id,jour,sport,duree,distance,charge,effort'), donnees.lire('suivis'),
    donnees.lire('mesures', recent), donnees.lire('ressentis', recent), donnees.lire('blocs'), donnees.lire('courses', [`jour=gte.${ce}`]), donnees.lire('tests'),
  ]);
  const suivi = suivreForme(activites, suivis, ajouterJours(ce, -27), ce);
  const signaux = lireSignaux(mesures, ce, { ratio: suivi.at(-1).ratio, reprise: enReprise(suivi) });
  const douleur = lireDouleur(ressentis, ce);
  const { bloc, semaine, sur } = blocDuJour(blocs, ce) ?? {};
  return net({
    aujourdhui: `${jourLong(ce)} (${ce})`,
    prochaines_courses: courses.map((c) => direCourse(c, ce)),
    bloc_en_cours: bloc && { ...direBloc(bloc), semaine: `${semaine} sur ${sur}` },
    blocs_suivants: blocs.filter((b) => b.debut > ce).map(direBloc),
    recuperation: net({ feu: decider(signaux, douleur).couleur, signaux: signaux.map(net), douleur: douleur && net(douleur) }),
    poids_kg: lirePoids(mesures, ressentis).at(-1)?.valeur,
    charge: direCharge(suivi.at(-1)),
    volume_4_semaines: volumes(activites, semaines(ce, 4)).map(direVolume),
    derniers_tests: ['ftp', 'css', '10km'].map((type) => tests.filter((t) => t.type === type).at(-1)).filter(Boolean).map(direTest),
    journees,
  });
}

async function lireEvolution(donnees, { semaines: nombre }) {
  const ce = donnees.jour;
  const lundis = semaines(ce, nombre);
  const [activites, suivis, tests, courses, mesures, ressentis] = await Promise.all([
    donnees.lire('activites', [], 'id,jour,sport,duree,distance,charge,effort'), donnees.lire('suivis'), donnees.lire('tests'), donnees.lire('courses', ['resultat=not.is.null']),
    donnees.lire('mesures', [`jour=gte.${lundis[0]}`], 'jour,poids'), donnees.lire('ressentis', [`jour=gte.${lundis[0]}`], 'jour,poids'),
  ]);
  const suivi = new Map(suivreForme(activites, suivis, lundis[0], ce).map((s) => [s.jour, s]));
  return net({
    semaines: volumes(activites, lundis).map((v) => {
      const fin = ajouterJours(v.lundi, 6);
      const { jour: _, ...charge } = direCharge(suivi.get(fin < ce ? fin : ce));
      return { ...direVolume(v), charge };
    }),
    tests: tests.map(direTest),
    resultats_de_course: courses.map((c) => direCourse(c, ce)),
    poids: lirePoids(mesures, ressentis),
  });
}

async function lireActivite(donnees, { id }) {
  const filtre = [`activite=eq.${encodeURIComponent(id)}`];
  const [[a], [suivi], [ravitaillement]] = await Promise.all([donnees.lire('activites', [`id=eq.${encodeURIComponent(id)}`]), donnees.lire('suivis', filtre), donnees.lire('ravitaillements', filtre)]);
  if (!a) throw new ErreurSaisie('Aucune activité avec cet identifiant. Les identifiants sont donnés par lire_seances.');
  return net({
    jour: a.jour, ...direActivite(a, { suivi, ravitaillement }), temps_total_min: a.temps_total && Math.round(a.temps_total / 60),
    minutes_par_zone_fc: a.zones_fc?.map((s) => Math.round(s / 60)), minutes_par_zone_puissance: a.zones_puissance?.map((s) => Math.round(s / 60)),
    tours: a.tours?.map((t) => net({ duree_s: t.duree, distance_m: t.distance, allure: ecrireAllure({ sport: a.sport, ...t }), fc: t.fc, puissance: t.puissance })),
  });
}

async function lireSante(donnees, choix) {
  verifier(choix);
  const [mesures, ressentis] = await Promise.all([donnees.lire('mesures', entre(choix)), donnees.lire('ressentis', entre(choix))]);
  return { mesures: mesures.map(direMesure).filter((m) => Object.keys(m).length > 1), ressentis: ressentis.map(direRessenti) };
}

async function lireMusculation(donnees, choix) {
  verifier(choix);
  const [programmes, prescriptions, journal] = await Promise.all([donnees.lire('programmes'), donnees.lire('prescriptions'), donnees.lire('journal_muscu', heures(choix))]);
  const seances = new Map();
  for (const s of journal) {
    const j = jourParis(s.debut);
    if (j < choix.debut || j > choix.fin) continue;
    if (!seances.has(s.debut)) seances.set(s.debut, { jour: j, programme: s.programme, series: [] });
    seances.get(s.debut).series.push(net({ exercice: s.exercice, repetitions: s.repetitions, charge_kg: s.charge && Number(s.charge), duree_s: s.duree, distance_m: s.distance, effort_sur_10: s.effort }));
  }
  return {
    programmes: programmes.map((p) => ({
      id: p.id, nom: p.nom, repos_s: p.repos,
      exercices: prescriptions.filter((x) => x.programme === p.id).map((x) => net({ exercice: x.exercice, series: x.series, repetitions: x.repetitions, duree_s: x.duree, distance_m: x.distance, par_cote: x.par_cote || null })),
    })),
    seances: [...seances.values()],
  };
}

async function lireNutrition(donnees, choix) {
  verifier(choix);
  const [repas, ravitaillements, activites] = await Promise.all([
    donnees.lire('repas', entre(choix)), donnees.lire('ravitaillements'), donnees.lire('activites', entre(choix), 'id,jour,sport,duree'),
  ]);
  const total = (lignes, n) => Math.round(lignes.reduce((t, l) => t + (apport(l, n) ?? 0), 0));
  const notes = new Map(ravitaillements.map((r) => [r.activite, r]));
  return {
    remarque: 'Seulement ce qui a été noté : un jour sans repas noté n’est pas un jour sans manger.',
    repas: repas.filter((r) => r.lignes.length).map((r) => ({
      jour: r.jour, moment: r.moment, aliments: r.lignes.map((l) => `${l.nom}, ${l.quantite} ${l.unite === 'unite' ? 'unité(s)' : l.unite}`),
      glucides_g: total(r.lignes, 'glucides'), proteines_g: total(r.lignes, 'proteines'), kcal: total(r.lignes, 'kcal'),
    })),
    pendant_l_effort: activites.filter((a) => notes.has(a.id)).map((a) => ({ jour: a.jour, sport: a.sport, duree_min: Math.round(a.duree / 60), ...direRavitaillement(notes.get(a.id), a.duree) })),
  };
}

/** Séance prête à écrire, avec les mêmes règles que la fenêtre de l'app. */
function preparer(s, programmes) {
  const repos = s.sport === 'repos';
  const contenu = repos ? [] : (s.contenu ?? []).map((e) => ({
    repetitions: e.repetitions ?? 1, valeur: e.valeur, unite: e.unite, consigne: e.consigne || null, recup: e.recup ?? null, uniteRecup: e.recup ? e.uniteRecup ?? 's' : null,
  }));
  if (s.programme && s.sport !== 'muscu') throw new ErreurSaisie('Un programme ne va qu’avec le sport muscu.');
  if (s.programme && !programmes.some((p) => p.id === s.programme)) throw new ErreurSaisie(`Programme inconnu : ${s.programme}. Programmes : ${programmes.map((p) => p.id).join(', ') || 'aucun'}.`);
  const estimee = dureeContenu(contenu);
  return {
    jour: s.jour, sport: s.sport, type: (SPORTS[s.sport].types.length && s.type) || null, programme: s.programme || null,
    duree: repos ? null : s.duree ?? (estimee && Math.min(DUREE_MAX, estimee)), cible: repos ? null : s.cible || null, contenu, lieu: s.lieu || null, note: s.note || null,
  };
}

function verifierJour(j, ce) {
  if (j < ce) throw new ErreurSaisie(`Le ${j} est passé : seules les séances d’aujourd’hui (${ce}) et des jours suivants se modifient.`);
  if (ecart(ce, j) > AVANCE_MAX) throw new ErreurSaisie(`Le ${j} est trop loin. Vérifie l’année : nous sommes le ${ce}.`);
}

const confirmer = (s) => ({ jour_nom: jourLong(s.jour), jour: s.jour, ...direSeance(s, null, () => ({})) });

async function ajouterSeances(donnees, { seances }) {
  for (const s of seances) verifierJour(s.jour, donnees.jour);
  const jours = seances.map((s) => s.jour).sort();
  const [programmes, prevues] = await Promise.all([donnees.lire('programmes'), donnees.lire('seances_prevues', entre({ debut: jours[0], fin: jours.at(-1) }))]);
  const pareille = (a, b) => ['jour', 'sport', 'type', 'programme', 'duree', 'cible'].every((c) => (a[c] ?? null) === (b[c] ?? null)) && JSON.stringify(a.contenu.map(ecrireEtape)) === JSON.stringify(b.contenu.map(ecrireEtape));
  const [ajoutees, deja] = [[], []];
  for (const s of seances.map((x) => preparer(x, programmes))) {
    if (prevues.some((p) => pareille(p, s))) { // la même demande envoyée deux fois ne double pas la semaine
      deja.push(s);
      continue;
    }
    ajoutees.push({ ...s, id: crypto.randomUUID(), ordre: rangSuivant([...prevues, ...ajoutees], s.jour), statut: 'prevue' });
  }
  if (ajoutees.length) await donnees.noter('seances_prevues', ajoutees);
  return net({ ajoutees: ajoutees.map(confirmer), deja_presentes: deja.map(({ jour: j, sport, type }) => net({ jour: j, sport, type })), rappel: 'Visibles dans le calendrier de l’app dès sa prochaine ouverture.' });
}

/** Séances à venir désignées par leurs identifiants. */
async function retrouver(donnees, ids) {
  const trouvees = await donnees.lire('seances_prevues', [`id=in.(${ids.join(',')})`]);
  const manquante = ids.find((id) => !trouvees.some((s) => s.id === id));
  if (manquante) throw new ErreurSaisie(`Aucune séance prévue avec l’identifiant ${manquante}. Rien n’a été changé.`);
  for (const s of trouvees) verifierJour(s.jour, donnees.jour);
  return trouvees;
}

const sansTraces = ({ user_id, recu_le, modifie_le, ...ligne }) => ligne;

async function modifierSeance(donnees, { id, ...changements }) {
  if (!Object.keys(changements).length) throw new ErreurSaisie('Indique au moins un changement.');
  const [avant] = await retrouver(donnees, [id]);
  const voulue = { ...avant, ...changements };
  verifierJour(voulue.jour, donnees.jour);
  if (changements.sport && changements.sport !== avant.sport) { // le type, le programme et le contenu d'un autre sport n'ont plus de sens
    for (const c of ['type', 'programme', 'cible', 'contenu']) if (!(c in changements)) voulue[c] = c === 'contenu' ? [] : null;
  }
  if (changements.contenu && !('duree' in changements)) voulue.duree = null; // recalculée d'après le nouveau contenu
  const programmes = await donnees.lire('programmes');
  const preparee = preparer(voulue, programmes);
  if (changements.contenu && preparee.duree === null) preparee.duree = avant.duree;
  const ordre = voulue.jour === avant.jour ? avant.ordre : rangSuivant(await donnees.lire('seances_prevues', [`jour=eq.${voulue.jour}`]), voulue.jour);
  const apres = { ...sansTraces(avant), ...preparee, ordre };
  await donnees.noter('seances_prevues', [apres]);
  return { avant: confirmer(avant), apres: confirmer(apres) };
}

async function supprimerSeances(donnees, { ids }) {
  const uniques = [...new Set(ids)];
  const trouvees = await retrouver(donnees, uniques);
  await donnees.noter('seances_prevues', trouvees.map((s) => ({ ...sansTraces(s), supprime: true })));
  return { supprimees: trouvees.map(confirmer), rappel: 'Pour revenir en arrière, rajoute-les avec ajouter_seances.' };
}

/** Tous les outils. `lecture` : ne change rien ; `efface` : peut faire perdre une saisie. */
export const OUTILS = [
  {
    nom: 'faire_le_point', titre: 'Faire le point', lecture: true, saisie: z.object({}), executer: faireLePoint,
    description: 'À appeler en premier. Date du jour, prochaines courses, bloc en cours, récupération (feu, sommeil, VFC, douleur), charge, volume des 4 dernières semaines, tests, et séances prévues et faites de 7 jours avant à 14 jours après aujourd’hui.',
  },
  {
    nom: 'lire_seances', titre: 'Lire les séances', lecture: true, saisie: periode,
    description: `Séances prévues et activités faites, jour par jour, avec statut, effort, notes, glucides et contraintes du jour (lieu, train). ${PERIODE_MAX} jours au plus. Donne les identifiants utiles aux autres outils.`,
    async executer(donnees, choix) {
      verifier(choix);
      return { journees: await lireJournees(donnees, choix) };
    },
  },
  {
    nom: 'lire_activite', titre: 'Lire une activité', lecture: true, saisie: z.object({ id: z.string().min(1).max(100) }), executer: lireActivite,
    description: 'Détail d’une activité faite : tours ou intervalles, temps par zone de fréquence cardiaque et de puissance.',
  },
  {
    nom: 'lire_evolution', titre: 'Lire l’évolution', lecture: true, saisie: z.object({ semaines: z.number().int().min(1).max(52).default(12) }), executer: lireEvolution,
    description: 'Semaine par semaine : volume par sport et charge. Puis tests de forme (FTP, CSS, 10 km), résultats de course et poids.',
  },
  {
    nom: 'lire_sante', titre: 'Lire la santé', lecture: true, saisie: periode, executer: lireSante,
    description: 'Sommeil, variabilité cardiaque, fréquence cardiaque au repos, poids et douleurs notées, jour par jour.',
  },
  {
    nom: 'lire_musculation', titre: 'Lire la musculation', lecture: true, saisie: periode, executer: lireMusculation,
    description: 'Programmes de musculation avec leurs identifiants, et séries faites sur la période avec les charges.',
  },
  {
    nom: 'lire_nutrition', titre: 'Lire la nutrition', lecture: true, saisie: periode, executer: lireNutrition,
    description: 'Repas notés et glucides pris pendant les séances.',
  },
  {
    nom: 'ajouter_seances', titre: 'Ajouter des séances', lecture: false, saisie: z.object({ seances: z.array(seance).min(1).max(LOT) }), executer: ajouterSeances,
    description: `Ajoute des séances au calendrier, aujourd’hui ou plus tard, ${LOT} au plus à la fois. Regarde d’abord ce qui est déjà prévu ces jours-là. Une séance identique déjà présente n’est pas ajoutée deux fois.`,
  },
  {
    nom: 'modifier_seance', titre: 'Modifier une séance', lecture: false, efface: true, saisie: z.object({ id: z.uuid(), jour: jour.optional(), sport: z.enum(sports).optional(), ...champs }), executer: modifierSeance,
    description: 'Change ou déplace une séance prévue, aujourd’hui ou plus tard. N’envoie que les champs à changer ; null efface un champ.',
  },
  {
    nom: 'supprimer_seances', titre: 'Supprimer des séances', lecture: false, efface: true, saisie: z.object({ ids: z.array(z.uuid()).min(1).max(LOT) }), executer: supprimerSeances,
    description: 'Retire des séances prévues du calendrier, aujourd’hui ou plus tard. Les activités faites ne peuvent pas être supprimées.',
  },
];
