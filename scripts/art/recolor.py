#!/usr/bin/env python3
"""
Bandit recolourer: makes the sprites of a new bandit from an existing bandit's ten sprites (base +
three paths x tiers 3-5) by moving chosen colour ranges of the outfit to new hues, limited to
regions of the picture (so fur, pedestal and skin stay untouched).

Usage: python3 scripts/art/recolor.py <new id> [preview.png]
"""
import json
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SPRITES = os.path.join(ROOT, 'public', 'sprites')
INDEX = os.path.join(ROOT, 'src', 'assets', 'sprites.json')

# rule: hue range (deg), min saturation, min value, region (x0, y0, x1, y1 as fractions),
#       target hue (deg), saturation multiplier, value multiplier
BANDITS = {
    'goo': {
        'base': 'frost',
        'rules': [
            ((135, 182), 0.12, 0.0, (0, 0, 1, 1), 88, 1.25, 0.95),  # mint tank -> lime
            ((182, 240), 0.10, 0.0, (0.52, 0.30, 1, 0.8), 100, 1.2, 0.9),  # blaster, hose, spray -> goo green
            ((182, 250), 0.18, 0.0, (0, 0, 1, 1), 292, 1.05, 0.9),  # beanie, scarf -> purple
        ],
    },
    'thorn': {
        'base': 'ember',
        'rules': [
            ((240, 320), 0.15, 0.0, (0, 0, 1, 1), 122, 0.95, 0.92),  # robe, hat -> forest green
            ((8, 60), 0.45, 0.72, (0, 0, 1, 0.7), 95, 1.0, 1.0),  # flames -> green magic
        ],
    },
    'gong': {
        'base': 'dojo',
        'rules': [
            ((5, 40), 0.35, 0.0, (0, 0.38, 0.66, 0.74), 205, 1.0, 0.9),  # robe -> deep teal-blue
            ((5, 40), 0.40, 0.0, (0.66, 0.38, 0.8, 0.56), 205, 1.0, 0.9),  # right sleeve, above the gong stand
        ],
    },
    # heroes: three looks (levels 1 / 2 / 3) from three of a bandit's sprites
    'shade': {
        'base': 'spike',
        'hero': ['t_spike', 't_spike_p3_4', 't_spike_p3_5'],
        'rules': [
            ((330, 360), 0.35, 0.0, (0, 0, 1, 0.74), 262, 0.75, 0.45),  # red bandana -> shadow violet
            ((0, 14), 0.35, 0.0, (0, 0, 1, 0.74), 262, 0.75, 0.45),
        ],
    },
    'volt': {
        'base': 'zap',
        'hero': ['t_zap', 't_zap_p1_4', 't_zap_p1_5'],
        'rules': [
            ((38, 66), 0.45, 0.35, (0, 0, 1, 0.4), 352, 1.0, 0.95),  # hard hat -> red
            ((195, 240), 0.2, 0.0, (0, 0.3, 1, 0.76), 270, 0.7, 0.55),  # overalls -> dark violet
        ],
    },
}


def recolor(im, rules):
    rgba = np.asarray(im.convert('RGBA'))
    a = rgba[..., 3]
    hsv = np.asarray(im.convert('RGB').convert('HSV')).astype(np.float32)
    h = hsv[..., 0] * 360 / 255
    s = hsv[..., 1] / 255
    v = hsv[..., 2] / 255
    H, W = h.shape
    Y, X = np.mgrid[0:H, 0:W]
    X = X / W
    Y = Y / H
    done = np.zeros((H, W), bool)
    nh, ns, nv = h.copy(), s.copy(), v.copy()
    for rule in rules:
        (h0, h1), smin, vmin, (x0, y0, x1, y1), th, sm, vm = rule[:7]
        smax = rule[7] if len(rule) > 7 else 1.01
        m = (h >= h0) & (h <= h1) & (s >= smin) & (s <= smax) & (v >= vmin) & (X >= x0) & (X <= x1) & (Y >= y0) & (Y <= y1) & ~done
        # soft edge on saturation so outlines blend
        w = np.clip((s - smin) / 0.12, 0, 1)
        nh = np.where(m, th, nh)
        ns = np.where(m, s * (1 - w) + np.clip(s * sm, 0, 1) * w, ns)
        nv = np.where(m, np.clip(v * vm, 0, 1), nv)
        done |= m
    out = np.stack([nh / 360 * 255, ns * 255, nv * 255], -1).round().clip(0, 255).astype(np.uint8)
    rgb = np.asarray(Image.fromarray(out, 'HSV').convert('RGB'))
    return Image.fromarray(np.dstack([rgb, a]), 'RGBA')


def main():
    nid = sys.argv[1]
    spec = BANDITS[nid]
    idx = json.load(open(INDEX))
    if 'hero' in spec:
        jobs = [(src, 'h_%s_%d' % (nid, i + 1)) for i, src in enumerate(spec['hero'])]
    else:
        names = [''] + ['_p%d_%d' % (p, t) for p in (1, 2, 3) for t in (3, 4, 5)]
        jobs = [('t_%s%s' % (spec['base'], suf), 't_%s%s' % (nid, suf)) for suf in names]
    prev = []
    for src, dst in jobs:
        im = Image.open(os.path.join(SPRITES, src + '.webp'))
        out = recolor(im, spec['rules'])
        out.save(os.path.join(SPRITES, dst + '.webp'), 'WEBP', quality=90, method=6)
        info = dict(idx[src])
        info['file'] = 'sprites/%s.webp' % dst
        idx[dst] = info
        prev.append(out)
    json.dump(dict(sorted(idx.items())), open(INDEX, 'w'), indent=1)
    open(INDEX, 'a').write('\n')
    if len(sys.argv) > 2:
        hh = max(p.height for p in prev)
        sheet = Image.new('RGBA', (sum(p.width for p in prev[:5]) + 400, hh), (110, 110, 110, 255))
        x = 0
        for p in (prev if len(prev) < 5 else [prev[0], prev[3], prev[6], prev[9], prev[2]]):
            sheet.alpha_composite(p, (x, 0))
            x += p.width
        sheet.convert('RGB').save(sys.argv[2])


if __name__ == '__main__':
    main()
