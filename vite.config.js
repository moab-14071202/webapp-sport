import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { verifierConfiguration } from './outils/configuration.js';

export default defineConfig(({ command, mode }) => {
  if (command === 'build') verifierConfiguration(loadEnv(mode, process.cwd()));
  return {
    base: './', // chemins relatifs : l'app fonctionne aussi dans le sous-dossier de GitHub Pages
    build: { chunkSizeWarningLimit: 1000 }, // la 3D pèse l'essentiel, et tous les écrans s'en servent
    plugins: [
      VitePWA({
        registerType: 'prompt', // la mise à jour attend l'accueil, voir src/socle/horsligne.js
        injectRegister: false,
        manifest: {
          id: './',
          name: 'Horizon',
          short_name: 'Horizon',
          description: 'Entraînement de triathlon, musculation animée en 3D, santé et nutrition.',
          lang: 'fr',
          start_url: './',
          scope: './',
          display: 'standalone',
          background_color: '#f8f7f3',
          theme_color: '#f8f7f3',
          icons: [
            { src: 'icones/horizon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icones/horizon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icones/horizon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          navigateFallbackDenylist: [/\/oauth\//], // page d'accord des assistants : une adresse à part, à lire sur le réseau
          clientsClaim: true, // dès la première visite, les fichiers viennent de la réserve
          globPatterns: ['**/*.{html,js,css,json,glb,svg,png,woff2}'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024, // un personnage pèse environ 2 Mo
        },
      }),
    ],
  };
});
