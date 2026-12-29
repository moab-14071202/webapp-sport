// Lecture et écriture des tables, avec la session de la personne.
const PAGE = 1000; // lignes par demande, la limite de la base
const FUSEAU = 'Europe/Paris'; // le serveur vit en temps universel
/** Ordre de lecture de chaque table : complet, pour que deux pages ne se recouvrent pas. */
const ORDRES = {
  seances_prevues: 'jour,ordre,id', jours: 'jour', blocs: 'debut,id', courses: 'jour,id', activites: 'debut,id', suivis: 'activite',
  tests: 'jour,id', mesures: 'jour', ressentis: 'jour', repas: 'jour,moment', ravitaillements: 'activite',
  journal_muscu: 'debut,position,serie', programmes: 'ordre,id', prescriptions: 'programme,position', reglages: 'cle',
};
const SANS_SUPPRESSION = ['programmes', 'prescriptions', 'reglages'];
const DATES = { activites: 'debut', journal_muscu: 'debut' }; // en millisecondes dans les calculs de l'app

/** `jour` : aujourd'hui ; `lire(table, filtres, colonnes)` : lignes en place ; `noter(table, lignes)` : ajoute ou remplace. */
export function ouvrirDonnees({ base, cle, jeton, demander, maintenant }) {
  const entetes = { apikey: cle, Authorization: `Bearer ${jeton}`, 'Content-Type': 'application/json' };

  async function interroger(chemin, options = {}) {
    const reponse = await demander(`${base}/rest/v1/${chemin}`, { ...options, headers: { ...entetes, ...options.headers } });
    if (!reponse.ok) throw new Error(`Base : ${reponse.status} ${(await reponse.text()).slice(0, 200)}`);
    return reponse;
  }

  return {
    jour: maintenant().toLocaleDateString('sv', { timeZone: FUSEAU }),
    async lire(table, filtres = [], colonnes = '*') {
      const parties = [`select=${colonnes}`, `order=${ORDRES[table]}`, ...filtres, ...(SANS_SUPPRESSION.includes(table) ? [] : ['supprime=is.false'])];
      const lignes = [];
      for (let page; !page || page.length === PAGE;) {
        page = await (await interroger(`${table}?${parties.join('&')}&limit=${PAGE}&offset=${lignes.length}`)).json();
        lignes.push(...page);
      }
      const date = DATES[table];
      return date ? lignes.map((l) => (l[date] ? { ...l, [date]: Date.parse(l[date]) } : l)) : lignes;
    },
    async noter(table, lignes) {
      const quand = maintenant().toISOString();
      await interroger(table, {
        method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(lignes.map((l) => ({ ...l, modifie_le: quand }))),
      });
    },
  };
}
