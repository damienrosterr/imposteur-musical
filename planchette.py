# Assemble des vues côte à côte pour les regarder d'un coup : python3 planchette.py sortie.png hauteur vue1 vue2 …
import sys
from PIL import Image
sortie, hauteur, *noms = sys.argv[1:]
h = int(hauteur); ims = []
for n in noms:
    im = Image.open(f"vues/{n}.png").convert("RGB"); ims.append(im.resize((round(im.width * h / im.height), h), Image.LANCZOS))
l = sum(i.width for i in ims) + 12 * (len(ims) - 1); p = Image.new("RGB", (l, h), "#ffffff"); x = 0
for i in ims: p.paste(i, (x, 0)); x += i.width + 12
p.save(sortie)
