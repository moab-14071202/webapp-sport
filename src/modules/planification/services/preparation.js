// Frise de la préparation d'une course, semaine par semaine : fonction sans effet.
import { ajouterJours, ecart, lundi } from '../../../socle/dates.js';

/**
 * Semaines qui mènent à une course : { blocs, semaines: [{ lundi, minutes, etat, bloc, debut }] }, ou des listes vides sans bloc d’entraînement.
 * `etat` : `fait`, `ici` ou `reste` ; `bloc` : rang dans `blocs` ou null ; `debut` : vrai à la première semaine d'un bloc.
 * `faites` et `prevues` : Map(lundi → minutes) ; `precedente` : jour de la dernière course passée, où commence la préparation.
 */
export function semainesPreparation({ course, blocs, precedente = '', jour, faites, prevues }) {
  const siens = blocs.filter((b) => b.fin > precedente && b.debut <= course).sort((a, b) => a.debut.localeCompare(b.debut));
  if (!siens.length) return { blocs: [], semaines: [] };
  const premier = lundi(siens[0].debut);
  const ici = lundi(jour);
  const n = ecart(premier, lundi(course)) / 7 + 1;
  const vus = new Set();
  const semaines = Array.from({ length: n }, (_, i) => {
    const l = ajouterJours(premier, 7 * i);
    const rang = siens.findLastIndex((b) => b.debut <= ajouterJours(l, 6) && b.fin >= l);
    const debut = rang >= 0 && !vus.has(rang);
    if (debut) vus.add(rang);
    const etat = l < ici ? 'fait' : l === ici ? 'ici' : 'reste';
    return { lundi: l, minutes: (etat === 'fait' ? faites.get(l) : Math.max(faites.get(l) ?? 0, prevues.get(l) ?? 0)) ?? 0, etat, bloc: rang < 0 ? null : rang, debut };
  });
  return { blocs: siens, semaines };
}
