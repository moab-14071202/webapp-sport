"""Dessine l'icône de l'application (public/icones) : un soleil sur l'horizon, dont le reflet fait trois couloirs de piste.

Usage : python3 outils/icones.py. Dépendance : Pillow.
"""
import os

from PIL import Image, ImageColor, ImageDraw

SORTIE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'icones')
BASE, HORIZON, HAUT_COULOIR = 1024, 500, 548  # côté du dessin, hauteur de l'horizon, départ des couloirs
CENTRE, RAYON = 512, 300  # soleil, centré sur l'horizon
# Dégradés verticaux : y de départ, y d'arrivée, couleurs.
CIEL = (0, 563, '#072726', '#1c6d64')
SOLEIL = (HORIZON - RAYON, HORIZON + RAYON, '#ffd09a', '#f8693d')
PISTE = (HORIZON, BASE, '#0a3835', '#052120')
MILIEU = (HAUT_COULOIR, BASE, '#fff3de', '#ff9a62')
COTES = (HAUT_COULOIR, BASE, '#ffc48c', '#e8502f')
# Couloirs : x en haut à gauche, en haut à droite, en bas à droite, en bas à gauche, dégradé.
COULOIRS = [(424, 600, 664, 360, MILIEU), (212, 384, 292, -16, COTES), (640, 812, 1040, 732, COTES)]


def svg():
    noms = {CIEL: 'ciel', SOLEIL: 'soleil', PISTE: 'piste', MILIEU: 'milieu', COTES: 'cotes'}
    degrades = ''.join(
        f'<linearGradient id="{nom}" gradientUnits="userSpaceOnUse" x1="0" y1="{y1}" x2="0" y2="{y2}">'
        f'<stop stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient>' for (y1, y2, c1, c2), nom in noms.items())
    couloirs = ''.join(
        f'<path d="M{a} {HAUT_COULOIR}H{b}L{c} {BASE}H{d}Z" fill="url(#{noms[f]})"/>' for a, b, c, d, f in COULOIRS)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {BASE} {BASE}"><defs>{degrades}'
            f'<clipPath id="bord"><rect width="{BASE}" height="{BASE}" rx="230"/></clipPath></defs><g clip-path="url(#bord)">'
            f'<rect width="{BASE}" height="{HORIZON}" fill="url(#ciel)"/>'
            f'<path d="M{CENTRE - RAYON} {HORIZON}a{RAYON} {RAYON} 0 0 1 {2 * RAYON} 0Z" fill="url(#soleil)"/>'
            f'<rect y="{HORIZON}" width="{BASE}" height="{BASE - HORIZON}" fill="url(#piste)"/>{couloirs}</g></svg>\n')


def png():
    """L'icône pleine, en 2048 pixels : le téléphone arrondit lui-même les angles."""
    n = 2 * BASE

    def degrade(y1, y2, c1, c2):
        c1, c2 = ImageColor.getrgb(c1), ImageColor.getrgb(c2)
        colonne = Image.new('RGB', (1, n))
        for y in range(n):
            t = min(1, max(0, (y / 2 - y1) / (y2 - y1)))
            colonne.putpixel((0, y), tuple(round(a + (b - a) * t) for a, b in zip(c1, c2)))
        return colonne.resize((n, n))

    def poser(couleurs, tracer):
        masque = Image.new('L', (n, n))
        tracer(ImageDraw.Draw(masque))
        image.paste(degrade(*couleurs), mask=masque)

    image = degrade(*CIEL)
    poser(SOLEIL, lambda d: d.ellipse([2 * v for v in (CENTRE - RAYON, HORIZON - RAYON, CENTRE + RAYON, HORIZON + RAYON)], fill=255))
    poser(PISTE, lambda d: d.rectangle((0, 2 * HORIZON, n, n), fill=255))
    for a, b, c, e, couleurs in COULOIRS:
        poser(couleurs, lambda d: d.polygon([(2 * a, 2 * HAUT_COULOIR), (2 * b, 2 * HAUT_COULOIR), (2 * c, n), (2 * e, n)], fill=255))
    return image


os.makedirs(SORTIE, exist_ok=True)
with open(os.path.join(SORTIE, 'horizon.svg'), 'w') as f:
    f.write(svg())
grande = png()
for cote in (180, 192, 512):
    grande.resize((cote, cote), Image.LANCZOS).save(os.path.join(SORTIE, f'horizon-{cote}.png'), optimize=True)
