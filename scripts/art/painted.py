"""Build tower sprites from hand-painted figures (scripts/art/painted/<id>_base|final.webp).

Base look and tier 3 use the base painting, tiers 4-5 the final painting
(or the base one if there is none). Path looks get a soft coloured aura that
grows with the tier. Size is matched to the sprite each look replaces.
Usage: python3 scripts/art/painted.py drake wild gong
"""
import json, sys
from pathlib import Path
from PIL import Image, ImageFilter
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'scripts' / 'art' / 'painted'
SPR = ROOT / 'public' / 'sprites'
INDEX = ROOT / 'src' / 'assets' / 'sprites.json'
MAXD = 340
PAD = 26
VARIANTS = [('', 0, 0)] + [(f'_p{p}_{t}', p, t) for p in (1, 2, 3) for t in (3, 4, 5)]
AURA = {  # one colour per upgrade path
    'drake': ('#ff7a2a', '#7dff6a', '#ffd23a'),
    'wild': ('#ff3a2a', '#ffb040', '#c070ff'),
    'gong': ('#ffd25a', '#ff8ad8', '#6ad8ff'),
}


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def aura(img, colour, strength):
    a = img.getchannel('A')
    blur = a.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(10 + 6 * strength))
    ga = (np.asarray(blur, np.float32) * min(1.0, 0.45 + 0.25 * strength)).astype(np.uint8)
    glow = Image.new('RGBA', img.size, rgb(colour) + (0,))
    glow.putalpha(Image.fromarray(ga))
    return Image.alpha_composite(glow, img)


def build(tid, index):
    base = Image.open(SRC / f'{tid}_base.webp').convert('RGBA')
    fp = SRC / f'{tid}_final.webp'
    final = Image.open(fp).convert('RGBA') if fp.exists() else base
    for suf, path, tier in VARIANTS:
        src = final if tier >= 4 else base
        im = src.copy()
        im.thumbnail((MAXD, MAXD), Image.LANCZOS)
        canvas = Image.new('RGBA', (im.width + 2 * PAD, im.height + 2 * PAD), (0, 0, 0, 0))
        canvas.alpha_composite(im, (PAD, PAD))
        im = canvas
        if path:
            im = aura(im, AURA[tid][path - 1], {3: 0, 4: 1, 5: 2}[tier] + (1 if src is base and tier >= 4 else 0))
        im = im.crop(im.getbbox())
        a = np.asarray(im.getchannel('A')) > 128
        rows = np.where(a.any(1))[0]
        y1 = rows[-1]
        band = a[max(0, y1 - int(0.06 * im.height)):y1 + 1]
        xs = np.where(band.any(0))[0]
        ax = float(np.median(xs)) / im.width
        ay = (y1 - 0.02 * im.height) / im.height
        name = f't_{tid}{suf}'
        old = index[name]
        ratio = old['h'] / (old['w'] * old['foot'])  # on-screen height in tile units
        w, h = im.size
        im.save(SPR / f'{name}.webp', 'WEBP', quality=90, method=6)
        index[name] = {'file': f'sprites/{name}.webp', 'w': w, 'h': h, 'ax': round(ax, 4), 'ay': round(ay, 4),
                       'foot': round(h / (w * ratio), 4)}


if __name__ == '__main__':
    index = json.loads(INDEX.read_text())
    for tid in sys.argv[1:]:
        build(tid, index)
    INDEX.write_text(json.dumps(index, indent=1) + '\n')
    print('built', ', '.join(sys.argv[1:]))
