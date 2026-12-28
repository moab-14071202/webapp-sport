"""Ajuste la tête du modèle à un portrait de face, puis reporte la peau du portrait."""
import os

import numpy as np
from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__))

# Repères du côté droit du visage : triangle du maillage et poids de ses sommets.
REPERES = {
    'oeilExt': ([4855, 4854, 22], [0.334, 0.368, 0.297]),
    'oeilInt': ([1077, 6767, 1076], [0.065, 0.727, 0.208]),
    'paupiereHaut': ([2, 4848, 4847], [0.17, 0.382, 0.448]),
    'paupiereBas': ([44, 6776, 41], [0.613, 0.367, 0.02]),
    'aile': ([336, 337, 318], [0.915, 0.057, 0.028]),
    'narine': ([317, 312, 311], [0.213, 0.787, 0]),
    'racine': ([132, 127, 133], [0.516, 0, 0.484]),
    'bouche': ([422, 425, 3735], [0.232, 0.046, 0.722]),
    'arc': ([450, 456, 457], [0.345, 0.371, 0.284]),
    'levreHaut': ([455, 463, 466], [0.925, 0, 0.075]),
    'levres': ([487, 494, 493], [0, 0.065, 0.935]),
    'levreBas': ([486, 5337, 492], [0, 0.367, 0.633]),
    'menton': ([991, 780, 744], [0.652, 0.348, 0]),
    'menton2': ([784, 924, 923], [0.467, 0.389, 0.144]),
    'machoire': ([761, 1033, 775], [0.169, 0.393, 0.439]),
    'machoire2': ([749, 748, 750], [0.589, 0.293, 0.118]),
    'joue': ([735, 5241, 5240], [0.021, 0.621, 0.358]),
    'joue2': ([5238, 912, 5242], [0.885, 0.003, 0.112]),
    'oreille': ([5445, 5461, 5439], [0.309, 0.347, 0.344]),
    'lobe': ([5420, 5732, 5731], [0.48, 0.455, 0.065]),
    'oreilleHaut': ([5413, 5437, 5415], [0.689, 0.16, 0.151]),
    'sommet': ([1029, 882, 881], [0, 0.485, 0.515]),
}


def lisse(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def _noyau(a, b):
    d2 = ((a[:, None] - b[None]) ** 2).sum(axis=2)
    return d2 * np.log(np.maximum(d2, 1e-12)) / 2


class Portrait:
    def __init__(self, nom, axe, reperes, ombre=20):
        self.image = np.asarray(Image.open(os.path.join(ICI, 'portraits', nom + '.jpg'))).astype(float)
        self.ombre = ombre  # part sombre du visage (barbe, cheveux) ignorée pour mesurer le teint, en %
        self.axe, self.reperes = axe, reperes  # pixels, pour une image ramenée à 1000 de côté

    def ajuster(self, corps):
        """Déplace les sommets de la tête, vus de face, vers les repères du portrait."""
        source, photo = [], []
        for nom, (x, y) in self.reperes.items():
            idx, k = REPERES[nom]
            p = np.average(corps[idx], axis=0, weights=k)[:2]
            source.append(p); photo.append((x - self.axe, -y))
            if abs(p[0]) > 0.02:
                source.append(p * [-1, 1]); photo.append((self.axe - x, -y))
        source, photo = np.array(source), np.array(photo, float)
        # Échelle commune : la tête garde sa taille moyenne.
        cs, cp = source.mean(axis=0) * [0, 1], photo.mean(axis=0) * [0, 1]
        self.e = ((source - cs) * (photo - cp)).sum() / ((photo - cp) ** 2).sum()
        self.cs, self.cp = cs, cp
        ecart = (photo - cp) * self.e + cs - source

        n = len(source)
        a = np.zeros((n + 3, n + 3))
        a[:n, :n] = _noyau(source, source) + np.eye(n) * 0.002
        a[:n, n], a[:n, n + 1:] = 1, source
        a[n:, :n] = a[:n, n:].T
        coef = np.linalg.solve(a, np.vstack([ecart, np.zeros((3, 2))]))
        menton = np.average(corps[REPERES['menton'][0]], axis=0, weights=REPERES['menton'][1])[1]
        k = lisse(corps[:, 1], menton - 1.0, menton - 0.1)
        i = k > 0
        q = corps[i][:, :2]
        d = _noyau(q, source) @ coef[:n] + coef[n] + q @ coef[n + 1:]
        corps[i, :2] += d * k[i][:, None]
        self.oreille = np.mean([np.average(corps[REPERES[n][0]], axis=0, weights=REPERES[n][1]) for n in ('oreille', 'lobe')], axis=0)

    def lire(self, p):
        """Couleur du portrait et confiance pour des points du visage (x, y)."""
        px = (p[:, :2] - self.cs) / self.e + self.cp
        x, y = px[:, 0] + self.axe, -px[:, 1]
        t = self.image.shape[0]
        u, v = np.clip(x * t / 1000 - 0.5, 0, t - 1.001), np.clip(y * t / 1000 - 0.5, 0, t - 1.001)
        i, j = v.astype(int), u.astype(int)
        a, b = (v - i)[:, None], (u - j)[:, None]
        im = self.image
        c = (im[i, j] * (1 - b) + im[i, j + 1] * b) * (1 - a) + (im[i + 1, j] * (1 - b) + im[i + 1, j + 1] * b) * a
        bord = np.abs(self.reperes['joue'][0] - self.axe)
        conf = lisse(np.abs(x - self.axe), bord * 0.99, bord * 0.84) * lisse(y, 20, 60)
        bas = self.reperes['menton'][1]
        conf *= lisse(y, bas - 2, bas - 30)
        return c, conf

    def teint(self, peau, a):
        """Prépare le report et accorde la peau du corps au teint du portrait."""
        pos, nor, self.vu = cuire(peau, a.shape[0], peau.v[:, 1] > self.cs[1] - 2.5)
        self.couleur, conf = self.lire(pos[self.vu])
        self.k = conf * lisse(nor[self.vu][:, 2], 0.25, 0.6)
        lum = self.couleur.mean(axis=1)
        sur = self.k > 0.9
        net = sur & (lum > np.percentile(lum[sur], self.ombre))  # peau claire, sans barbe ni cheveux
        return a * np.median(self.couleur[net], axis=0) / np.median(a[self.vu][net], axis=0)

    def peindre(self, a):
        k = self.k[:, None]
        a[self.vu] = a[self.vu] * (1 - k) + self.couleur * k
        return a


def cuire(m, t, garde):
    """Position et normale du maillage pour chaque point de la texture."""
    pos, nor, vu = np.zeros((t, t, 3)), np.zeros((t, t, 3)), np.zeros((t, t), bool)
    normales = m.normales()
    uv = m.vt * [t, -t] + [0, t]
    for tri, tuv in zip(m.tris, m.tuv):
        if not garde[tri].all():
            continue
        a, b, c = uv[tuv]
        x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1, 0)
        x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 2, t)
        det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(det) < 1e-9:
            continue
        x, y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
        w1 = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / det
        w2 = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / det
        w = np.stack([1 - w1 - w2, w1, w2], axis=2)
        dedans = w.min(axis=2) >= -0.15  # léger débord : pas de liseré aux coutures
        neuf = dedans & (~vu[y0:y1, x0:x1] | (w.min(axis=2) >= 0))
        pos[y0:y1, x0:x1][neuf] = (w @ m.v[tri])[neuf]
        nor[y0:y1, x0:x1][neuf] = (w @ normales[tri])[neuf]
        vu[y0:y1, x0:x1] |= dedans
    return pos, nor, vu
