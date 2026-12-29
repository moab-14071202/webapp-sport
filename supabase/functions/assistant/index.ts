// Fonction serveur : ouvre les données d'entraînement à un assistant que la personne a autorisé (protocole MCP).
import { creerAssistant } from './assistant.js';

/** Clé publique du projet : elle ne donne aucun droit sans la session de la personne. */
const clePublique = () => Object.values(JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}'))[0] ?? Deno.env.get('SUPABASE_ANON_KEY');

Deno.serve(creerAssistant({ base: Deno.env.get('SUPABASE_URL'), cle: clePublique() }));
