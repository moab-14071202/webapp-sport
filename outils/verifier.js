// Contrôle de exercises.json et des postures : npm run verifier
import { readFileSync } from 'node:fs';
import { Box3, Quaternion, Vector3 } from 'three';
import { creerSquelette } from '../src/mannequin/squelette.js';
import { habiller } from '../src/mannequin/corps.js';
import { Lecteur } from '../src/mannequin/lecteur.js';

const donnees = JSON.parse(readFileSync(new URL('../public/exercises.json', import.meta.url)));
const DEG = 180 / Math.PI;
const LIMITES = {
  dos: 10, // flexion, inclinaison ou rotation cumulée de la colonne
  genou: [0, 140],
  coude: [0, 150],
  cheville: [-50, 35],
  hanche: [-20, 125],
  ecartGenou: 0.03, // m, genou hors du plan du pied
  sol: -0.004, // m
  appui: 0.002, // m
};
const erreurs = [];
const refuser = (ou, message) => erreurs.push(`${ou} : ${message}`);

for (const p of donnees.programmes) {
  for (const e of p.exercices) {
    const ou = `${p.id} / ${e.exercice}`;
    if (!donnees.exercices[e.exercice]) refuser(ou, 'exercice inconnu');
    if (!(e.series > 0)) refuser(ou, 'séries manquantes');
    if (![e.repetitions, e.duree, e.distance].some((n) => n > 0)) refuser(ou, 'répétitions, durée ou distance manquante');
    if (!e.pointCle) refuser(ou, 'point clé manquant');
  }
}
for (const [id, e] of Object.entries(donnees.exercices)) {
  if (!donnees.animations[e.animation]) refuser(id, 'animation inconnue');
  if (e.erreurs?.length !== 2) refuser(id, 'il faut 2 erreurs fréquentes');
}

const pos = (o) => o.getWorldPosition(new Vector3());

for (const [id, animation] of Object.entries(donnees.animations)) {
  const os = habiller(creerSquelette());
  const lecteur = new Lecteur(os, animation);
  const mesures = {};
  const noter = (nom, valeur) => {
    const m = (mesures[nom] ??= [Infinity, -Infinity]);
    m[0] = Math.min(m[0], valeur);
    m[1] = Math.max(m[1], valeur);
  };
  const N = 80;
  for (let i = 0; i < N; i++) {
    lecteur.placer((i / N) * lecteur.duree);
    for (const axe of ['x', 'y', 'z']) noter('dos', (os.lombaire.rotation[axe] + os.thorax.rotation[axe]) * DEG);
    for (const c of ['G', 'D']) {
      noter('genou', os[`genou${c}`].rotation.x * DEG);
      noter('coude', -os[`coude${c}`].rotation.x * DEG);
      noter('cheville', -os[`cheville${c}`].rotation.x * DEG);
      noter('hanche', -os[`hanche${c}`].rotation.x * DEG);
      const cheville = os[`cheville${c}`];
      const lateral = new Vector3(1, 0, 0).applyQuaternion(cheville.getWorldQuaternion(new Quaternion()));
      noter('ecartGenou', pos(os[`genou${c}`]).sub(pos(cheville)).dot(lateral));
    }
    for (const a of animation.appuis ?? []) {
      const pied = a.membre.startsWith('pied');
      const c = a.membre.slice(-1);
      const point = pied
        ? os[`cheville${c}`].localToWorld(new Vector3(0, -0.075, 0))
        : pos(os[`poignet${c}`]);
      noter('appui', point.distanceTo(new Vector3().fromArray(a.position)));
    }
    for (const [nom, o] of Object.entries(os)) {
      for (const m of o.children.filter((e) => e.isMesh)) {
        const bas = new Box3().setFromObject(m, true).min.y;
        noter('sol', bas);
        noter(`bas ${nom}`, bas);
      }
    }
  }
  const lire = (nom) => mesures[nom].map((n) => n.toFixed(3)).join(' à ');
  console.log(`\n${id} (${lecteur.duree} s)`);
  for (const nom of Object.keys(mesures)) if (!nom.startsWith('bas ') || process.argv.includes('--detail')) console.log(`  ${nom.padEnd(14)} ${lire(nom)}`);
  const entre = (nom, min, max) => {
    if (mesures[nom] && (mesures[nom][0] < min || mesures[nom][1] > max)) refuser(id, `${nom} hors limites (${lire(nom)})`);
  };
  entre('dos', -LIMITES.dos, LIMITES.dos);
  for (const nom of ['genou', 'coude', 'cheville', 'hanche']) entre(nom, ...LIMITES[nom]);
  entre('ecartGenou', -LIMITES.ecartGenou, LIMITES.ecartGenou);
  entre('sol', LIMITES.sol, Infinity);
  entre('appui', 0, LIMITES.appui);
}

if (erreurs.length) {
  console.error('\nÀ corriger :\n' + erreurs.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}
console.log('\nTout est conforme.');
