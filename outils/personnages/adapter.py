"""Convertit un personnage au squelette humanoïde courant vers celui de l'application.

Usage : python3 -I outils/personnages/adapter.py [malo|ines ...]
Lit outils/personnages/originaux/*.glb et écrit public/personnages/*.glb.
"""
import json
import os
import struct
import sys

import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
from fabriquer import LONGUEUR_JAMBE, SORTIE, base, quaternion  # noqa: E402

TYPES = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
TAILLES = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
DOIGTS = ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')


def lire(chemin):
    octets = open(chemin, 'rb').read()
    n = struct.unpack('<I', octets[12:16])[0]
    return json.loads(octets[20:20 + n]), bytearray(octets[28 + n:])


def lire_acces(g, b, i):
    a = g['accessors'][i]
    v = g['bufferViews'][a['bufferView']]
    assert 'byteStride' not in v and not a.get('normalized'), 'accès non géré'
    debut = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    n = TAILLES[a['type']]
    t = np.frombuffer(bytes(b), TYPES[a['componentType']], a['count'] * n, debut)
    return t.reshape(-1, n)


def doux(t, a, b):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def convertir(nom):
    g, b = lire(os.path.join(ICI, 'originaux', nom + '.glb'))
    peau = g['skins'][0]
    inverses = lire_acces(g, b, peau['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
    os_ = [g['nodes'][j]['name'] for j in peau['joints']]
    p = {n: np.linalg.inv(m)[:3, 3] for n, m in zip(os_, inverses)}  # positions de liaison

    # nom -> (parent, position, rotation de liaison)
    droit = np.eye(3)
    art = {
        'bassin': (None, p['Hips'], droit), 'lombaire': ('bassin', p['Spine'], droit),
        'thorax': ('lombaire', p['Chest'], droit), 'cou': ('thorax', p['Neck'], droit), 'tete': ('cou', p['Head'], droit),
    }
    vers = {'Hips': 'bassin', 'Spine': 'lombaire', 'Spine1': 'lombaire', 'Chest': 'thorax', 'Neck': 'cou', 'Head': 'tete', 'Ponytail': 'tete'}
    partages = {}  # os source -> (articulation, aide, début, fin, l'aide est-elle en haut du segment)
    for c, l, s in (('G', 'Left', 1), ('D', 'Right', -1)):
        epaule, coude, main = p[l + 'Arm'], p[l + 'ForeArm'], p[l + 'Hand']
        charniere = np.cross(coude - epaule, [0, 0, 1])  # le coude plie vers l'avant
        rb, ra = base(charniere, epaule - coude), base(charniere, coude - main)
        art[f'clavicule{c}'] = ('thorax', p[l + 'Shoulder'], droit)
        art[f'epauleAide{c}'] = art[f'epaule{c}'] = (f'clavicule{c}', epaule, rb)
        art[f'coude{c}'] = (f'epaule{c}', coude, ra)
        art[f'torsion{c}'] = (f'coude{c}', (coude + main) / 2, ra)
        index, auri = p[l + 'HandIndex1'], p[l + 'HandPinky1']
        dos = np.cross(index - main, auri - main)
        dos = dos * np.sign(dos[0])  # X local : dos de la main à gauche, paume à droite
        art[f'poignet{c}'] = (f'coude{c}', main, base(dos, main - (index + auri) / 2))
        for d, doigt in enumerate(DOIGTS, 1):
            pts = [p[f'{l}Hand{doigt}{k}'] for k in (1, 2, 3)]
            pts.append(2 * pts[2] - pts[1])
            for k in (1, 2, 3):
                parent = f'poignet{c}' if k == 1 else f'doigt{d}{k - 1}{c}'
                art[f'doigt{d}{k}{c}'] = (parent, pts[k - 1], base(dos, pts[k - 1] - pts[k]))
                vers[f'{l}Hand{doigt}{k}'] = f'doigt{d}{k}{c}'
        hanche, genou, cheville, orteils = (p[l + n] for n in ('UpLeg', 'Leg', 'Foot', 'ToeBase'))
        cote = np.array([1.0, 0, 0])
        rc = base(cote, hanche - genou)
        art[f'hancheAide{c}'] = art[f'hanche{c}'] = ('bassin', hanche, rc)
        art[f'genou{c}'] = (f'hanche{c}', genou, base(cote, genou - cheville))
        rp = base(np.cross([0, 1, 0], (orteils - cheville) * [1, 0, 1]), np.array([0, 1.0, 0]))
        art[f'cheville{c}'] = (f'genou{c}', cheville, rp)
        art[f'orteils{c}'] = (f'cheville{c}', orteils, rp)
        vers.update({l + 'Shoulder': f'clavicule{c}', l + 'Hand': f'poignet{c}', l + 'Leg': f'genou{c}',
                     l + 'Foot': f'cheville{c}', l + 'ToeBase': f'orteils{c}'})
        partages[l + 'Arm'] = (f'epaule{c}', f'epauleAide{c}', epaule, coude, True)
        partages[l + 'UpLeg'] = (f'hanche{c}', f'hancheAide{c}', hanche, genou, True)
        partages[l + 'ForeArm'] = (f'coude{c}', f'torsion{c}', coude, main, False)

    prims = [q for m in g['meshes'] for q in m['primitives']]
    queue = os_.index('Ponytail')
    if any((lire_acces(g, b, q['attributes']['WEIGHTS_0']) * (lire_acces(g, b, q['attributes']['JOINTS_0']) == queue)).sum() > 0 for q in prims):
        art['queue'] = ('tete', p['Ponytail'], droit)
        vers['Ponytail'] = 'queue'
    noms = list(art)
    index = {n: i for i, n in enumerate(noms)}

    long = lambda a, c: np.linalg.norm(art[a][1] - art[c][1])
    e = LONGUEUR_JAMBE / (long('hancheG', 'genouG') + long('genouG', 'chevilleG') + art['chevilleG'][1][1])
    centre = art['bassin'][1] * [1, 0, 1]
    place = lambda a: (a - centre) * e

    ajouts = []

    def nouveau(a, genre, code, bornes=False):
        a = np.ascontiguousarray(a, TYPES[code])
        g['bufferViews'].append({'buffer': 0, 'byteLength': a.nbytes})
        ajouts.append((len(g['bufferViews']) - 1, a.tobytes()))
        d = {'bufferView': len(g['bufferViews']) - 1, 'componentType': code, 'count': len(a), 'type': genre}
        if bornes:
            d['min'], d['max'] = a.min(axis=0).tolist(), a.max(axis=0).tolist()
        g['accessors'].append(d)
        return len(g['accessors']) - 1

    for q in prims:
        at = q['attributes']
        pos = lire_acces(g, b, at['POSITION']).astype(float)
        j, w = lire_acces(g, b, at['JOINTS_0']), lire_acces(g, b, at['WEIGHTS_0']).astype(float)
        total = np.zeros((len(pos), len(noms)))
        for k, source in enumerate(os_):
            pk = (w * (j == k)).sum(axis=1)
            if not pk.any():
                continue
            if source in partages:
                principal, aide, haut, bas, en_haut = partages[source]
                t = (pos - haut) @ (bas - haut) / ((bas - haut) @ (bas - haut))
                part = 1 - doux(t, 0.1, 0.6) if en_haut else doux(t, 0.3, 0.85)
                total[:, index[principal]] += pk * (1 - part)
                total[:, index[aide]] += pk * part
            else:
                total[:, index[vers[source]]] += pk
        ordre = np.argsort(-total, axis=1)[:, :4]
        poids = np.take_along_axis(total, ordre, axis=1)
        poids /= poids.sum(axis=1, keepdims=True)
        at['POSITION'] = nouveau(place(pos), 'VEC3', 5126, True)
        at['JOINTS_0'] = nouveau(np.where(poids > 0, ordre, 0), 'VEC4', 5121)
        at['WEIGHTS_0'] = nouveau(poids, 'VEC4', 5126)

    noeuds, mats = [], []
    for n in noms:
        parent, pos, r = art[n]
        t = place(pos) if parent is None else art[parent][2].T @ ((pos - art[parent][1]) * e)
        noeud = {'name': n, 'translation': np.round(t, 6).tolist()}
        if n.startswith('doigt'):
            noeud['rotation'] = quaternion(art[parent][2].T @ r)
        noeuds.append(noeud)
        if parent:
            noeuds[index[parent]].setdefault('children', []).append(index[n])
        m = np.eye(4)
        m[:3, :3], m[:3, 3] = r.T, -r.T @ place(pos)
        mats.append(m.T.ravel())
    racines = [0]
    for m, maillage in enumerate(g['meshes']):
        maillage['name'] = maillage.get('name', f'maillage{m}').lower()
        noeuds.append({'name': next(n['name'] for n in g['nodes'] if n.get('mesh') == m).lower(), 'mesh': m, 'skin': 0})
        racines.append(len(noeuds) - 1)
    g['nodes'], g['scenes'] = noeuds, [{'nodes': racines}]
    g['skins'] = [{'joints': list(range(len(noms))), 'skeleton': 0, 'inverseBindMatrices': nouveau(np.array(mats), 'MAT4', 5126)}]

    # Ne garde que les données encore utilisées.
    utiles = sorted({x for q in prims for x in [*q['attributes'].values(), q['indices']]} | {g['skins'][0]['inverseBindMatrices']})
    rang = {a: i for i, a in enumerate(utiles)}
    for q in prims:
        q['indices'] = rang[q['indices']]
        q['attributes'] = {k: rang[a] for k, a in q['attributes'].items()}
    g['skins'][0]['inverseBindMatrices'] = rang[g['skins'][0]['inverseBindMatrices']]
    g['accessors'] = [g['accessors'][a] for a in utiles]
    neufs, sortie, vues, deja = dict(ajouts), bytearray(), [], {}
    for porteur in [*g['accessors'], *g.get('images', [])]:
        v = porteur['bufferView']
        if v not in deja:
            ancienne = g['bufferViews'][v]
            debut = ancienne.get('byteOffset', 0)
            contenu = neufs.get(v) or bytes(b[debut:debut + ancienne['byteLength']])
            sortie += b'\0' * (-len(sortie) % 4)
            deja[v] = len(vues)
            vues.append({**ancienne, 'byteOffset': len(sortie)})
            sortie += contenu
        porteur['bufferView'] = deja[v]
    sortie += b'\0' * (-len(sortie) % 4)
    g['bufferViews'], g['buffers'] = vues, [{'byteLength': len(sortie)}]
    g['asset'] = {'version': '2.0', 'copyright': 'CC0-1.0'}
    entete = json.dumps(g, separators=(',', ':'), ensure_ascii=False).encode()
    entete += b' ' * (-len(entete) % 4)
    chemin = os.path.join(SORTIE, nom + '.glb')
    with open(chemin, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(entete) + len(sortie)))
        f.write(struct.pack('<I4s', len(entete), b'JSON') + entete + struct.pack('<I4s', len(sortie), b'BIN\0') + sortie)
    print(f'{nom} : échelle {e:.3f}, {len(noms)} articulations, {os.path.getsize(chemin) / 1e6:.1f} Mo')


for nom in sys.argv[1:] or ('malo', 'ines'):
    convertir(nom)
