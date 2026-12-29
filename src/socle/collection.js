import { cleLigne, lignesNouvelles } from './fusion.js';

const attendre = (requete) => new Promise((suite, echec) => {
  requete.onsuccess = () => suite(requete.result);
  requete.onerror = () => echec(requete.error);
});

/**
 * Lignes d'une table, gardées sur l'appareil dans une base IndexedDB et en mémoire, pour que les écrans lisent sans attendre.
 * `nom` : base IndexedDB ; `table` : table Supabase ; `cles` : colonnes qui repèrent une ligne ;
 * `instants` : colonnes d'heure, en millisecondes sur l'appareil ; `vide` : valeurs d'une ligne neuve.
 */
export function creerCollection({ nom, table, cles, instants = [], vide = {} }) {
  const lignes = new Map();
  const abonnes = new Set();
  const cle = (ligne) => cleLigne(ligne, cles);
  let recuJusque = null; // heure de la base, dernière ligne reçue
  let stock = null; // absent : les données valent pour cette visite
  const brouillon = `${nom}.brouillon`; // stockage local : lignes pas encore dans IndexedDB
  let enEcriture = [];
  const autresOnglets = globalThis.BroadcastChannel && new BroadcastChannel(`webapp-sport.${table}`);

  function ecrire(action) {
    if (!stock) return Promise.resolve();
    return new Promise((suite, echec) => {
      const transaction = stock.transaction(['lignes', 'etat'], 'readwrite');
      transaction.oncomplete = suite;
      transaction.onabort = () => echec(transaction.error);
      action(transaction.objectStore('lignes'), transaction.objectStore('etat'));
    }).catch((erreur) => console.error(`${table} : non enregistré sur l’appareil.`, erreur));
  }

  /**
   * IndexedDB écrit en arrière-plan : une app fermée aussitôt perdrait la saisie. Le stockage local, lui, écrit sur-le-champ.
   * Il ne garde que les modifications de cet appareil, le temps de leur écriture.
   */
  function noterBrouillon() {
    try {
      if (enEcriture.length) localStorage.setItem(brouillon, JSON.stringify(enEcriture.flat()));
      else localStorage.removeItem(brouillon);
    } catch { /* stockage plein ou refusé : IndexedDB suffit presque toujours */ }
  }

  async function rangerSaisie(nouvelles) {
    enEcriture.push(nouvelles);
    noterBrouillon();
    await ranger(nouvelles);
    enEcriture = enEcriture.filter((n) => n !== nouvelles);
    noterBrouillon();
  }

  async function reprendreBrouillon() {
    const oubliees = JSON.parse(localStorage.getItem(brouillon) ?? '[]').filter((l) => !(lignes.get(cle(l))?.date >= l.date));
    if (oubliees.length) await ranger(oubliees);
    localStorage.removeItem(brouillon);
  }

  function ranger(nouvelles) {
    for (const l of nouvelles) lignes.set(cle(l), l);
    autresOnglets?.postMessage(nouvelles);
    return ecrire((rangement) => { for (const l of nouvelles) rangement.put(l, cle(l)); });
  }

  if (autresOnglets) {
    autresOnglets.onmessage = ({ data }) => {
      if (!data) return lignes.clear(); // déconnexion
      for (const l of data) if (!(lignes.get(cle(l))?.date > l.date)) lignes.set(cle(l), l);
    };
  }

  /** Note des lignes, neuves ou changées. Renvoie une fonction qui remet les précédentes. */
  function noter(nouvelles) {
    const maintenant = Date.now();
    const avant = nouvelles.map((l) => lignes.get(cle(l)) ?? { ...vide, ...l, supprime: true });
    rangerSaisie(nouvelles.map((l) => ({
      ...vide, supprime: false, ...l, date: Math.max(maintenant, (lignes.get(cle(l))?.date ?? 0) + 1), attente: true,
    })));
    for (const prevenir of abonnes) prevenir();
    return () => { noter(avant); };
  }

  return {
    table,
    cles,
    instants,
    /** À appeler une fois au démarrage, avant toute lecture. */
    async ouvrir() {
      try {
        const demande = indexedDB.open(nom, 1);
        demande.onupgradeneeded = () => {
          demande.result.createObjectStore('lignes');
          demande.result.createObjectStore('etat');
        };
        stock = await attendre(demande);
        const lecture = stock.transaction(['lignes', 'etat']);
        const [toutes, jusque] = await Promise.all([
          attendre(lecture.objectStore('lignes').getAll()),
          attendre(lecture.objectStore('etat').get('recuJusque')),
        ]);
        for (const l of toutes) lignes.set(cle(l), l);
        recuJusque = jusque ?? null;
        await reprendreBrouillon();
      } catch (erreur) {
        console.warn(`${table} : données gardées en mémoire seulement.`, erreur);
      }
    },
    lire: () => [...lignes.values()].filter((l) => !l.supprime),
    /** Ligne repérée par ses clés, ou undefined. */
    trouver(repere) {
      const ligne = lignes.get(cle(repere));
      return ligne?.supprime ? undefined : ligne;
    },
    noter,
    /** Les lignes restent, marquées : les autres appareils doivent apprendre leur suppression. */
    supprimer: (choisies) => noter(choisies.map((l) => ({ ...l, supprime: true }))),
    /** Appelle `fonction` à chaque modification faite sur cet appareil. Renvoie une fonction d'arrêt. */
    surModification(fonction) {
      abonnes.add(fonction);
      return () => abonnes.delete(fonction);
    },
    enAttente: () => [...lignes.values()].filter((l) => l.attente),
    /** Après l'envoi, seules les lignes inchangées depuis quittent l'attente. */
    confirmer: (envoyees) => ranger(envoyees
      .filter((l) => lignes.get(cle(l))?.date === l.date)
      .map(({ attente, ...l }) => l)),
    dernierRecu: () => recuJusque,
    /** Intègre les lignes de la base. Renvoie vrai si l'une d'elles apporte du nouveau. */
    async recevoir(recues, jusque) {
      const nouvelles = lignesNouvelles(lignes, recues, cles);
      if (nouvelles.length) await ranger(nouvelles);
      if (jusque !== recuJusque) {
        recuJusque = jusque;
        await ecrire((_, etat) => { etat.put(jusque, 'recuJusque'); });
      }
      return nouvelles.length > 0;
    },
    vider() {
      lignes.clear();
      recuJusque = null;
      enEcriture = [];
      noterBrouillon();
      autresOnglets?.postMessage(null);
      return ecrire((rangement, etat) => {
        rangement.clear();
        etat.clear();
      });
    },
  };
}
