"""Fabrique les personnages de l'application (fichiers .glb).

Usage : python3 -I outils/personnages/fabriquer.py DOSSIER_SOURCES [nolan|maya|malo|ines ...]

DOSSIER_SOURCES contient les modèles MakeHuman, diffusés sous licence CC0 :
  mh/    base.obj, default.mhskel, default_weights.mhw et targets/
  pack/  contenu de makehuman_system_assets_cc0.zip
Malo et Inés suivent en plus les portraits de face du dossier portraits/.
Dépendances : numpy et Pillow.
"""
import io
import json
import os
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from portrait import Portrait, cuire, lisse  # noqa: E402

RACINE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SORTIE = os.path.join(RACINE, 'public', 'personnages')
SRC = sys.argv[1] if len(sys.argv) > 1 else ''

LONGUEUR_JAMBE = 0.915  # m, de la hanche au sol : échelle commune aux animations

PERSONNAGES = {
    'nolan': {
        'genre': 'male',
        'origines': {'caucasian': 0.85, 'african': 0.15},
        'muscle': 0.62, 'minceur': 0.35, 'taille': 0.04, 'proportions': 0.75,
        'details': {
            'head/head-rectangular': 0.35, 'chin/chin-width-incr': 0.3, 'chin/chin-prominent-incr': 0.25,
            'cheek/l-cheek-bones-incr': 0.3, 'cheek/r-cheek-bones-incr': 0.3,
            'nose/nose-hump-incr': 0.2, 'nose/nose-width2-decr': 0.2, 'eyebrows/eyebrows-trans-down': 0.25,
            'mouth/mouth-angles-up': 0.35, 'neck/neck-scale-horiz-incr': 0.2, 'torso/torso-vshape-incr': 0.35, 'stomach/stomach-tone-incr': 0.4,
        },
        'peau': ('skins/young_caucasian_male/young_lightskinned_male_diffuse.png', (0.93, 0.83, 0.75)),
        'barbe': 0.42,
        'cheveux': ('hair/short02/short02', (0.62, 0.55, 0.5)),
        'sourcils': ('eyebrows/eyebrow001/eyebrow001', (0.55, 0.45, 0.4)),
        'cils': 'eyelashes/eyelashes01/eyelashes01',
        'yeux': 'eyes/materials/brownlight_eye.png',
        'tenue': 'clothes/male_casualsuit06/male_casualsuit06',
        'gommer': [(50, 22, 108, 66), (125, 22, 215, 78), (230, 40, 256, 66)],  # logos, sur 330 px
        'couleurs': {'haut': '#d9d3c6', 'bas': '#262d30'},
        'short': 0.085,
        'chaussures': 'clothes/shoes05/shoes05',
    },
    'maya': {
        'genre': 'female',
        'origines': {'caucasian': 0.5, 'african': 0.3, 'asian': 0.2},
        'muscle': 0.66, 'minceur': 0.35, 'taille': 0.2, 'proportions': 0.8,
        'details': {
            'head/head-oval': 0.5, 'cheek/l-cheek-bones-incr': 0.35, 'cheek/r-cheek-bones-incr': 0.35,
            'nose/nose-width2-decr': 0.35, 'nose/nose-scale-horiz-decr': 0.35, 'nose/nose-point-up': 0.2,
            'mouth/mouth-lowerlip-volume-incr': 0.2, 'mouth/mouth-angles-up': 0.45, 'eyebrows/eyebrows-angle-up': 0.5, 'eyes/l-eye-scale-incr': 0.2, 'eyes/r-eye-scale-incr': 0.2,
            'eyes/l-eye-corner2-up': 0.25, 'eyes/r-eye-corner2-up': 0.25, 'stomach/stomach-tone-incr': 0.5,
        },
        'peau': ('skins/young_caucasian_female/young_lightskinned_female_diffuse.png', (0.86, 0.73, 0.64)),
        'cheveux': ('hair/ponytail01/ponytail01', (0.30, 0.27, 0.30)),
        'attache': [0, 0.87, -0.95],  # élastique de la queue-de-cheval, depuis l'articulation de la tête (dm)
        'sourcils': ('eyebrows/eyebrow002/eyebrow002', (0.4, 0.33, 0.3)),
        'cils': 'eyelashes/eyelashes02/eyelashes02',
        'yeux': 'eyes/materials/brown_eye.png',
        'tenue': 'clothes/female_sportsuit01/female_sportsuit01',
        'legging': True,  # taille haute : celui de la tenue descend trop en position assise
        'couleurs': {'haut': '#c4593a', 'bas': '#2a2f36'},
        'chaussures': 'clothes/shoes05/shoes05',
    },
    'malo': {
        'genre': 'male',
        'origines': {'caucasian': 1},
        'muscle': 0.64, 'minceur': 0.45, 'taille': 0.15, 'proportions': 0.9,
        'details': {
            'head/head-rectangular': 0.2, 'nose/nose-hump-incr': 0.1, 'torso/torso-vshape-incr': 0.15,
            'neck/neck-scale-horiz-incr': 0.3, 'stomach/stomach-tone-incr': 0.4,
        },
        'peau': ('skins/young_caucasian_male/young_lightskinned_male_diffuse.png', (1, 1, 1)),
        'portrait': (503, {
            'oeilExt': (315, 460), 'oeilInt': (438, 468), 'paupiereHaut': (376, 434), 'paupiereBas': (376, 472),
            'aile': (430, 610), 'narine': (503, 638), 'racine': (503, 455), 'bouche': (398, 723), 'arc': (478, 702),
            'levreHaut': (503, 706), 'levres': (503, 724), 'levreBas': (503, 768), 'menton': (503, 922),
            'menton2': (397, 900), 'machoire': (307, 838), 'machoire2': (260, 772), 'joue': (246, 690), 'joue2': (242, 640),
            'oreille': (158, 455), 'lobe': (222, 652), 'oreilleHaut': (180, 424), 'sommet': (503, 0)}, 45),
        'barbe': 0.42,
        'cheveux': ('hair/short01/short01', (2.1, 1.6, 1.25)),
        'crane': (46, 34, 27),
        'meches': 0.55,  # petites mèches ajoutées, accordées au reste de la coiffure
        'cils': 'eyelashes/eyelashes01/eyelashes01',
        'yeux': 'eyes/materials/brownlight_eye.png',
        'tenue': 'clothes/male_casualsuit06/male_casualsuit06',
        'gommer': [(50, 22, 108, 66), (125, 22, 215, 78), (230, 40, 256, 66)],
        'couleurs': {'haut': '#1c2036', 'bas': '#1f2124'},
        'short': 0.13,
        'chaussures': 'clothes/shoes05/shoes05',
    },
    'ines': {
        'genre': 'female',
        'origines': {'caucasian': 0.8, 'african': 0.2},
        'muscle': 0.74, 'minceur': 0.3, 'taille': 0.15, 'proportions': 0.8,
        'details': {
            'head/head-oval': 0.2, 'stomach/stomach-tone-incr': 0.8,
        },
        'peau': ('skins/young_caucasian_female/young_lightskinned_female_diffuse.png', (1, 1, 1)),
        'portrait': (500, {
            'oeilExt': (317, 463), 'oeilInt': (433, 474), 'paupiereHaut': (376, 438), 'paupiereBas': (376, 481),
            'aile': (428, 615), 'narine': (500, 648), 'racine': (500, 455), 'bouche': (394, 743), 'arc': (472, 706),
            'levreHaut': (500, 711), 'levres': (500, 742), 'levreBas': (500, 791), 'menton': (500, 919),
            'menton2': (400, 896), 'machoire': (312, 842), 'machoire2': (264, 775), 'joue': (246, 690), 'joue2': (241, 645),
            'oreille': (157, 478), 'lobe': (225, 662), 'oreilleHaut': (180, 440), 'sommet': (500, 5)}),
        'cheveux': ('hair/ponytail01/ponytail01', (0.36, 0.30, 0.30)),
        'crane': (34, 26, 24),
        'attache': [0, 0.87, -0.95],
        'cils': 'eyelashes/eyelashes02/eyelashes02',
        'yeux': 'eyes/materials/brown_eye.png',
        'brassiere': True,
        'couleurs': {'haut': '#74182c', 'bas': '#232427'},
        'chaussures': 'clothes/shoes05/shoes05',
        'gris': 0.55,  # baskets et chaussettes plus sombres
    },
}


def mh(*p):
    return os.path.join(SRC, 'mh', *p)


def pack(*p):
    return os.path.join(SRC, 'pack', *p)


# --- Lecture des formats sources ---------------------------------------------

def lire_obj(chemin):
    """Sommets, coordonnées de texture et faces [(sommets, uv, groupe)]."""
    v, vt, faces, groupe = [], [], [], ''
    with open(chemin, encoding='utf-8') as f:
        for ligne in f:
            m = ligne.split()
            if not m:
                continue
            if m[0] == 'v':
                v.append([float(x) for x in m[1:4]])
            elif m[0] == 'vt':
                vt.append([float(x) for x in m[1:3]])
            elif m[0] == 'g':
                groupe = m[1]
            elif m[0] == 'f':
                coins = [c.split('/') for c in m[1:]]
                faces.append(([int(c[0]) - 1 for c in coins], [int(c[1]) - 1 for c in coins], groupe))
    return np.array(v), np.array(vt), faces


def ajouter_cible(sommets, nom, poids):
    if poids <= 0:
        return
    with open(mh('targets', nom + '.target'), encoding='utf-8') as f:
        lignes = [l.split() for l in f if l.strip() and l[0] != '#']
    if not lignes:
        return
    indices = np.array([int(l[0]) for l in lignes])
    sommets[indices] += poids * np.array([[float(x) for x in l[1:4]] for l in lignes])


def lire_mhclo(chemin):
    """Attaches d'un vêtement au corps, échelles et sommets du corps à cacher."""
    echelles, attaches, caches, mode = {}, [], set(), ''
    with open(chemin, encoding='utf-8') as f:
        for ligne in f:
            m = ligne.split()
            if not m or m[0].startswith('#'):
                continue
            if m[0] in ('x_scale', 'y_scale', 'z_scale'):
                echelles[m[0][0]] = (int(m[1]), int(m[2]), float(m[3]))
            elif m[0] in ('verts', 'delete_verts'):
                mode = m[0]
            elif mode == 'verts' and (m[0].isdigit()):
                if len(m) == 1:
                    attaches.append(([int(m[0])] * 3, [1, 0, 0], [0, 0, 0]))
                else:
                    attaches.append(([int(x) for x in m[:3]], [float(x) for x in m[3:6]], [float(x) for x in m[6:9]]))
            elif mode == 'delete_verts' and m[0].isdigit():
                i = 0
                while i < len(m):
                    if i + 2 < len(m) and m[i + 1] == '-':
                        caches.update(range(int(m[i]), int(m[i + 2]) + 1))
                        i += 3
                    else:
                        caches.add(int(m[i]))
                        i += 1
    return echelles, attaches, caches


# --- Squelette de l'application ------------------------------------------------

COTES = (('G', 'L', 1), ('D', 'R', -1))
# articulation -> os sources dont elle reprend l'influence
SOURCES = {
    'bassin': ['root', 'pelvis.L', 'pelvis.R', 'spine05'],
    'lombaire': ['spine04', 'spine03'],
    'thorax': ['spine02', 'spine01', 'breast.L', 'breast.R'],
    'cou': ['neck01', 'neck02'],
}
for g, l, _ in COTES:
    SOURCES.update({
        f'clavicule{g}': [f'clavicle.{l}', f'shoulder01.{l}'],
        f'epauleAide{g}': [f'upperarm01.{l}'], f'epaule{g}': [f'upperarm02.{l}'],
        f'coude{g}': [f'lowerarm01.{l}'], f'torsion{g}': [f'lowerarm02.{l}'],
        f'poignet{g}': [f'wrist.{l}'] + [f'metacarpal{i}.{l}' for i in range(1, 5)],
        f'hancheAide{g}': [f'upperleg01.{l}'], f'hanche{g}': [f'upperleg02.{l}'],
        f'genou{g}': [f'lowerleg01.{l}', f'lowerleg02.{l}'], f'cheville{g}': [f'foot.{l}'],
    })
    for d in range(1, 6):
        for p in range(1, 4):
            SOURCES[f'doigt{d}{p}{g}'] = [f'finger{d}-{p}.{l}']


def unitaire(a):
    return a / np.linalg.norm(a)


def base(x, y):
    """Matrice de rotation d'axes x et y ; x est rendu perpendiculaire à y."""
    y = unitaire(y)
    x = unitaire(x - np.dot(x, y) * y)
    return np.stack([x, y, np.cross(x, y)], axis=1)


def quaternion(r):
    w = np.sqrt(max(0, 1 + r[0, 0] + r[1, 1] + r[2, 2])) / 2
    if w < 1e-6:
        raise ValueError('rotation de 180° inattendue')
    return [(r[2, 1] - r[1, 2]) / (4 * w), (r[0, 2] - r[2, 0]) / (4 * w), (r[1, 0] - r[0, 1]) / (4 * w), w]


def construire_squelette(corps):
    donnees = json.load(open(mh('default.mhskel'), encoding='utf-8'))

    def point(os_, bout='head'):
        return corps[donnees['joints'][donnees['bones'][os_][bout]]].mean(axis=0)

    art = {}  # nom -> (parent, position, rotation au repos)
    droit = np.eye(3)
    hanches = (point('upperleg01.L') + point('upperleg01.R')) / 2
    art['bassin'] = (None, hanches + [0, 0.45, 0], droit)
    art['lombaire'] = ('bassin', point('spine04'), droit)
    art['thorax'] = ('lombaire', point('spine02'), droit)
    art['cou'] = ('thorax', point('neck01'), droit)
    art['tete'] = ('cou', point('head'), droit)
    for g, l, s in COTES:
        epaule, coude, poignet = point(f'upperarm01.{l}'), point(f'lowerarm01.{l}'), point(f'wrist.{l}')
        bras, avant = coude - epaule, poignet - coude
        pli = unitaire(avant - np.dot(avant, unitaire(bras)) * unitaire(bras))
        print(f'  coude {g} au repos : {np.degrees(np.arccos(np.dot(unitaire(bras), unitaire(avant)))):.1f}°, pli {np.round(pli, 2)}')
        charniere = np.cross(-unitaire(bras), pli)
        rb, ra = base(charniere, -bras), base(charniere, -avant)
        art[f'clavicule{g}'] = ('thorax', point(f'clavicle.{l}'), droit)
        art[f'epauleAide{g}'] = (f'clavicule{g}', epaule, rb)
        art[f'epaule{g}'] = (f'clavicule{g}', epaule, rb)
        art[f'coude{g}'] = (f'epaule{g}', coude, ra)
        art[f'torsion{g}'] = (f'coude{g}', point(f'lowerarm02.{l}'), ra)

        index, auri = point(f'finger2-1.{l}'), point(f'finger5-1.{l}')
        main = (index + auri) / 2 - poignet
        # Normale du dos de la main, côté extérieur quand le bras pend.
        dos = np.cross(index - poignet, auri - poignet) * s
        if dos[1] < 0:
            dos = -dos
        dos = dos * s  # axe X local : dos de la main à gauche, paume à droite
        rm = base(dos, -main)
        art[f'poignet{g}'] = (f'coude{g}', poignet, rm)
        for d in range(1, 6):
            for p in range(1, 4):
                tete, queue = point(f'finger{d}-{p}.{l}'), point(f'finger{d}-{p}.{l}', 'tail')
                parent = f'poignet{g}' if p == 1 else f'doigt{d}{p - 1}{g}'
                art[f'doigt{d}{p}{g}'] = (parent, tete, base(dos, tete - queue))

        hanche, genou, cheville = point(f'upperleg01.{l}'), point(f'lowerleg01.{l}'), point(f'foot.{l}')
        lateral = np.array([1.0, 0, 0])
        rc = base(lateral, hanche - genou)
        art[f'hancheAide{g}'] = ('bassin', hanche, rc)
        art[f'hanche{g}'] = ('bassin', hanche, rc)
        art[f'genou{g}'] = (f'hanche{g}', genou, base(lateral, genou - cheville))
        orteils = point(f'toe2-1.{l}')
        avantp = (orteils - cheville) * [1, 0, 1]
        rp = base(np.cross([0, 1, 0], avantp), np.array([0, 1.0, 0]))
        art[f'cheville{g}'] = (f'genou{g}', cheville, rp)
        art[f'orteils{g}'] = (f'cheville{g}', orteils, rp)
    return art


def poids_du_corps(noms, n):
    source = json.load(open(mh('default_weights.mhw'), encoding='utf-8'))['weights']
    vers = {b: a for a, bs in SOURCES.items() for b in bs}
    w = np.zeros((n, len(noms)))
    for os_, liste in source.items():
        if not liste:
            continue
        if os_.startswith('toe'):
            cible = 'orteils' + ('G' if os_.endswith('L') else 'D')
        else:
            cible = vers.get(os_, 'tete')
        a = np.array(liste)
        np.add.at(w[:, noms.index(cible)], a[:, 0].astype(int), a[:, 1])
    total = w.sum(axis=1, keepdims=True)
    return np.divide(w, total, out=np.zeros_like(w), where=total > 0)


# --- Maillages -----------------------------------------------------------------

class Maillage:
    def __init__(self, nom, v, vt, faces, w, materiau):
        self.nom, self.v, self.vt, self.w, self.materiau = nom, v, vt, w, materiau
        self.tris, self.tuv = [], []
        for f, t, _ in faces:
            for i in range(1, len(f) - 1):
                self.tris.append((f[0], f[i], f[i + 1]))
                self.tuv.append((t[0], t[i], t[i + 1]))
        self.tris, self.tuv = np.array(self.tris), np.array(self.tuv)

    def composantes(self):
        """Numéro de pièce de tissu de chaque sommet."""
        parent = np.arange(len(self.v))

        def racine(i):
            while parent[i] != i:
                parent[i] = parent[parent[i]]
                i = parent[i]
            return i
        for a, b, c in self.tris:
            parent[racine(b)] = racine(a)
            parent[racine(c)] = racine(a)
        return np.array([racine(i) for i in range(len(self.v))])

    def subdiviser(self):
        """Coupe chaque triangle en quatre."""
        def milieux(points, tris):
            paires = np.sort(np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]]), axis=1)
            uniques, inverse = np.unique(paires, axis=0, return_inverse=True)
            m = inverse.reshape(3, -1).T + len(points)
            a, b, c = tris.T
            d, e, f = m.T
            return uniques, np.concatenate([np.stack(t, 1) for t in ((a, d, f), (d, b, e), (f, e, c), (d, e, f))])
        aretes, tris = milieux(self.v, self.tris)
        couture, tuv = milieux(self.vt, self.tuv)
        self.v = np.vstack([self.v, self.v[aretes].mean(axis=1)])
        self.w = np.vstack([self.w, self.w[aretes].mean(axis=1)])
        self.vt = np.vstack([self.vt, self.vt[couture].mean(axis=1)])
        self.tris, self.tuv = tris, tuv

    def couper_sous(self, y, concernes):
        self.couper(self.v[:, 1] - y, concernes)

    def couper(self, valeurs, concernes):
        """Retire ce qui a une valeur négative, avec un bord net."""
        v, vt, w = list(self.v), list(self.vt), list(self.w)
        aretes, tris, tuv = {}, [], []

        def coupe(a, b, ta, tb):
            k = valeurs[a] / (valeurs[a] - valeurs[b])
            cle = (min(a, b), max(a, b))
            if cle not in aretes:
                aretes[cle] = len(v)
                v.append(self.v[a] + k * (self.v[b] - self.v[a]))
                w.append(self.w[a] + k * (self.w[b] - self.w[a]))
            vt.append(self.vt[ta] + k * (self.vt[tb] - self.vt[ta]))
            return aretes[cle], len(vt) - 1
        for tri, uv in zip(self.tris, self.tuv):
            if not concernes[tri[0]]:
                tris.append(tuple(tri)); tuv.append(tuple(uv))
                continue
            poly = []
            for i in range(3):
                a, b, ta, tb = tri[i], tri[(i + 1) % 3], uv[i], uv[(i + 1) % 3]
                da, db = valeurs[a] >= 0, valeurs[b] >= 0
                if da:
                    poly.append((a, ta))
                if da != db:
                    poly.append(coupe(a, b, ta, tb))
            for i in range(1, len(poly) - 1):
                tris.append((poly[0][0], poly[i][0], poly[i + 1][0]))
                tuv.append((poly[0][1], poly[i][1], poly[i + 1][1]))
        self.v, self.vt, self.w = np.array(v), np.array(vt), np.array(w)
        self.tris, self.tuv = np.array(tris), np.array(tuv)

    def normales(self):
        a, b, c = (self.v[self.tris[:, i]] for i in range(3))
        n = np.cross(b - a, c - a)
        r = np.zeros_like(self.v)
        for i in range(3):
            np.add.at(r, self.tris[:, i], n)
        return r / np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-12)

    def tampons(self):
        """Sommets dédoublés aux coutures de texture, prêts pour le glTF."""
        paires = np.stack([self.tris.ravel(), self.tuv.ravel()], axis=1)
        uniques, indices = np.unique(paires, axis=0, return_inverse=True)
        sv, st = uniques[:, 0], uniques[:, 1]
        w = self.w[sv]
        ordre = np.argsort(-w, axis=1)[:, :4]
        p = np.take_along_axis(w, ordre, axis=1)
        p = p / np.maximum(p.sum(axis=1, keepdims=True), 1e-9)
        ordre = np.where(p > 0, ordre, 0)
        uv = self.vt[st] * [1, -1] + [0, 1]
        return self.v[sv], self.normales()[sv], uv, ordre, p, indices.ravel()


def tenue_moulante(peau, art, couleurs, parties=('haut', 'bas')):
    """Brassière et legging taillée dans la surface du corps : maillage, texture et sommets cachés."""
    epaule, sein = art['epauleG'][1], art['thorax'][1][1] + 1.15
    aisselle, sommet = epaule[1] - 0.72, epaule[1] + 0.62
    bras = np.array([n.startswith(('epaule', 'coude', 'torsion', 'poignet', 'doigt')) for n in art] + [False] * (peau.w.shape[1] - len(art)))
    ceinture, ourlet = art['lombaire'][1][1] + 0.38, art['chevilleG'][1][1] + 0.75

    def haut(v):
        x, y = np.abs(v[:, 0]), v[:, 1]
        t = (y - aisselle) / (sommet - aisselle)
        devant = lisse(v[:, 2], epaule[2] - 0.35, epaule[2] + 0.15)
        # Bord des emmanchures, puis de l'encolure ; dos nageur derrière.
        ext_av = 1.62 - 0.72 * lisse(t, -0.05, 0.55)
        ext_ar = 1.62 - 1.12 * lisse(t, -0.25, 0.4) + 0.4 * lisse(t, 0.5, 1)
        ext = ext_ar + (ext_av - ext_ar) * devant + 3 * lisse(t, -0.05, -0.45)
        creux = 0.2 * devant + 0.52 * (1 - devant)
        enc = 0.6 * np.clip((t - creux) / 0.42, 0, 1) ** 0.4
        cou = np.where(t < creux, np.hypot((creux - t) * (sommet - aisselle), x), x - enc)
        return np.minimum(np.minimum(y - (sein - 0.85), ext - x), cou)

    def bas(v):
        return np.minimum(ceinture - v[:, 1] + 0.1 * (v[:, 2] < 0), v[:, 1] - ourlet)

    buste = peau.w[:, bras].sum(axis=1) < 0.6
    jambes = peau.w[:, bras].sum(axis=1) < 0.01
    pieces = []
    for partie, champ, ep, zone in (('haut', haut, 0.045, (buste, sein - 1.6, sommet + 0.5)), ('bas', bas, 0.04, (jambes, ourlet - 0.5, ceinture + 0.5))):
        if partie not in parties:
            continue
        m = Maillage('tenue', peau.v, peau.vt, [], peau.w, None)
        ok = zone[0] & (peau.v[:, 1] > zone[1]) & (peau.v[:, 1] < zone[2])
        garde = ok[peau.tris].all(axis=1)
        m.tris, m.tuv = peau.tris[garde], peau.tuv[garde]
        if champ is haut:
            m.v = tendre(m, sein)
            m.subdiviser()
            m.subdiviser()
        # Le tissu s'amincit vers ses bords ; l'ourlet du bas recouvre la chaussette.
        ep = ep * (0.2 + 0.8 * lisse(champ(m.v), 0, 0.15)) + (0.05 * lisse(m.v[:, 1], ourlet + 0.6, ourlet + 0.2) if champ is bas else 0)
        m.v = m.v + m.normales() * np.reshape(ep, (-1, 1))
        m.couper(champ(m.v), np.ones(len(m.v), bool))
        pieces.append((m, champ))
    a, b = pieces[0][0], pieces[-1][0]
    m = a if a is b else Maillage('tenue', np.vstack([a.v, b.v]), np.vstack([a.vt, b.vt]), [], np.vstack([a.w, b.w]), None)
    if a is not b:
        m.tris, m.tuv = np.vstack([a.tris, b.tris + len(a.v)]), np.vstack([a.tuv, b.tuv + len(a.vt)])

    t = 1024
    image = np.zeros((t, t, 3))
    grain = np.random.default_rng(2).normal(1, 0.035, (t, t))
    for (piece, champ), nom in zip(pieces, parties):
        pos, _, vu = cuire(piece, t, np.ones(len(piece.v), bool))
        rvb = np.array([int(couleurs[nom][i:i + 2], 16) for i in (1, 3, 5)], float)
        p = pos[vu]
        d = champ(p)
        bande = 0.42 if nom == 'bas' else 0.1
        ton = np.where(d < bande, 0.86, 1.0) - 0.3 * np.exp(-((d - bande) / 0.018) ** 2)
        if nom == 'haut':
            sous = p[:, 1] - (sein - 0.85)
            ton = np.where(sous < 0.26, 0.9, ton) - 0.3 * np.exp(-((sous - 0.26) / 0.018) ** 2)
        else:
            # Coutures galbées, de la hanche à l'intérieur du genou.
            h, g = art['hancheG'][1], art['genouG'][1]
            k = np.clip((h[1] + 0.6 - p[:, 1]) / (h[1] + 0.6 - g[1]), 0, 1.6)
            trace = h[0] - 0.55 + 1.25 * np.sin(np.clip(k, 0, 1) * np.pi) ** 0.8 + 0.4 * k
            ton = ton + 0.35 * np.exp(-((np.abs(p[:, 0]) - trace) / 0.02) ** 2) * (p[:, 2] > h[2]) * (k > 0.02) * (k < 1.1)
        image[vu] = rvb * (ton * grain[vu])[:, None]
    # Fond étendu autour des pièces pour les niveaux réduits de la texture.
    vide = image.sum(axis=2) == 0
    image[vide] = np.array([int(couleurs['bas'][i:i + 2], 16) for i in (1, 3, 5)], float)
    caches = {i for k, zone, champ in (('haut', buste, haut), ('bas', jambes, bas)) if k in parties
              for i in np.where(zone & (champ(peau.v) > 0.22))[0]}
    return m, Image.fromarray(np.clip(image, 0, 255).astype(np.uint8)), caches


def tendre(m, sein):
    """Le tissu relie les deux seins au lieu d'en épouser le creux."""
    v = m.v.copy()
    i = np.unique(m.tris)
    devant = i[(v[i, 2] > v[i, 2].mean()) & (np.abs(v[i, 1] - sein) < 1.0)]
    for j in devant:
        x, y = v[j, 0], v[j, 1]
        voisins = devant[np.abs(m.v[devant, 1] - y) < 0.12]
        g, d = voisins[m.v[voisins, 0] <= x - 1e-6], voisins[m.v[voisins, 0] >= x + 1e-6]
        if len(g) == 0 or len(d) == 0:
            continue
        # Plus haute corde passant au-dessus du point.
        xg, zg, xd, zd = m.v[g, 0][:, None], m.v[g, 2][:, None], m.v[d, 0][None], m.v[d, 2][None]
        corde = (zg + (zd - zg) * (x - xg) / (xd - xg)).max()
        force = lisse(abs(y - sein), 0.8, 0.4)
        v[j, 2] += max(0, corde - v[j, 2]) * 0.85 * force
    a = np.concatenate([m.tris[:, [0, 1]], m.tris[:, [1, 2]], m.tris[:, [2, 0]]])
    for _ in range(3):
        s, n = np.zeros_like(v), np.zeros(len(v))
        for p, q in ((0, 1), (1, 0)):
            np.add.at(s, a[:, p], v[a[:, q]])
            np.add.at(n, a[:, p], 1)
        lis = s[devant] / n[devant][:, None]
        v[devant, 2] = np.maximum(v[devant, 2] * 0.4 + lis[:, 2] * 0.6, m.v[devant, 2])
    return v


def habit(corps, w_corps, chemin, materiau, nom):
    echelles, attaches, caches = lire_mhclo(pack(chemin + '.mhclo'))
    v, vt, faces = lire_obj(pack(chemin + '.obj'))
    e = np.array([abs(corps[a][i] - corps[b][i]) / r for i, (a, b, r) in enumerate(echelles[k] for k in 'xyz')])
    idx = np.array([a[0] for a in attaches])
    coef = np.array([a[1] for a in attaches])
    delta = np.array([a[2] for a in attaches])
    assert len(idx) == len(v), chemin
    pos = (corps[idx] * coef[:, :, None]).sum(axis=1) + delta * e
    w = np.clip((w_corps[idx] * coef[:, :, None]).sum(axis=1), 0, None)
    w /= np.maximum(w.sum(axis=1, keepdims=True), 1e-9)
    return Maillage(nom, pos, vt, faces, w, materiau), caches


# --- Textures ------------------------------------------------------------------

def teinter(image, rvb, saturation=1.0):
    a = np.asarray(image.convert('RGBA')).astype(float)
    a[..., :3] *= rvb
    gris = a[..., :3].mean(axis=2, keepdims=True)
    a[..., :3] = gris + (a[..., :3] - gris) * saturation
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')


def etendre(image):
    """Donne aux zones transparentes la couleur des mèches voisines : pas de liseré clair."""
    a = np.asarray(image).astype(float)
    plein = Image.fromarray(((a[..., 3] > 200) * 255).astype(np.uint8))
    fond = a[..., :3][a[..., 3] > 200].mean(axis=0)
    for rayon in (24, 6, 2):
        k = np.asarray(plein.filter(ImageFilter.GaussianBlur(rayon))).astype(float) / 255
        flou = np.stack([np.asarray(Image.fromarray(np.where(np.asarray(plein) > 0, a[..., i], 0).astype(np.uint8)).filter(
            ImageFilter.GaussianBlur(rayon))) for i in range(3)], axis=2)
        fond = np.where(k[..., None] > 0.1, flou / np.maximum(k, 0.1)[..., None], fond)
    a[..., :3] = np.where(a[..., 3:] > 200, a[..., :3], fond)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')


def masque_uv(m, choisis, taille, valeurs=None):
    im = Image.new('L', (taille, taille))
    d = ImageDraw.Draw(im)
    for tri, uv in zip(m.tris, m.tuv):
        if choisis[tri].all():
            ton = 255 if valeurs is None else int(255 * valeurs[tri].mean())
            d.polygon([(m.vt[i][0] * taille, (1 - m.vt[i][1]) * taille) for i in uv], fill=ton)
    return im


def chaussure_unie(image):
    """Chaussure neutre : couleurs, bandes et signes distinctifs retirés."""
    n = 700
    gris = np.asarray(image.convert('RGB').convert('L').resize((1024, 1024), Image.LANCZOS)).astype(float)
    e = 1024 / n
    for x0, y0, x1, y1 in ((146, 366, 270, 508), (405, 372, 552, 500)):  # bandes latérales
        z = gris[int(y0 * e):int(y1 * e), int(x0 * e):int(x1 * e)]
        sombre = Image.fromarray(((z < 150) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(2))
        k = np.asarray(sombre).astype(float) / 255
        z[:] = z * (1 - k) + 196 * k
    dessus = Image.new('L', (n, n))
    ImageDraw.Draw(dessus).polygon([(178, 60), (330, 8), (690, 40), (690, 150), (300, 200), (178, 150)], fill=255)
    k = np.asarray(dessus.resize((1024, 1024))) > 128
    gris[k] = 62  # semelle unie
    return Image.fromarray(np.clip(np.repeat(gris[..., None], 3, axis=2) * [0.97, 0.98, 1], 0, 255).astype(np.uint8))


def tissu(m, chemin, zones, gommer=(), taille=1024):
    """Recolore chaque pièce en gardant plis et coutures de la texture d'origine."""
    source = Image.open(pack(chemin + '_diffuse.png')).convert('L').resize((taille, taille), Image.LANCZOS)
    ombre = Image.open(pack(chemin + '_ao.png')).convert('L').resize((taille, taille), Image.LANCZOS)
    lum = np.asarray(source).astype(float)
    for zone in gommer:
        x0, y0, x1, y1 = (int(c * taille / 330) for c in zone)
        bord = np.concatenate([lum[y0, x0:x1], lum[y1, x0:x1]])
        lum[y0:y1, x0:x1] = np.median(bord)
    ao = np.asarray(ombre).astype(float) / 255
    sortie = np.zeros((taille, taille, 3))
    for choisis, couleur in zones:
        masque = masque_uv(m, choisis, taille).filter(ImageFilter.MaxFilter(9))
        k = np.asarray(masque) > 0
        detail = np.clip(lum / max(np.median(lum[k]), 1), 0.55, 1.6) ** 0.7
        rvb = np.array([int(couleur[i:i + 2], 16) for i in (1, 3, 5)], float)
        sortie[k] = (rvb * (detail * (0.45 + 0.55 * ao))[..., None])[k]
    return Image.fromarray(np.clip(sortie, 0, 255).astype(np.uint8))


# --- Écriture glTF ---------------------------------------------------------------

class Glb:
    def __init__(self):
        self.bin = bytearray()
        self.g = {
            'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [],
            'skins': [], 'materials': [], 'textures': [], 'images': [], 'accessors': [], 'bufferViews': [],
            'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}],
        }

    def vue(self, octets, cible=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        v = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(octets)}
        if cible:
            v['target'] = cible
        self.bin += octets
        self.g['bufferViews'].append(v)
        return len(self.g['bufferViews']) - 1

    def acces(self, a, genre, type_, cible=None, bornes=False):
        code = {'f4': 5126, 'u2': 5123, 'u1': 5121}[type_]
        a = np.asarray(a, dtype='<' + type_)
        d = {'bufferView': self.vue(a.tobytes(), cible), 'componentType': code, 'count': len(a), 'type': genre}
        if bornes:
            d['min'], d['max'] = a.min(axis=0).tolist(), a.max(axis=0).tolist()
        self.g['accessors'].append(d)
        return len(self.g['accessors']) - 1

    def texture(self, image, qualite=82):
        t = io.BytesIO()
        if image.mode == 'RGBA':
            image.quantize(256, method=Image.Quantize.FASTOCTREE if hasattr(Image, 'Quantize') else 2).save(t, 'PNG', optimize=True)
            genre = 'image/png'
        else:
            image.save(t, 'JPEG', quality=qualite, optimize=True, progressive=True)
            genre = 'image/jpeg'
        self.g['images'].append({'mimeType': genre, 'bufferView': self.vue(t.getvalue())})
        self.g['textures'].append({'sampler': 0, 'source': len(self.g['images']) - 1})
        return {'index': len(self.g['textures']) - 1}

    def materiau(self, nom, image, qualite=82, **options):
        rugosite = options.pop('rugosite')
        self.g['materials'].append({'name': nom, **options, 'pbrMetallicRoughness': {
            'baseColorTexture': self.texture(image, qualite), 'metallicFactor': 0, 'roughnessFactor': rugosite}})
        return len(self.g['materials']) - 1

    def ecrire(self, chemin):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.g['buffers'] = [{'byteLength': len(self.bin)}]
        j = json.dumps(self.g, separators=(',', ':')).encode()
        j += b' ' * (-len(j) % 4)
        with open(chemin, 'wb') as f:
            f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(self.bin)))
            f.write(struct.pack('<I4s', len(j), b'JSON') + j)
            f.write(struct.pack('<I4s', len(self.bin), b'BIN\0') + bytes(self.bin))


# --- Assemblage --------------------------------------------------------------------

def fabriquer(nom, p):
    print(nom)
    corps, vt, faces = lire_obj(mh('base.obj'))
    g = p['genre']
    for origine, k in p['origines'].items():
        ajouter_cible(corps, f'macrodetails/{origine}-{g}-young', k)
    fort, mince = (p['muscle'] - 0.5) * 2, p['minceur']
    for m, km in (('averagemuscle', 1 - fort), ('maxmuscle', fort)):
        for q, kq in (('averageweight', 1 - mince), ('minweight', mince)):
            ajouter_cible(corps, f'macrodetails/universal-{g}-young-{m}-{q}', km * kq)
            ajouter_cible(corps, f'macrodetails/height/{g}-young-{m}-{q}-maxheight', km * kq * p['taille'])
            ajouter_cible(corps, f'macrodetails/proportions/{g}-young-{m}-{q}-idealproportions', km * kq * p['proportions'])
    for cible, k in p['details'].items():
        ajouter_cible(corps, cible, k)
    portrait = Portrait(nom, *p['portrait']) if 'portrait' in p else None
    if portrait:
        portrait.ajuster(corps)

    art = construire_squelette(corps)
    noms = list(art) + (['queue'] if 'ponytail' in p['cheveux'][0] else [])
    w = poids_du_corps(noms, len(corps))

    glb = Glb()
    maillages, caches = [], set()
    entiere = Maillage('corps', corps, vt, [f for f in faces if f[2] == 'body'], w, None)
    if p.get('brassiere'):
        tenue, image, c = tenue_moulante(entiere, art, p['couleurs'])
        tenue.materiau = glb.materiau('tenue', image, qualite=88, rugosite=0.8, doubleSided=True)
    else:
        tenue, c = habit(corps, w, p['tenue'], None, 'tenue')
        pieces = tenue.composantes()
        hauteurs = {k: tenue.v[pieces == k][:, 1].mean() for k in np.unique(pieces)}
        milieu = art['lombaire'][1][1]
        est_bas = np.array([hauteurs[k] for k in pieces]) < milieu
        if p.get('short'):
            ourlet = art['genouG'][1][1] + p['short'] * 10
            c = {i for i in c if corps[i][1] > ourlet + 0.35 or corps[i][1] > milieu}
            tenue.couper_sous(ourlet, est_bas)
            est_bas = np.concatenate([est_bas, np.ones(len(tenue.v) - len(est_bas), bool)])
            # Coupe un peu ample vers l'ourlet.
            haut = art['hancheG'][1][1]
            for s, cote in ((1, 'G'), (-1, 'D')):
                axe = art[f'hanche{cote}'][1]
                k = est_bas & (tenue.v[:, 0] * s > 0)
                ampleur = 1 + 0.13 * np.clip((haut - tenue.v[k][:, 1]) / (haut - ourlet), 0, 1)
                for i in (0, 2):
                    tenue.v[k, i] = axe[i] + (tenue.v[k, i] - axe[i]) * ampleur
        else:
            # Haut court : la peau reste présente près de l'ourlet, visible par en dessous.
            bas_du_haut = tenue.v[~est_bas][:, 1].min()
            c = {i for i in c if corps[i][1] > bas_du_haut + 1.0 or corps[i][1] < milieu - 0.3}
        tenue.materiau = glb.materiau('tenue', tissu(tenue, p['tenue'], [
            (~est_bas, p['couleurs']['haut']), (est_bas, p['couleurs']['bas'])], p.get('gommer', ())), rugosite=0.88, doubleSided=True,
            normalTexture={'scale': 0.4, **glb.texture(Image.open(pack(p['tenue'] + '_normal.png')).convert('RGB').resize((1024, 1024), Image.LANCZOS), 80)})
    if p.get('legging'):
        garde = ~est_bas[tenue.tris].any(axis=1)
        tenue.tris, tenue.tuv = tenue.tris[garde], tenue.tuv[garde]
        c = {i for i in c if corps[i][1] > milieu}
        legging, image, sous = tenue_moulante(entiere, art, p['couleurs'], ('bas',))
        legging.materiau = glb.materiau('legging', image, qualite=88, rugosite=0.8, doubleSided=True)
        maillages.append(legging)
        caches |= sous
    maillages.append(tenue)
    caches |= c

    image = chaussure_unie(Image.open(pack(p['chaussures'] + '_diffuse.png')))
    if 'gris' in p:
        image = image.point(lambda v: int(v * p['gris']))
    chaussures, c = habit(corps, w, p['chaussures'], glb.materiau('chaussures', image, rugosite=0.7, doubleSided=True), 'chaussures')
    caches |= c
    if p.get('brassiere') or p.get('legging'):
        # Le legging recouvre le haut des chaussettes.
        bas = maillages[0]
        chaussures.couper(bas.v[bas.tris][:, :, 1].min() + 0.06 - chaussures.v[:, 1], np.ones(len(chaussures.v), bool))
    elif not p.get('short'):
        # Les chaussettes s'arrêtent juste sous le bas du legging.
        limite = tenue.v[tenue.tris][:, :, 1].min() + 0.25
        garde = (chaussures.v[chaussures.tris][:, :, 1] < limite).any(axis=1)
        chaussures.tris, chaussures.tuv = chaussures.tris[garde], chaussures.tuv[garde]
    maillages.append(chaussures)

    if p.get('short'):
        # Peau des bras cachée sous les manches, jusqu'à 4 cm de l'ourlet.
        for cote in 'GD':
            membre = [noms.index(n + cote) for n in ('epauleAide', 'epaule', 'coude', 'torsion')]
            origine, axe = art['epaule' + cote][1], unitaire(art['coude' + cote][1] - art['epaule' + cote][1])
            manche = ((tenue.v - origine) @ axe)[tenue.w[:, membre].sum(axis=1) > 0.9].max()
            t = (corps - origine) @ axe
            caches |= set(np.where((w[:, membre].sum(axis=1) > 0.5) & (t > 0) & (t < manche - 0.4))[0])
    visibles = [f for f in faces if f[2] == 'body' and not all(i in caches for i in f[0])]
    peau = Maillage('corps', corps, vt, visibles, w, None)
    image = teinter(Image.open(pack(p['peau'][0])), p['peau'][1], 0.85)
    if portrait:
        a = portrait.teint(entiere, np.asarray(image.convert('RGB')).astype(float))
        image = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    if p.get('barbe'):
        # Barbe naissante : bas du visage, estompée vers les pommettes et le cou.
        bouche = corps[json.load(open(mh('default.mhskel')))['joints']['jaw____tail']].mean(axis=0)
        t = corps - bouche
        doux = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
        valeur = doux(t[:, 1], 0.62, 0.1) * doux(t[:, 1], -0.75, -0.25) * doux(t[:, 2], -1.15, -0.6)
        choisis = valeur > 0.01
        masque = masque_uv(peau, choisis, 2048, valeur).filter(ImageFilter.GaussianBlur(14))
        grain = np.random.default_rng(4).normal(1, 0.35, (2048, 2048))
        k = np.asarray(masque).astype(float) / 255 * p['barbe'] * np.clip(grain, 0, 2)
        k = np.clip(k, 0, 0.8)[..., None]
        a = np.asarray(image.convert('RGB')).astype(float)
        image = Image.fromarray((a * (1 - k) + np.array([48, 38, 34]) * k).astype(np.uint8))
    if portrait:
        a = portrait.peindre(np.asarray(image).astype(float))
        # Cuir chevelu de la couleur des cheveux, pour les jours entre les mèches.
        coiffe, _ = habit(corps, w, p['cheveux'][0], None, 'cheveux')
        crane = np.where(w[:, noms.index('tete')] > 0.9)[0]
        proche = np.zeros(len(corps))
        proche[crane] = [((coiffe.v - c) ** 2).sum(axis=1).min() < 0.12 ** 2 for c in corps[crane]]
        for _ in range(3):  # en retrait de la lisière
            touche = entiere.tris[(proche[entiere.tris] == 0).any(axis=1)]
            proche[touche] = 0
        for cote in (1, -1):
            oreille = portrait.oreille * [cote, 1, 1]
            proche[((corps - oreille) ** 2).sum(axis=1) < 0.5 ** 2] = 0
        k = np.asarray(masque_uv(entiere, proche > 0, image.width).filter(ImageFilter.GaussianBlur(5))).astype(float)[..., None] / 255
        image = Image.fromarray((a * (1 - k) + np.array(p['crane']) * k).astype(np.uint8))
    peau.materiau = glb.materiau('peau', image.convert('RGB'), qualite=85, rugosite=0.58)
    maillages.append(peau)

    chemin, teinte = p['cheveux']
    cheveux, _ = habit(corps, w, chemin, None, 'cheveux')
    cheveux.w[:] = 0
    cheveux.w[:, noms.index('tete')] = 1
    if 'meches' in p:
        # Côtés courts : les petites mèches en relief ne restent que sur le dessus.
        meches = cheveux.composantes()
        tailles = np.bincount(meches, minlength=len(cheveux.v))[meches]
        cote = np.abs(cheveux.v[:, 0]) > 0.62 * np.abs(cheveux.v[:, 0]).max()
        ote = np.isin(meches, meches[(tailles < 200) & cote])
        garde = ~ote[cheveux.tris[:, 0]]
        cheveux.tris, cheveux.tuv = cheveux.tris[garde], cheveux.tuv[garde]
    if 'queue' in noms:
        tete = art['tete'][1]
        # La queue-de-cheval suit sa propre articulation, placée à l'élastique.
        attache = tete + p['attache']
        art['queue'] = ('tete', attache, np.eye(3))
        r = cheveux.v - attache
        derriere = r[:, 2] < np.where(r[:, 1] < -0.5, 0.05, -0.03)
        k = np.where(derriere & (r[:, 1] < 0.25), np.clip(np.linalg.norm(r, axis=1) / 0.35, 0, 1), 0)
        # Chaque mèche entièrement derrière la tête suit d'un bloc.
        meches = cheveux.composantes()
        for c in np.unique(meches):
            choix = meches == c
            if r[choix][:, 1].min() < -1.6:
                k[choix] = np.clip(np.linalg.norm(r[choix], axis=1) / 0.35, 0, 1)
        cheveux.w[:, noms.index('queue')] = k
        cheveux.w[:, noms.index('tete')] = 1 - k
        print(f'  queue-de-cheval : {(k > 0).sum()} sommets, {len(np.unique(meches))} mèches')
    image = teinter(Image.open(pack(chemin + '_diffuse.png')).resize((1024, 1024), Image.LANCZOS), teinte)
    if portrait:
        image = etendre(image)
    if 'meches' in p:
        a = np.asarray(image).copy()
        a[:, 710:, :3] = (a[:, 710:, :3] * p['meches']).astype(np.uint8)
        image = Image.fromarray(a, 'RGBA')
    cheveux.materiau = glb.materiau('cheveux', image, rugosite=0.6, alphaMode='MASK', alphaCutoff=0.3, doubleSided=True)
    maillages.append(cheveux)

    if 'sourcils' in p:  # sinon, ceux du portrait
        chemin, teinte = p['sourcils']
        m, _ = habit(corps, w, chemin, glb.materiau('sourcils', teinter(Image.open(pack(chemin + '.png')), teinte), rugosite=0.9, alphaMode='BLEND'), 'sourcils')
        maillages.append(m)
    m, _ = habit(corps, w, p['cils'], glb.materiau('cils', Image.open(pack(p['cils'] + '.png')).convert('RGBA'), rugosite=0.9, alphaMode='BLEND', doubleSided=True), 'cils')
    maillages.append(m)
    oeil = Image.open(pack(p['yeux'])).convert('RGB').resize((512, 512), Image.LANCZOS)
    alpha = np.asarray(Image.open(pack(p['yeux'])).convert('RGBA'))[..., 3]
    m, _ = habit(corps, w, 'eyes/high-poly/high-poly', glb.materiau('yeux', oeil, rugosite=0.12), 'yeux')
    # La cornée transparente du modèle cacherait l'iris : on la retire.
    c = np.clip((m.vt[m.tuv].mean(axis=1) * [1, -1] + [0, 1]) * alpha.shape[0], 0, alpha.shape[0] - 1).astype(int)
    opaque = alpha[c[:, 1], c[:, 0]] > 200
    print(f'  yeux : {opaque.sum()} triangles gardés sur {len(opaque)}')
    m.tris, m.tuv = m.tris[opaque], m.tuv[opaque]
    maillages.append(m)

    # Mise à l'échelle : même longueur de jambe pour tous, sol à y = 0.
    sol = chaussures.v[:, 1].min()
    long = lambda a, b: np.linalg.norm(art[a][1] - art[b][1])
    e = LONGUEUR_JAMBE / (long('hancheG', 'genouG') + long('genouG', 'chevilleG') + art['chevilleG'][1][1] - sol)
    centre = np.array([0, sol, art['bassin'][1][2]])
    place = lambda a: (a - centre) * e

    # Nœuds : pose neutre de l'application, bras le long du corps.
    index = {n: i for i, n in enumerate(noms)}
    for n in noms:
        parent, pos, _ = art[n]
        t = place(pos) if parent is None else art[parent][2].T @ ((pos - art[parent][1]) * e)
        noeud = {'name': n, 'translation': np.round(t, 6).tolist()}
        if n.startswith('doigt'):  # les doigts gardent leur courbure naturelle
            noeud['rotation'] = quaternion(art[parent][2].T @ art[n][2])
        glb.g['nodes'].append(noeud)
        if parent:
            glb.g['nodes'][index[parent]].setdefault('children', []).append(index[n])
    inverses = []
    for n in noms:
        m = np.eye(4)
        r = art[n][2]
        m[:3, :3], m[:3, 3] = r.T, -r.T @ place(art[n][1])
        inverses.append(m.T.ravel())
    glb.g['skins'].append({'joints': list(range(len(noms))), 'skeleton': 0,
                           'inverseBindMatrices': glb.acces(np.array(inverses), 'MAT4', 'f4')})
    racines = [0]
    triangles = 0
    for m in maillages:
        v, n, uv, j, pw, ind = m.tampons()
        triangles += len(ind) // 3
        attributs = {
            'POSITION': glb.acces(place(v), 'VEC3', 'f4', 34962, True), 'NORMAL': glb.acces(n, 'VEC3', 'f4', 34962),
            'TEXCOORD_0': glb.acces(uv, 'VEC2', 'f4', 34962), 'JOINTS_0': glb.acces(j, 'VEC4', 'u1', 34962),
            'WEIGHTS_0': glb.acces(pw, 'VEC4', 'f4', 34962)}
        glb.g['meshes'].append({'name': m.nom, 'primitives': [{
            'attributes': attributs, 'indices': glb.acces(ind, 'SCALAR', 'u2', 34963), 'material': m.materiau}]})
        glb.g['nodes'].append({'name': m.nom, 'mesh': len(glb.g['meshes']) - 1, 'skin': 0})
        racines.append(len(glb.g['nodes']) - 1)
    glb.g['scenes'][0]['nodes'] = racines
    os.makedirs(SORTIE, exist_ok=True)
    chemin = os.path.join(SORTIE, nom + '.glb')
    glb.ecrire(chemin)
    taille = (max(m.v[:, 1].max() for m in maillages) - sol) * 0.1
    print(f'  taille {taille:.2f} m, échelle {e * 10:.3f}, {triangles} triangles, {os.path.getsize(chemin) / 1e6:.1f} Mo')


if __name__ == '__main__':
    for nom in sys.argv[2:] or PERSONNAGES:
        fabriquer(nom, PERSONNAGES[nom])
