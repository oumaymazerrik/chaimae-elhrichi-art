"""Génère les images web (WebP, plusieurs largeurs) à partir des photos de CHAMASITE.

Les photos originales ne sont jamais modifiées. Chaque toile est redressée à
partir de ses quatre coins, puis exportée dans CHAMASITE/web. Le script écrit
aussi media.js, que le site utilise pour connaître les dimensions.

    pip install pillow
    python outils/generer-images.py

Pour une nouvelle œuvre : ajouter sa photo dans CHAMASITE, puis une ligne dans
COINS (haut-gauche, haut-droite, bas-droite, bas-gauche, en pixels de la photo).
Sans ligne dans COINS, la photo entière est utilisée.
"""

import json
import random
from concurrent.futures import ThreadPoolExecutor
from math import dist
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

RACINE = Path(__file__).resolve().parent.parent
SOURCE = RACINE / "CHAMASITE"
SORTIE = SOURCE / "web"
LARGEURS = (480, 800, 1200)

COINS = {
    "oeuvre-01": [(0, 0), (1001, 0), (988, 1277), (14, 1273)],
    "oeuvre-02": [(3, 10), (1303, 10), (1291, 1596), (2, 1580)],
    "oeuvre-03": [(45, 0), (1565, 0), (1555, 1514), (8, 1481)],
    "oeuvre-04": [(27, 390), (931, 372), (932, 961), (9, 930)],
    "oeuvre-05": [(4, 23), (1074, 9), (1053, 1276), (15, 1250)],
    "oeuvre-06": [(0, 7), (1266, 5), (1249, 1258), (21, 1260)],
    "oeuvre-07": [(7, 28), (1278, 10), (1265, 918), (38, 921)],
    "oeuvre-08": [(8, 17), (1040, 10), (1053, 1230), (36, 1249)],
    "oeuvre-09": [(22, 7), (1073, 17), (1063, 1261), (6, 1270)],
    "oeuvre-10": [(25, 47), (1218, 34), (1210, 1229), (24, 1224)],
    "oeuvre-11": [(54, 35), (1558, 53), (1565, 1564), (25, 1557)],
    "oeuvre-12": [(1, 6), (1219, 23), (1174, 1596), (11, 1593)],
    "oeuvre-15": [(14, 5), (1277, 14), (1254, 1005), (7, 986)],
    "oeuvre-16": [(0, 18), (1574, 16), (1597, 1573), (0, 1573)],
}
# Toile du lion sans son cadre, pour l'ouverture de la page d'accueil.
HERO = ("oeuvre-05", [(46, 66), (1027, 55), (1008, 1236), (59, 1208)])

# Coups de pinceau : une matière prélevée dans une toile (centre x, centre y, largeur, en fractions).
TOUCHES = {
    "flammes": ("oeuvre-15", 0.31, 0.17, 0.42),
    "rose": ("oeuvre-01", 0.62, 0.12, 0.7),
    "ocean": ("oeuvre-07", 0.72, 0.72, 0.4),
    "couchant": ("oeuvre-12", 0.4, 0.17, 0.5),
    "tournesols": ("oeuvre-15", 0.24, 0.9, 0.38),
}


def redresser(image, coins):
    hg, hd, bd, bg = coins
    largeur = round((dist(hg, hd) + dist(bg, bd)) / 2)
    hauteur = round((dist(hg, bg) + dist(hd, bd)) / 2)
    # Transform.PERSPECTIVE demande les coefficients sortie -> entrée.
    destination = [(0, 0), (largeur, 0), (largeur, hauteur), (0, hauteur)]
    lignes = []
    for (x, y), (u, v) in zip(destination, coins):
        lignes.append([x, y, 1, 0, 0, 0, -u * x, -u * y, u])
        lignes.append([0, 0, 0, x, y, 1, -v * x, -v * y, v])
    for i in range(8):
        pivot = max(range(i, 8), key=lambda r: abs(lignes[r][i]))
        lignes[i], lignes[pivot] = lignes[pivot], lignes[i]
        lignes[i] = [valeur / lignes[i][i] for valeur in lignes[i]]
        for r in range(8):
            if r != i:
                facteur = lignes[r][i]
                lignes[r] = [a - facteur * b for a, b in zip(lignes[r], lignes[i])]
    return image.transform(
        (largeur, hauteur),
        Image.Transform.PERSPECTIVE,
        [ligne[8] for ligne in lignes],
        Image.Resampling.BICUBIC,
    )


def exporter(image, nom, qualite=79, largeurs=LARGEURS):
    largeurs = [l for l in largeurs if l < image.width * 0.85] + [image.width]
    for largeur in largeurs:
        copie = image.resize((largeur, round(image.height * largeur / image.width)), Image.Resampling.LANCZOS)
        copie.save(SORTIE / f"{nom}-{largeur}.webp", quality=qualite, method=5)
    return {"base": f"CHAMASITE/web/{nom}", "w": image.width, "h": image.height, "widths": largeurs}


def palette(image, nombre=5):
    """Les couleurs principales de la toile, sans son cadre."""
    l, h = image.size
    petite = image.crop((l // 9, h // 9, l - l // 9, h - h // 9)).resize((120, 120))
    reduite = petite.quantize(28, method=Image.Quantize.MEDIANCUT)
    p = reduite.getpalette()
    couleurs = [(n, tuple(p[3 * k : 3 * k + 3])) for n, k in reduite.getcolors()]
    couleurs.sort(key=lambda c: c[0] ** 0.45 * (8 + max(c[1]) - min(c[1])), reverse=True)
    choix = []
    for ecart in (58, 40, 25):
        for _, c in couleurs:
            if len(choix) < nombre and all(dist(c, d) > ecart for d in choix):
                choix.append(c)
    return ["#%02x%02x%02x" % c for c in choix]


def coup_de_pinceau(graine, l=1100, h=300):
    """Masque d'un coup de brosse : des centaines de poils qui s'épuisent en fin de geste."""
    alea = random.Random(graine)
    masque = Image.new("L", (l, h), 0)
    dessin = ImageDraw.Draw(masque)
    courbe = alea.uniform(-26, 26)
    for i in range(330):
        t = i / 329
        y0 = h * (0.13 + 0.74 * t)
        bord = 1 - abs(2 * t - 1)
        debut = alea.uniform(8, 60) + (1 - min(1, bord * 5)) * alea.uniform(0, 130)
        fin = l - 12 - alea.random() ** 2.2 * l * (0.34 if bord > 0.25 else 0.6)
        seche = alea.random() < 0.3
        ton, x, phase = alea.randint(190, 255), debut, alea.uniform(0, 6)
        points = []
        while x < fin:
            u = x / l
            points.append((x, y0 + courbe * 4 * u * (1 - u) + 1.6 * ((phase + u * 9) % 2 - 1)))
            if seche and u > 0.45 and alea.random() < 0.16:
                if len(points) > 1:
                    dessin.line(points, fill=ton, width=2)
                points, x = [], x + alea.uniform(8, 50)
            x += 12
        if len(points) > 1:
            dessin.line(points, fill=ton, width=alea.choice((1, 2, 2, 3)))
    return masque.filter(ImageFilter.GaussianBlur(0.7))


def exporter_touche(graine, nom, oeuvre, cx, cy, part):
    toile = redresser(Image.open(SOURCE / f"{oeuvre}.jpeg").convert("RGB"), COINS[oeuvre])
    l = round(toile.width * part)
    h = round(l * 300 / 1100)
    x = min(max(0, round(toile.width * cx - l / 2)), toile.width - l)
    y = min(max(0, round(toile.height * cy - h / 2)), toile.height - h)
    matiere = toile.crop((x, y, x + l, y + h)).resize((1100, 300), Image.Resampling.LANCZOS)
    matiere.putalpha(coup_de_pinceau(graine))
    matiere.save(SORTIE / f"touche-{nom}.webp", quality=62, method=3, alpha_quality=60)


def exporter_touches():
    with ThreadPoolExecutor() as groupe:
        taches = [groupe.submit(exporter_touche, g, nom, *t) for g, (nom, t) in enumerate(TOUCHES.items(), start=3)]
        for tache in taches:
            tache.result()
    trait = Image.new("RGBA", (1100, 300))
    trait.putalpha(coup_de_pinceau(21))
    trait.resize((550, 150)).save(SORTIE / "trait.webp", quality=50, method=3, alpha_quality=50)


def detourer(image):
    """Rend transparent le fond noir autour du lion ; la peinture elle-même ne change pas."""
    l, h = image.size
    petit = image.convert("L").resize((l // 4, h // 4)).filter(ImageFilter.GaussianBlur(1.5))
    # Le pelage est chaud ou très clair ; les reflets du fond noir sont froids et ternes.
    couleur = image.resize((l // 4, h // 4)).filter(ImageFilter.GaussianBlur(1.5))
    rouge, _, bleu = couleur.split()
    chaud = ImageChops.subtract(rouge, bleu).point(lambda v: 255 if v > 9 else 0)
    chaud = ImageChops.lighter(chaud, petit.point(lambda v: 255 if v > 120 else 0))
    masque = ImageChops.darker(petit.point(lambda v: 255 if v > 58 else 0), chaud)
    masque = masque.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.MinFilter(13))
    # Remplit les creux sombres du pelage, puis ne garde que la forme centrale.
    fond = Image.new("L", (masque.width + 2, masque.height + 2), 0)
    fond.paste(masque, (1, 1))
    ImageDraw.floodfill(fond, (0, 0), 128)
    plein = fond.point(lambda v: 0 if v == 128 else 255)
    ImageDraw.floodfill(plein, (plein.width // 2, plein.height // 2), 200)
    plein = plein.point(lambda v: 255 if v == 200 else 0).crop((1, 1, masque.width + 1, masque.height + 1))
    copie = image.copy()
    copie.putalpha(plein.filter(ImageFilter.GaussianBlur(3)).resize((l, h), Image.Resampling.BICUBIC))
    return copie


def traiter(fichier):
    image = Image.open(fichier).convert("RGB")
    if fichier.stem in COINS:
        image = redresser(image, COINS[fichier.stem])
    return f"CHAMASITE/{fichier.name}", {**exporter(image, fichier.stem), "palette": palette(image)}


def main():
    SORTIE.mkdir(exist_ok=True)
    # 13 et 14 sont des doublons retirés du catalogue.
    fichiers = [f for f in sorted(SOURCE.glob("oeuvre-*.*")) if f.stem not in ("oeuvre-13", "oeuvre-14")]
    with ThreadPoolExecutor() as groupe:
        medias = dict(groupe.map(traiter, fichiers))
    nom, coins = HERO
    lion = redresser(Image.open(SOURCE / f"{nom}.jpeg").convert("RGB"), coins)
    medias["hero"] = exporter(detourer(lion), "hero-lion", 62, (480, 640, 800))
    exporter_touches()
    # Détail signé, montré sur la page À propos.
    toile = redresser(Image.open(SOURCE / "oeuvre-03.jpeg").convert("RGB"), COINS["oeuvre-03"])
    l, h = toile.size
    medias["signature"] = exporter(toile.crop((round(l * 0.62), round(h * 0.72), round(l * 0.985), round(h * 0.985))), "signature", 84)
    for piece in ("salon-avant", "salon-apres"):
        medias[f"CHAMASITE/{piece}.png"] = exporter(Image.open(SOURCE / f"{piece}.png").convert("RGB"), piece)
    (RACINE / "media.js").write_text(
        "// Fichier généré par outils/generer-images.py\nconst artMedia = "
        + json.dumps(medias, ensure_ascii=False, indent=1)
        + ";\n",
        encoding="utf-8",
    )
    print(f"{len(medias)} images exportées dans {SORTIE}")


if __name__ == "__main__":
    main()
