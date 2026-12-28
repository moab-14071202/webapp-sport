let contexte = null;

/** À appeler pendant un appui : les navigateurs mobiles bloquent le son sinon. */
export function preparerSon() {
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!Audio) return;
  contexte ??= new Audio();
  if (contexte.state !== 'running') contexte.resume();
}

const SIGNAUX = {
  fin: { notes: [[0, 740], [0.18, 740], [0.36, 1110]], vibration: [120, 80, 120, 80, 250] },
  debut: { notes: [[0, 990]], vibration: [200] },
};

/** Fin : trois notes courtes, la dernière plus aiguë. Début : une seule. */
export function biper(signal = 'fin') {
  const { notes, vibration } = SIGNAUX[signal];
  navigator.vibrate?.(vibration);
  if (!contexte) return;
  notes.forEach(([retard, frequence]) => {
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
