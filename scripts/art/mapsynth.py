#!/usr/bin/env python3
"""
Map painter: builds the painted background (m_<id>.webp) of a new map out of the existing painted
maps, so new maps share their hand-painted look without any image generator.

  ground     patch synthesis from the source map's open ground (low frequencies evened out)
  track      a straight stretch of the source track, warped along the new track
  obstacles  cut out of the source maps (trees, ponds, crystals, ...) and stamped where the new
             map's obstacles are, scaled / rotated to their shape
  tint       optional colour shift (the autumn map turns the greens golden)

Usage: npx vite-node scripts/art/dumpMaps.ts maps.json && python3 scripts/art/mapsynth.py maps.json <id>...
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SPRITES = os.path.join(ROOT, 'public', 'sprites')
IW, IH = 2400, 1357
SX, SY = IW / 1600, IH / 900

# which painted maps a theme borrows from (first = ground and track)
SOURCES = {
    'meadow': ['meadow', 'rivers'],
    'river': ['meadow', 'rivers'],
    'cave': ['caverns'],
    'lava': ['forge'],
    'snow': ['fjord'],
    'candy': ['candy'],
}
# extra track border (world units) copied with the track: grass lip, rail ballast, biscuit rim
RIM = {'meadow': 10, 'river': 10, 'cave': 12, 'lava': 12, 'snow': 10, 'candy': 8}
# how far around an obstacle its cut-out reaches (multiples of its radius): shadows, shores
REACH = {'tree': 1.5, 'pine': 1.5, 'bush': 1.55, 'pond': 1.3, 'water': 1.22, 'ice': 1.28, 'lava': 1.3, 'pit': 1.35,
         'crystal': 1.55, 'choco': 1.12, 'lollipop': 1.45, 'cupcake': 1.5, 'gumdrop': 1.55, 'snowman': 1.6,
         'rock': 1.6, 'boulder': 1.45, 'stump': 1.6, 'mushroom': 1.9, 'vent': 1.6}

# source obstacles that don't match their kind's look (the meadow's tin can is a 'rock')
EXCLUDE = {('meadow', 0), ('rivers', 7), ('rivers', 8)}

# per new map: tint, obstacles to skip when stamping, explicit sources (obstacle index -> (map, index))
STYLE = {
    'autumn': {'tint': 'autumn'},
    'crossing': {'pick': {0: ('meadow', 1), 1: ('meadow', 1)}},
}


def load(path):
    return np.asarray(Image.open(path).convert('RGB'), dtype=np.float32) / 255.0


def save(arr, path, q=90):
    Image.fromarray(np.clip(arr * 255 + 0.5, 0, 255).astype(np.uint8)).save(path, 'WEBP', quality=q, method=6)


def blur(arr, r):
    """Gaussian blur of an HxWxC float image via PIL (per channel, 8-bit is enough for low freqs)."""
    out = np.empty_like(arr)
    for c in range(arr.shape[2]):
        im = Image.fromarray(np.clip(arr[:, :, c] * 255, 0, 255).astype(np.uint8))
        small = im.resize((max(1, arr.shape[1] // 8), max(1, arr.shape[0] // 8)), Image.BILINEAR)
        small = small.filter(ImageFilter.GaussianBlur(r / 8))
        out[:, :, c] = np.asarray(small.resize((arr.shape[1], arr.shape[0]), Image.BICUBIC), dtype=np.float32) / 255
    return out


def bilinear(img, x, y):
    """Samples img (H,W,C) at float pixel coords x, y (same shape arrays)."""
    h, w = img.shape[:2]
    x = np.clip(x, 0, w - 1.001)
    y = np.clip(y, 0, h - 1.001)
    x0 = np.floor(x).astype(np.int32)
    y0 = np.floor(y).astype(np.int32)
    fx = (x - x0)[..., None]
    fy = (y - y0)[..., None]
    a = img[y0, x0]
    b = img[y0, x0 + 1]
    c = img[y0 + 1, x0]
    d = img[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def path_field(dense, maxd):
    """Distance (world units) of every image pixel to the nearest track, the arc length there and
    the signed sideways offset. Pixels farther than maxd keep dist=inf."""
    dist = np.full((IH, IW), np.inf, np.float32)
    S = np.zeros((IH, IW), np.float32)
    T = np.zeros((IH, IW), np.float32)
    for d in dense:
        xs, ys, cum = np.array(d['xs']), np.array(d['ys']), np.array(d['cum'])
        for i in range(len(xs) - 1):
            ax, ay, bx, by = xs[i], ys[i], xs[i + 1], ys[i + 1]
            x0 = max(0, int((min(ax, bx) - maxd) * SX))
            x1 = min(IW, int((max(ax, bx) + maxd) * SX) + 2)
            y0 = max(0, int((min(ay, by) - maxd) * SY))
            y1 = min(IH, int((max(ay, by) + maxd) * SY) + 2)
            if x0 >= x1 or y0 >= y1:
                continue
            X, Y = np.meshgrid((np.arange(x0, x1) + 0.5) / SX, (np.arange(y0, y1) + 0.5) / SY)
            dx, dy = bx - ax, by - ay
            L2 = dx * dx + dy * dy
            if L2 < 1e-6:
                continue
            u = np.clip(((X - ax) * dx + (Y - ay) * dy) / L2, 0, 1)
            px, py = ax + u * dx, ay + u * dy
            dd = np.hypot(X - px, Y - py)
            sgn = np.sign(dx * (Y - ay) - dy * (X - ax))
            sub = dist[y0:y1, x0:x1]
            m = dd < sub
            sub[m] = dd[m]
            S[y0:y1, x0:x1][m] = (cum[i] + u * math.sqrt(L2))[m]
            T[y0:y1, x0:x1][m] = (dd * sgn)[m]
    return dist, S, T


def obstacle_mask(m, pad):
    """1 where (in image px) a map's obstacles (grown by pad world units) cover the picture."""
    X, Y = np.meshgrid((np.arange(IW) + 0.5) / SX, (np.arange(IH) + 0.5) / SY)
    out = np.zeros((IH, IW), bool)
    for o in m['obstacles']:
        rx = o['r'] * REACH.get(o['kind'], 1.4) + pad
        ry = o.get('ry', o['r']) * REACH.get(o['kind'], 1.4) + pad
        rot = o.get('rot', 0)
        c, s = math.cos(-rot), math.sin(-rot)
        u = (X - o['x']) * c - (Y - o['y']) * s
        v = (X - o['x']) * s + (Y - o['y']) * c
        out |= (u / rx) ** 2 + (v / ry) ** 2 < 1
    return out


class Source:
    """A painted map prepared for borrowing."""

    def __init__(self, m):
        self.m = m
        self.img = load(os.path.join(SPRITES, 'm_%s.webp' % m['id']))
        dist, _, _ = path_field(m['dense'], m['pathWidth'] / 2 + 80)
        self.dist = np.where(np.isfinite(dist), dist, 1e4).astype(np.float32)
        self.low = blur(self.img, 90)
        hw = m['pathWidth'] / 2
        clean = (self.dist > hw + 45) & ~obstacle_mask(m, 18)
        self.clean = clean
        self.mean = self.img[clean].mean(axis=0)
        # integral image to find fully clean patches quickly
        self.ii = np.pad(np.cumsum(np.cumsum(clean.astype(np.int64), 0), 1), ((1, 0), (1, 0)))
        self.strip = None
        self.spots = {}

    def patch_spots(self, P):
        """Top-left corners of all fully clean P x P patches (on a 6 px grid)."""
        if P not in self.spots:
            ii = self.ii
            h, w = self.img.shape[:2]
            ys, xs = np.mgrid[0:h - P:6, 0:w - P:6]
            ok = ii[ys + P, xs + P] - ii[ys, xs + P] - ii[ys + P, xs] + ii[ys, xs] == P * P
            self.spots[P] = np.stack([xs[ok], ys[ok]], 1)
            print('  %s: %d clean ground patches' % (self.m['id'], len(self.spots[P])))
        return self.spots[P]

    def track_strip(self, rim):
        """A straight piece of the source track, unrolled: rows = sideways offset, cols = arc."""
        if self.strip is not None:
            return self.strip
        m = self.m
        best = None
        for d in m['dense']:
            xs, ys, cum = np.array(d['xs']), np.array(d['ys']), np.array(d['cum'])
            ang = np.unwrap(np.arctan2(np.diff(ys), np.diff(xs)))
            n = len(ang)
            i = 0
            while i < n:
                j = i
                while j + 1 < n and abs(ang[j + 1] - ang[i]) < 0.03:
                    j += 1
                # inside the picture with a margin, away from obstacles
                ok = [k for k in range(i, j + 1) if 60 < xs[k] < 1540 and 60 < ys[k] < 840]
                if ok:
                    a, b = ok[0] + 6, ok[-1] - 6
                    if b > a and (best is None or cum[b] - cum[a] > best[2] - best[1]):
                        best = (d, cum[a], cum[b], ang[i])
                i = j + 1
        d, s0, s1, ang = best
        xs, ys, cum = np.array(d['xs']), np.array(d['ys']), np.array(d['cum'])
        L = s1 - s0
        hw = m['pathWidth'] / 2 + rim
        ss = np.arange(0, L, 1 / SX)
        ts = np.arange(-hw, hw, 1 / SY)
        Sg, Tg = np.meshgrid(ss, ts)
        bx = np.interp(s0 + Sg, cum, xs)
        by = np.interp(s0 + Sg, cum, ys)
        nx, ny = -math.sin(ang), math.cos(ang)
        wx, wy = bx + nx * Tg, by + ny * Tg
        self.strip = (bilinear(self.img, wx * SX, wy * SY), L, hw)
        print('  track strip from %s: %.0f units long' % (m['id'], L))
        return self.strip


def synth_ground(src, rng):
    # patch size (px): as big as the source's open ground allows
    P = next((p for p in (220, 180, 150, 120) if len(src.patch_spots(p)) >= 120), 120)
    step = int(P * 0.6)
    out = np.zeros((IH, IW, 3), np.float32) + src.mean
    have = np.zeros((IH, IW), np.float32)
    win1 = smoothstep(0, 0.28, np.minimum(np.arange(P) + 0.5, P - np.arange(P) - 0.5) / P)
    win = np.outer(win1, win1)
    cells = [(x, y) for y in range(-P // 2, IH, step) for x in range(-P // 2, IW, step)]
    rng.shuffle(cells)
    spots = src.patch_spots(P)
    j = P // 8
    for cx, cy in cells:
        x = int(cx + rng.integers(-j, j + 1))
        y = int(cy + rng.integers(-j, j + 1))
        sx, sy = (int(v) for v in spots[rng.integers(0, len(spots))])
        patch = src.img[sy:sy + P, sx:sx + P] - src.low[sy:sy + P, sx:sx + P] + src.mean
        # clip to canvas
        ox0, oy0 = max(0, x), max(0, y)
        ox1, oy1 = min(IW, x + P), min(IH, y + P)
        if ox0 >= ox1 or oy0 >= oy1:
            continue
        px0, py0 = ox0 - x, oy0 - y
        pp = patch[py0:py0 + oy1 - oy0, px0:px0 + ox1 - ox0]
        ww = win[py0:py0 + oy1 - oy0, px0:px0 + ox1 - ox0][..., None]
        # first patch on bare canvas is fully opaque
        a = np.where(have[oy0:oy1, ox0:ox1, None] > 0, ww, 1.0)
        out[oy0:oy1, ox0:ox1] = out[oy0:oy1, ox0:ox1] * (1 - a) + pp * a
        have[oy0:oy1, ox0:ox1] = 1
    return out


def stamp_track(out, m, src, rim):
    strip, L, hw = src.track_strip(rim)
    dist, S, T = path_field(m['dense'], hw + 2)
    sel = np.isfinite(dist)
    s = S[sel] * SX
    period = strip.shape[1]
    # ping-pong along the arc so the copy never shows a seam
    k = np.mod(s, 2 * (period - 1))
    k = np.where(k > period - 1, 2 * (period - 1) - k, k)
    t = (T[sel] + hw) * SY
    col = bilinear(strip, k, t)
    a = (1 - smoothstep(hw - 7, hw, dist[sel]))[..., None]
    out[sel] = out[sel] * (1 - a) + col * a
    return dist


def stamp_obstacles(out, m, sources, track_dist, rng, picks):
    X0, Y0 = np.meshgrid(np.arange(IW) + 0.5, np.arange(IH) + 0.5)
    for idx in sorted(range(len(m['obstacles'])), key=lambda i: m['obstacles'][i]['y']):
        o = m['obstacles'][idx]
        if idx in picks:
            sm = next(s for s in sources.values() if s.m['id'] == picks[idx][0])
            so = sm.m['obstacles'][picks[idx][1]]
        else:
            cands = []
            for sm in sources.values():
                for si, so in enumerate(sm.m['obstacles']):
                    if so['kind'] != o['kind'] or (sm.m['id'], si) in EXCLUDE:
                        continue
                    ar_t = o.get('ry', o['r']) / o['r']
                    ar_s = so.get('ry', so['r']) / so['r']
                    score = abs(math.log(ar_t / ar_s)) * 2 + abs(math.log(o['r'] / so['r'])) * 0.6
                    # cut-outs from the picture edge would bring the frame along
                    reach = so['r'] * REACH.get(so['kind'], 1.4)
                    if so['x'] - reach < 0 or so['x'] + reach > 1600 or so['y'] - reach < 0 or so['y'] + reach > 900:
                        score += 1.5
                    cands.append((score + rng.random() * 0.25, sm, so))
            if not cands:
                print('  no source for', o['kind'])
                continue
            cands.sort(key=lambda c: c[0])
            _, sm, so = cands[0]
        reach = REACH.get(o['kind'], 1.4)
        rxt, ryt = o['r'], o.get('ry', o['r'])
        rxs, rys = so['r'], so.get('ry', so['r'])
        R = max(rxt, ryt) * reach + 4
        x0, x1 = max(0, int((o['x'] - R) * SX)), min(IW, int((o['x'] + R) * SX) + 1)
        y0, y1 = max(0, int((o['y'] - R) * SY)), min(IH, int((o['y'] + R) * SY) + 1)
        X = X0[y0:y1, x0:x1] / SX - o['x']
        Y = Y0[y0:y1, x0:x1] / SY - o['y']
        rt = o.get('rot', 0)
        c, s = math.cos(-rt), math.sin(-rt)
        u = X * c - Y * s
        v = X * s + Y * c
        rho = np.sqrt((u / rxt) ** 2 + (v / ryt) ** 2)
        # into the source obstacle's frame
        us, vs = u * rxs / rxt, v * rys / ryt
        rs = so.get('rot', 0)
        c2, s2 = math.cos(rs), math.sin(rs)
        wx = so['x'] + us * c2 - vs * s2
        wy = so['y'] + us * s2 + vs * c2
        col = bilinear(sm.img, wx * SX, wy * SY)
        a = 1 - smoothstep(reach * 0.72, reach, rho)
        # don't bring the source track along
        sd = bilinear(sm.dist[..., None], wx * SX, wy * SY)[..., 0]
        a *= smoothstep(sm.m['pathWidth'] / 2 + 6, sm.m['pathWidth'] / 2 + 22, sd)
        # nor paint over the new track
        a *= smoothstep(m['pathWidth'] / 2 + 2, m['pathWidth'] / 2 + 14, np.nan_to_num(track_dist[y0:y1, x0:x1], posinf=1e4))
        # even out the light: the cut-out sits in our ground's brightness
        sub = out[y0:y1, x0:x1]
        a = a[..., None]
        sub[:] = sub * (1 - a) + col * a


def tint_autumn(out, rng):
    im = Image.fromarray(np.clip(out * 255, 0, 255).astype(np.uint8)).convert('HSV')
    hsv = np.asarray(im).astype(np.float32)
    h = hsv[..., 0]
    # low-frequency noise picks yellow / orange / red per area
    n = rng.random((IH // 64 + 2, IW // 64 + 2)).astype(np.float32)
    n = np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((IW, IH), Image.BICUBIC), np.float32) / 255
    target = 17 + n * 21  # 24°..54°: orange to golden
    green = smoothstep(28, 45, h) * (1 - smoothstep(118, 135, h))
    hsv[..., 0] = h * (1 - green) + target * green
    hsv[..., 1] = hsv[..., 1] * (1 - green * 0.08)
    rgb = np.asarray(Image.fromarray(hsv.astype(np.uint8), 'HSV').convert('RGB'), np.float32) / 255
    return rgb


def light(out):
    """A soft warm light from the top left and a gentle vignette, like the painted maps."""
    X, Y = np.meshgrid(np.linspace(0, 1, IW), np.linspace(0, 1, IH))
    glow = np.exp(-((X - 0.02) ** 2 + (Y - 0.0) ** 2) / 0.09)[..., None]
    out = out + glow * np.array([0.10, 0.08, 0.02], np.float32)
    vig = 1 - 0.10 * smoothstep(0.35, 0.75, np.hypot(X - 0.5, (Y - 0.5) * 0.9))
    return out * vig[..., None]


def main():
    maps = {m['id']: m for m in json.load(open(sys.argv[1]))}
    ids = sys.argv[2:]
    cache = {}
    for mid in ids:
        m = maps[mid]
        style = STYLE.get(mid, {})
        print('painting', mid)
        rng = np.random.default_rng(m['seed'])
        srcs = {}
        for sid in SOURCES[m['theme']]:
            if sid not in cache:
                cache[sid] = Source(maps[sid])
            srcs[sid] = cache[sid]
        main_src = srcs[SOURCES[m['theme']][0]]
        out = synth_ground(main_src, rng)
        rim = RIM[m['theme']]
        # obstacles first need the new track's distance field
        tdist, _, _ = path_field(m['dense'], m['pathWidth'] / 2 + 20)
        stamp_obstacles(out, m, srcs, tdist, rng, style.get('pick', {}))
        stamp_track(out, m, main_src, rim)
        if style.get('tint') == 'autumn':
            out = tint_autumn(out, rng)
        out = light(out)
        bad = ~np.isfinite(out).all(axis=2)
        if bad.any():
            ys, xs = np.nonzero(bad)
            print('  WARNING: %d bad pixels, e.g. at' % bad.sum(), xs[:5] / SX, ys[:5] / SY)
        dst = os.path.join(SPRITES, 'm_%s.webp' % mid)
        save(out, dst)
        print('  ->', dst)


if __name__ == '__main__':
    main()
