import { ajouterJours, jourLong } from '../../../socle/dates.js';
import { montrerAvis, ouvrirDialogue } from '../../../socle/dialogue.js';
import { seancesPrevues } from '../../../socle/donnees.js';
import { ICONES } from '../../../socle/icones.js';
import { ecrireDuree } from '../../../socle/sports.js';
import { echapper } from '../../../socle/texte.js';
import { alleger, enRepos, jourLibre, rangSuivant } from '../services/planning.js';
import { nomSeance } from './seance.js';

const proposition = (valeur, titre, detail) => `
  <button class="vers-activite" value="${valeur}"><span class="texte"><b>${titre}</b><span>${detail}</span></span>${ICONES.suivant}</button>`;

/** Propose d'alléger, de décaler ou de remplacer une séance par du repos. Rien ne change sans un choix. `couleur` : feu du jour. */
export async function adapterSeance(seance, programmes, couleur) {
  const toutes = seancesPrevues.lire();
  const nom = nomSeance(seance, programmes);
  const decrire = (jour) => toutes.filter((s) => s.jour === jour && s.sport !== 'repos')
    .map((s) => `${nomSeance(s, programmes)}${s.duree ? `, ${ecrireDuree(s.duree)}` : ''}`).join(' et ');
  const demain = ajouterJours(seance.jour, 1);
  const libre = jourLibre(toutes, seance.jour);
  const legere = alleger(seance, nom);
  const choix = {
    alleger: proposition('alleger', 'Alléger', echapper([legere.duree && `${ecrireDuree(legere.duree)} au lieu de ${ecrireDuree(seance.duree)}`, legere.cible.toLowerCase()].filter(Boolean).join(', '))),
    decaler: proposition(`decaler:${demain}`, 'Décaler à demain', echapper(decrire(demain) ? `Déjà prévu : ${decrire(demain)}` : 'Rien d’autre de prévu'))
      + (libre && libre !== demain ? proposition(`decaler:${libre}`, `Décaler à ${jourLong(libre)}`, 'Premier jour libre') : ''),
    repos: proposition('repos', 'Remplacer par du repos', 'La séance prévue reste écrite dans la note'),
  };
  const ordre = couleur === 'rouge' ? ['repos', 'decaler', 'alleger'] : ['alleger', 'decaler', 'repos'];
  const reponse = await ouvrirDialogue({
    titre: 'Adapter la séance',
    corps: `<p class="quand">${echapper([nom, seance.duree && ecrireDuree(seance.duree), seance.cible].filter(Boolean).join(', '))}</p>
      <div class="lies">${ordre.map((c) => choix[c]).join('')}</div>`,
    pied: '<button class="secondaire" value="">Ne rien changer</button>',
  });
  const [action, jour] = reponse?.action.split(':') ?? [];
  if (action === 'alleger') montrerAvis('Séance allégée.', seancesPrevues.noter([legere]));
  if (action === 'repos') montrerAvis('Séance remplacée par du repos.', seancesPrevues.noter([enRepos(seance, nom)]));
  if (action === 'decaler') montrerAvis(`Séance décalée à ${jourLong(jour)}.`, seancesPrevues.noter([{ ...seance, jour, ordre: rangSuivant(toutes, jour) }]));
}
