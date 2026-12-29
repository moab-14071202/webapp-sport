"""Fabrique public/aliments.json à partir de la table Ciqual de l'Anses.

    pip install openpyxl
    python outils/aliments.py Table_Ciqual_2025_FR_2025_11_03.xlsx

Table à télécharger sur https://ciqual.anses.fr (rubrique Téléchargement), sous Licence Ouverte :
la source et sa version doivent rester affichées dans l'app, et les valeurs ne pas être changées.
"""
import json
import sys
import warnings
from pathlib import Path

import openpyxl

SOURCE = 'Anses. 2025. Table de composition nutritionnelle des aliments Ciqual'
DESTINATION = Path(__file__).parent.parent / 'public' / 'aliments.json'
COLONNES = {  # début du titre de chaque colonne lue ; unités pour 100 g
    'code': 'alim_code',
    'nom': 'alim_nom_fr',
    'kcal': 'Energie, Règlement UE N° 1169 2011 (kcal',
    'glucides': 'Glucides (g',
    'proteines': 'Protéines, N x 6.25',
}


def propre(texte):
    return ' '.join(str(texte or '').split())


def lire_valeur(texte):
    """« 33,2 » donne 33.2 ; traces et valeurs sous le seuil de mesure donnent 0 ; « - » (non mesuré) donne None."""
    texte = propre(texte)
    if texte in ('', '-'):
        return None
    if texte == 'traces' or texte.startswith('<'):
        return 0
    valeur = round(float(texte.replace(',', '.')), 1)
    return int(valeur) if valeur == int(valeur) else valeur


def main():
    warnings.simplefilter('ignore')
    feuille = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True).worksheets[0]
    titres, *lignes = feuille.iter_rows(values_only=True)
    titres = [propre(t) for t in titres]
    place = {}
    for cle, debut in COLONNES.items():
        trouvees = [i for i, t in enumerate(titres) if t.startswith(debut)]
        if len(trouvees) != 1:
            sys.exit(f'Colonne « {debut} » : {len(trouvees)} trouvée(s), il en faut une.')
        place[cle] = trouvees[0]
    aliments = [
        [int(ligne[place['code']]), propre(ligne[place['nom']]), *(lire_valeur(ligne[place[c]]) for c in ('kcal', 'glucides', 'proteines'))]
        for ligne in lignes if ligne[place['code']]
    ]
    aliments.sort(key=lambda a: a[0])
    assert len({a[0] for a in aliments}) == len(aliments), 'Un code apparaît deux fois.'
    corps = ',\n'.join(json.dumps(a, ensure_ascii=False, separators=(',', ':')) for a in aliments)
    DESTINATION.write_text(f'{{"source":{json.dumps(SOURCE, ensure_ascii=False)},"aliments":[\n{corps}\n]}}\n', encoding='utf-8')
    print(f'{len(aliments)} aliments, {DESTINATION.stat().st_size // 1024} ko')


main()
