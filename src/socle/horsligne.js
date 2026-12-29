import { registerSW } from 'virtual:pwa-register';

let appliquer = null; // présent quand une nouvelle version est prête
let surAccueil = false;
let prepare = false;

/** Met l'app en réserve sur l'appareil, puis surveille les nouvelles versions. */
export function preparerHorsLigne() {
  if (prepare) return;
  prepare = true;
  const installer = registerSW({
    onNeedRefresh() {
      appliquer = () => installer(true); // active la nouvelle version et recharge la page
      if (surAccueil) appliquer();
    },
  });
  navigator.storage?.persist?.().catch(() => {}); // demande au navigateur de ne pas vider la réserve
}

/** Une mise à jour recharge la page : on ne le fait qu'à l'accueil, jamais en pleine séance. */
export function signalerAccueil(oui) {
  surAccueil = oui;
  if (oui) appliquer?.();
}

/** Se résout quand tous les fichiers sont en réserve ; jamais si le navigateur ne le permet pas. */
export const reserveComplete = () => navigator.serviceWorker?.ready ?? new Promise(() => {});
