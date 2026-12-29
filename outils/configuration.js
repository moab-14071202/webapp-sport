// Contrôle de l'adresse et de la clé de la base avant de construire l'app.

/** Rôle inscrit dans une clé de l'ancien format (JWT), ou undefined. */
function roleDe(cle) {
  try {
    return JSON.parse(Buffer.from(cle.split('.')[1], 'base64url')).role;
  } catch {
    return undefined;
  }
}

/** Refuse une configuration absente, et surtout une clé secrète : tout ce qui est construit est public. */
export function verifierConfiguration({ VITE_SUPABASE_URL: adresse, VITE_SUPABASE_CLE_PUBLIQUE: cle }) {
  if (!adresse || !cle) throw new Error('VITE_SUPABASE_URL et VITE_SUPABASE_CLE_PUBLIQUE sont à renseigner : voir README.md, « Base de données ».');
  if (!URL.canParse(adresse)) throw new Error('VITE_SUPABASE_URL n’est pas une adresse valide.');
  if (!cle.startsWith('sb_publishable_') && roleDe(cle) !== 'anon') {
    throw new Error('VITE_SUPABASE_CLE_PUBLIQUE n’est pas une clé publique. Ne mets jamais la clé secrète ici.');
  }
}
