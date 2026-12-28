"""Fabrique les personnages de l'application (fichiers .glb).

Usage : python3 -I outils/personnages/fabriquer.py DOSSIER_SOURCES [nolan|maya ...]

DOSSIER_SOURCES contient les modèles MakeHuman, diffusés sous licence CC0 :
  mh/    base.obj, default.mhskel, default_weights.mhw et targets/
  pack/  contenu de makehuman_system_assets_cc0.zip
Dépendances : numpy et Pillow.
"""
import io
import json
import os
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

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
        'couleurs': {'haut': '#c4593a', 'bas': '#2a2f36'},
        'chaussures': 'clothes/shoes05/shoes05',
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

    def couper_sous(self, y, concernes):
        """Retire ce qui dépasse sous la hauteur y, avec un bord net."""
        v, vt, w = list(self.v), list(self.vt), list(self.w)
        aretes, tris, tuv = {}, [], []

        def coupe(a, b, ta, tb):
            k = (self.v[a][1] - y) / (self.v[a][1] - self.v[b][1])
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
                da, db = self.v[a][1] >= y, self.v[b][1] >= y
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

    art = construire_squelette(corps)
    noms = list(art) + (['queue'] if 'ponytail' in p['cheveux'][0] else [])
    w = poids_du_corps(noms, len(corps))

    glb = Glb()
    maillages, caches = [], set()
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
    caches |= c
    tenue.materiau = glb.materiau('tenue', tissu(tenue, p['tenue'], [
        (~est_bas, p['couleurs']['haut']), (est_bas, p['couleurs']['bas'])], p.get('gommer', ())), rugosite=0.88, doubleSided=True,
        normalTexture={'scale': 0.4, **glb.texture(Image.open(pack(p['tenue'] + '_normal.png')).convert('RGB').resize((1024, 1024), Image.LANCZOS), 80)})
    maillages.append(tenue)

    image = chaussure_unie(Image.open(pack(p['chaussures'] + '_diffuse.png')))
    chaussures, c = habit(corps, w, p['chaussures'], glb.materiau('chaussures', image, rugosite=0.7, doubleSided=True), 'chaussures')
    caches |= c
    if not p.get('short'):
        # Les chaussettes s'arrêtent juste sous le bas du legging.
        limite = tenue.v[:, 1].min() + 0.25
        garde = (chaussures.v[chaussures.tris][:, :, 1] < limite).any(axis=1)
        chaussures.tris, chaussures.tuv = chaussures.tris[garde], chaussures.tuv[garde]
    maillages.append(chaussures)

    visibles = [f for f in faces if f[2] == 'body' and not all(i in caches for i in f[0])]
    peau = Maillage('corps', corps, vt, visibles, w, None)
    image = teinter(Image.open(pack(p['peau'][0])), p['peau'][1], 0.85)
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
    peau.materiau = glb.materiau('peau', image.convert('RGB'), qualite=85, rugosite=0.58)
    maillages.append(peau)

    chemin, teinte = p['cheveux']
    cheveux, _ = habit(corps, w, chemin, None, 'cheveux')
    cheveux.w[:] = 0
    cheveux.w[:, noms.index('tete')] = 1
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
    cheveux.materiau = glb.materiau('cheveux', image, rugosite=0.6, alphaMode='MASK', alphaCutoff=0.3, doubleSided=True)
    maillages.append(cheveux)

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
