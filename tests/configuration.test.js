import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifierConfiguration } from '../outils/configuration.js';

const VITE_SUPABASE_URL = 'https://exemple.supabase.co';
const jeton = (role) => `x.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.x`;
const essayer = (cle) => () => verifierConfiguration({ VITE_SUPABASE_URL, VITE_SUPABASE_CLE_PUBLIQUE: cle });

test('les clés publiques passent, ancien et nouveau format', () => {
  assert.doesNotThrow(essayer('sb_publishable_abc'));
  assert.doesNotThrow(essayer(jeton('anon')));
});

test('une clé secrète, inconnue ou absente bloque la construction', () => {
  for (const cle of ['sb_secret_abc', jeton('service_role'), 'abc', '']) assert.throws(essayer(cle));
});
