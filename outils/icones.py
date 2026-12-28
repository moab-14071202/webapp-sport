"""Dessine l'icône de l'application (public/icones) : un haltère clair sur fond vert.

Usage : python3 outils/icones.py. Dépendance : Pillow.
"""
import os

from PIL import Image, ImageDraw

SORTIE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'icones')
FOND, CLAIR, OMBRE = '#1d6a5b', '#f4f8f6', '#a9d3c8'
ANGLE = 35
# Pièces [x, y, largeur, hauteur, arrondi, couleur], centrées, sur une base de 512.
# Tout tient dans le cercle de 80 % que gardent les icônes découpées d'Android.
PIECES = [(0, 0, 330, 26, 13, OMBRE)] + [
    piece for s in (-1, 1) for piece in ((s * 88, 0, 48, 196, 16, CLAIR), (s * 134, 0, 34, 132, 14, CLAIR))
]


def svg():
    formes = ''.join(
        f'<rect x="{x - l / 2:g}" y="{y - h / 2:g}" width="{l}" height="{h}" rx="{r}" fill="{c}"/>' for x, y, l, h, r, c in PIECES)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="{FOND}"/>'
            f'<g transform="translate(256 256) rotate(-{ANGLE})">{formes}</g></svg>\n')


def png(cote):
    n = 2048
    e = n / 512
    calque = Image.new('RGBA', (n, n), FOND)
    d = ImageDraw.Draw(calque)
    for x, y, l, h, r, c in PIECES:
        cx, cy = n / 2 + x * e, n / 2 + y * e
        d.rounded_rectangle((cx - l * e / 2, cy - h * e / 2, cx + l * e / 2, cy + h * e / 2), r * e, fill=c)
    calque = calque.rotate(ANGLE, Image.BICUBIC, fillcolor=FOND)
    return calque.convert('RGB').resize((cote, cote), Image.LANCZOS)


os.makedirs(SORTIE, exist_ok=True)
with open(os.path.join(SORTIE, 'icone.svg'), 'w') as f:
    f.write(svg())
for cote in (180, 192, 512):
    png(cote).save(os.path.join(SORTIE, f'icone-{cote}.png'), optimize=True)
