let contexte = null;

/** À appeler pendant un appui : les navigateurs mobiles bloquent le son sinon. */
export function preparerSon() {
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!Audio) return;
  contexte ??= new Audio();
  if (contexte.state !== 'running') contexte.resume();
}

/** Trois notes courtes, la dernière plus aiguë. */
export function biper() {
  navigator.vibrate?.([120, 80, 120, 80, 250]);
  if (!contexte) return;
  [[0, 740], [0.18, 740], [0.36, 1110]].forEach(([retard, frequence]) => {
    const debut = contexte.currentTime + retard;
    const note = contexte.createOscillator();
    const volume = contexte.createGain();
    note.frequency.value = frequence;
    volume.gain.setValueAtTime(0.0001, debut);
    volume.gain.exponentialRampToValueAtTime(0.35, debut + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.0001, debut + 0.16);
    note.connect(volume).connect(contexte.destination);
    note.start(debut);
    note.stop(debut + 0.18);
  });
}
