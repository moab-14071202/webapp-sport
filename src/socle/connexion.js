import { createClient } from '@supabase/supabase-js';
import { ecrireReserve, lireReserve, viderReserve } from './reserve.js';

const URL_BASE = import.meta.env.VITE_SUPABASE_URL;
const CLE_PUBLIQUE = import.meta.env.VITE_SUPABASE_CLE_PUBLIQUE;
const SESSION = 'webapp-sport.session';

export const baseConfiguree = Boolean(URL_BASE && CLE_PUBLIQUE);

export const base = baseConfiguree && createClient(URL_BASE, CLE_PUBLIQUE, {
  auth: { storageKey: SESSION, detectSessionInUrl: false }, // l'adresse sert déjà à la navigation
});

/** Vrai si l'appareil a gardé une session, même sans réseau pour la renouveler. */
export function sessionGardee() {
  try {
    return Boolean(lireReserve().compte && localStorage.getItem(SESSION));
  } catch {
    return false;
  }
}

/** Connecte le compte. Renvoie un message d'erreur, ou null si tout va bien. */
export async function connecter(email, motDePasse) {
  const { data, error } = await base.auth.signInWithPassword({ email, password: motDePasse });
  if (error) {
    if (error.code === 'invalid_credentials') return 'Adresse ou mot de passe incorrect.';
    if (error.status === 429) return 'Trop d’essais. Attends quelques minutes, puis réessaie.';
    if (!error.status || error.status >= 500) return 'La base ne répond pas. Vérifie ta connexion internet, puis réessaie.';
    return `Connexion refusée : ${error.message}`;
  }
  const { compte } = lireReserve();
  if (compte && compte.id !== data.user.id) viderReserve(); // les données d'un compte ne passent pas à un autre
  ecrireReserve({ compte: { id: data.user.id, email: data.user.email } });
  return null;
}

/** Ferme la session et efface les données de l'appareil. */
export async function deconnecter() {
  await base.auth.signOut({ scope: 'local' });
  viderReserve();
}

/** Session fermée par la base ou dans un autre onglet. */
export const surSessionFermee = (fonction) => base.auth.onAuthStateChange((evenement) => {
  if (evenement === 'SIGNED_OUT') fonction();
});
