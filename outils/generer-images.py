"""Génère les images web (WebP, plusieurs largeurs) à partir des photos de CHAMASITE.

Les photos originales ne sont jamais modifiées. Chaque toile est redressée à
partir de ses quatre coins, puis exportée dans CHAMASITE/web. Le script écrit
aussi media.js, que le site utilise pour connaître les dimensions.

    pip install pillow
    python outils/generer-images.py

Pour une nouvelle œuvre : ajouter sa photo dans CHAMASITE, puis une ligne dans
COINS (haut-gauche, haut-droite, bas-droite, bas-gauche, en pixels de la photo).
Sans ligne dans COINS, la photo entière est utilisée.
Le cadre visible sur certaines photos est laissé hors des coins : le même cadre de noyer
à filet doré est ensuite posé autour de chaque toile (fonction encadrer).
"""

import json
import random
from concurrent.futures import ThreadPoolExecutor
from math import dist
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

RACINE = Path(__file__).resolve().parent.parent
SOURCE = RACINE / "CHAMASITE"
SORTIE = SOURCE / "web"
LARGEURS = (480, 800, 1200)

COINS = {
    "oeuvre-01": [(0, 0), (1001, 0), (988, 1277), (14, 1273)],
    "oeuvre-02": [(242, 255), (1055, 253), (1052, 1345), (240, 1343)],
    "oeuvre-03": [(45, 0), (1565, 0), (1555, 1514), (8, 1481)],
    "oeuvre-04": [(27, 390), (931, 372), (932, 961), (9, 930)],
    "oeuvre-05": [(46, 66), (1027, 55), (1008, 1236), (59, 1208)],
    "oeuvre-06": [(37, 52), (1231, 48), (1210, 1218), (62, 1216)],
    "oeuvre-07": [(69, 87), (1214, 69), (1204, 859), (95, 859)],
    "oeuvre-08": [(8, 17), (1040, 10), (1053, 1230), (36, 1249)],
    "oeuvre-09": [(22, 7), (1073, 17), (1063, 1261), (6, 1270)],
    "oeuvre-10": [(25, 47), (1218, 34), (1210, 1229), (24, 1224)],
    "oeuvre-11": [(54, 35), (1558, 53), (1565, 1564), (25, 1557)],
    "oeuvre-12": [(111, 119), (1112, 127), (1077, 1507), (118, 1504)],
    "oeuvre-15": [(53, 45), (1235, 55), (1218, 971), (48, 947)],
    "oeuvre-16": [(0, 18), (1574, 16), (1597, 1573), (0, 1573)],
}
# Toile du lion, pour l'ouverture de la page d'accueil.
HERO = "oeuvre-05"
# Zone de photo dans laquelle les fractions de TOUCHES sont exprimées, quand elle dépasse la toile.
COINS_TOUCHES = {
    "oeuvre-07": [(7, 28), (1278, 10), (1265, 918), (38, 921)],
    "oeuvre-12": [(1, 6), (1219, 23), (1174, 1596), (11, 1593)],
    "oeuvre-15": [(14, 5), (1277, 14), (1254, 1005), (7, 986)],
}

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
    toile = redresser(Image.open(SOURCE / f"{oeuvre}.jpeg").convert("RGB"), {**COINS, **COINS_TOUCHES}[oeuvre])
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


def baguette(longueur, epaisseur, lumiere, alea):
    """Une baguette de noyer vue de face, bord extérieur en haut, filet doré en bas."""
    # Relief : arête claire, gorge sombre, arrondi, puis filet doré.
    points = [(0, 0.55), (0.04, 1.25), (0.12, 1.0), (0.3, 0.72), (0.5, 0.95), (0.7, 1.18), (0.8, 0.8), (0.835, 0.4)]
    profil = Image.new("RGB", (1, epaisseur))
    for y in range(epaisseur):
        u = y / epaisseur
        if u >= 0.84:
            v = (u - 0.84) / 0.16
            ton = (0.72 + 0.5 * (1 - abs(2 * v - 0.8))) * (0.75 + 0.25 * lumiere)
            couleur = (205, 163, 88)
        else:
            k = max(i for i, p in enumerate(points) if p[0] <= u)
            (u0, a), (u1, b) = points[k], points[min(k + 1, len(points) - 1)]
            ton = (a + (b - a) * (u - u0) / ((u1 - u0) or 1)) * lumiere
            couleur = (92, 56, 36)
        profil.putpixel((0, y), tuple(min(255, round(c * ton)) for c in couleur))
    bois = profil.resize((longueur, epaisseur))
    # Veines : un bruit très étiré dans le sens du bois.
    veines = Image.new("L", (longueur // 40 + 2, epaisseur))
    veines.putdata([alea.randint(168, 255) for _ in range(veines.width * veines.height)])
    veines = veines.resize((longueur, epaisseur), Image.Resampling.BICUBIC)
    veines.paste(255, (0, round(epaisseur * 0.84), longueur, epaisseur))
    return ImageChops.multiply(bois, Image.merge("RGB", [veines] * 3))


def encadrer(toile):
    """Pose autour de la toile le cadre commun à tous les tableaux. La peinture n'est pas recouverte."""
    e = round((toile.width * toile.height) ** 0.5 * 0.062)
    l, h = toile.width + 2 * e, toile.height + 2 * e
    alea = random.Random(7)
    image = Image.new("RGB", (l, h))
    image.paste(toile, (e, e))
    # Ombre fine du cadre sur le haut et la gauche de la toile.
    ombre = Image.new("L", toile.size, 0)
    ImageDraw.Draw(ombre).rectangle((0, 0, *toile.size), outline=150, width=max(2, e // 14))
    ombre = ombre.filter(ImageFilter.GaussianBlur(e / 12))
    image.paste((10, 8, 6), (e, e), ombre)
    haut, bas = baguette(l, e, 1.12, alea), baguette(l, e, 0.86, alea).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    gauche = baguette(h, e, 1.0, alea).transpose(Image.Transpose.TRANSPOSE)
    droite = baguette(h, e, 0.92, alea).transpose(Image.Transpose.TRANSPOSE).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    for cote, position, onglet in (
        (haut, (0, 0), [(0, 0), (l, 0), (l - e, e), (e, e)]),
        (bas, (0, h - e), [(e, 0), (l - e, 0), (l, e), (0, e)]),
        (gauche, (0, 0), [(0, 0), (e, e), (e, h - e), (0, h)]),
        (droite, (l - e, 0), [(e, 0), (e, h), (0, h - e), (0, e)]),
    ):
        grand = Image.new("L", cote.size, 0)
        ImageDraw.Draw(grand).polygon(onglet, fill=255)
        image.paste(cote, position, grand)
    trait = ImageDraw.Draw(image)
    for a, b in (((0, 0), (e, e)), ((l, 0), (l - e, e)), ((0, h), (e, h - e)), ((l, h), (l - e, h - e))):
        trait.line((a, b), fill=(38, 22, 14), width=max(1, e // 40))
    return image, e


def exporter_salon():
    """Le salon « avant » en dessin au crayon, son mur à repeindre et les bords peints de la scène."""
    salon = Image.open(SOURCE / "salon-avant.png").convert("RGB")
    l, h = salon.size
    gris = ImageOps.grayscale(salon)
    contours = ImageChops.subtract(gris.filter(ImageFilter.GaussianBlur(7)), gris, scale=0.42)
    fins = ImageChops.subtract(gris.filter(ImageFilter.GaussianBlur(1.6)), gris, scale=0.3)
    crayon = ImageOps.invert(ImageChops.lighter(contours, fins))
    crayon = ImageChops.multiply(crayon, gris.point(lambda v: min(255, 196 + v // 3)))
    medias = {"esquisse": exporter(ImageOps.colorize(crayon, "#1d3046", "#fbf8f0"), "salon-esquisse", 60)}

    # Mur : tout ce qui est derrière les meubles, les lampes, les fleurs et le rideau.
    f = l / 790
    mur = Image.new("L", (l, h), 0)
    d = ImageDraw.Draw(mur)
    p = lambda *xy: [(x * f, y * f) for x, y in xy]
    d.polygon(p((8, 147), (748, 147), (742, 520), (742, 672), (722, 690), (722, 634), (712, 583), (669, 583), (662, 634), (662, 690), (603, 690), (594, 672), (575, 662), (508, 656), (298, 660), (232, 660), (190, 690), (154, 690), (165, 632), (158, 583), (117, 583), (110, 632), (110, 690), (84, 604), (8, 540)), fill=255)
    vif = salon.convert("HSV").getchannel("S").point(lambda v: 255 if v > 95 else 0).filter(ImageFilter.MaxFilter(3))
    fleurs = Image.new("L", (l, h), 0)
    fleurs.paste(vif.crop((0, round(530 * f), round(110 * f), round(700 * f))), (0, round(530 * f)))
    coussins = Image.new("L", (l, h), 0)
    zone = (round(200 * f), round(640 * f), round(620 * f), round(700 * f))
    coussins.paste(vif.crop(zone), zone[:2])
    mur = ImageChops.subtract(ImageChops.subtract(mur, fleurs), coussins).filter(ImageFilter.GaussianBlur(1.2))
    masque = Image.new("RGBA", (l, h))
    masque.putalpha(mur)
    masque.save(SORTIE / "salon-mur.webp", quality=40, alpha_quality=80, method=5)

    # Contour de la scène : de larges passages de brosse, pleins au centre.
    forme = Image.new("L", (900, 990), 0)
    for i in range(8):
        passage = coup_de_pinceau(40 + i, 1100, 300).resize((900, 210))
        if i % 2:
            passage = passage.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        haut = round(-14 + i * 114)
        forme.paste(255, (0, haut), passage)
    ImageDraw.Draw(forme).rectangle((70, 40, 830, 950), fill=255)
    # Limite entre l'avant et l'après, et trait chargé de peinture posé dessus.
    alea = random.Random(5)
    bord = Image.new("L", (280, 1000), 0)
    d = ImageDraw.Draw(bord)
    for _ in range(620):
        y = alea.uniform(-4, 1004)
        d.line((alea.uniform(70, 190), y, 280, y + alea.uniform(-3, 3)), fill=alea.randint(215, 255), width=alea.choice((2, 3, 4)))
    d.rectangle((190, 0, 280, 1000), fill=255)
    lame = coup_de_pinceau(23).resize((1000, 190)).transpose(Image.Transpose.ROTATE_270)
    for nom, alpha in (("salon-forme", forme), ("salon-bord", bord), ("salon-trait", lame)):
        image = Image.new("RGBA", alpha.size)
        image.putalpha(alpha)
        image.save(SORTIE / f"{nom}.webp", quality=40, alpha_quality=50, method=5)
    return medias


def traiter(fichier):
    image = Image.open(fichier).convert("RGB")
    if fichier.stem in COINS:
        image = redresser(image, COINS[fichier.stem])
    encadree, epaisseur = encadrer(image)
    return f"CHAMASITE/{fichier.name}", {
        **exporter(encadree, fichier.stem),
        "cadre": [round(epaisseur / encadree.width, 4), round(epaisseur / encadree.height, 4)],
        "palette": palette(image),
    }


def main():
    SORTIE.mkdir(exist_ok=True)
    # 13 et 14 sont des doublons retirés du catalogue.
    fichiers = [f for f in sorted(SOURCE.glob("oeuvre-*.*")) if f.stem not in ("oeuvre-13", "oeuvre-14")]
    with ThreadPoolExecutor() as groupe:
        medias = dict(groupe.map(traiter, fichiers))
    lion = redresser(Image.open(SOURCE / f"{HERO}.jpeg").convert("RGB"), COINS[HERO])
    medias["hero"] = exporter(detourer(lion), "hero-lion", 62, (480, 640, 800))
    exporter_touches()
    # Détail signé, montré sur la page À propos.
    toile = redresser(Image.open(SOURCE / "oeuvre-03.jpeg").convert("RGB"), COINS["oeuvre-03"])
    l, h = toile.size
    medias["signature"] = exporter(toile.crop((round(l * 0.62), round(h * 0.72), round(l * 0.985), round(h * 0.985))), "signature", 84)
    medias["CHAMASITE/salon-avant.png"] = exporter(Image.open(SOURCE / "salon-avant.png").convert("RGB"), "salon-avant")
    medias.update(exporter_salon())
    (RACINE / "media.js").write_text(
        "// Fichier généré par outils/generer-images.py\nconst artMedia = "
        + json.dumps(medias, ensure_ascii=False, indent=1)
        + ";\n",
        encoding="utf-8",
    )
    print(f"{len(medias)} images exportées dans {SORTIE}")


if __name__ == "__main__":
    main()
