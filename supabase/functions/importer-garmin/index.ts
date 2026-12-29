// Fonction serveur : importe les activités Garmin de la personne connectée.
// La clé Garmin vit dans les secrets de Supabase (GARMIN_CLE), jamais dans l'app ni dans ce dépôt.
import { creerImport } from './importer.js';

Deno.serve(creerImport({
  cle: Deno.env.get('GARMIN_CLE'),
  base: Deno.env.get('SUPABASE_URL'),
  garmin: 'https://personal.connectapi.garmin.com',
}));
