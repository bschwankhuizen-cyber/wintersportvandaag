"""Maakt webversies van een foto voor een plaats.

    python3 scripts/foto.py <bronfoto.jpg> <plaats-slug> <naam>
    bv. python3 scripts/foto.py ~/Downloads/kitz.jpg kaprun skigebied-kaprun

Schrijft public/img/plaatsen/<plaats>/<naam>-1920.webp, -960.webp en -1200.jpg.
"""
import os
import sys

from PIL import Image

src, place, name = sys.argv[1:4]
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'img', 'plaatsen', place)
os.makedirs(out, exist_ok=True)
im = Image.open(src).convert('RGB')


def resized(width):
    return im.resize((width, round(im.size[1] * width / im.size[0])), Image.LANCZOS)


for w in (1920, 960):
    resized(w).save(os.path.join(out, f'{name}-{w}.webp'), 'WEBP', quality=78, method=6)
resized(1200).save(os.path.join(out, f'{name}-1200.jpg'), 'JPEG', quality=80, optimize=True, progressive=True)
print(f'Klaar: public/img/plaatsen/{place}/{name}-*.webp/.jpg')
