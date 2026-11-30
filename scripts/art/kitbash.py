"""Builds the eight newer bandits (Wildling, Dragonblood, Rubberarm, Smoke Ghost, Magma Fist, Shadow
Thief, Gravito, Crystal Golem) from existing painted bandits without any image AI: each one starts
from a different base bandit, is mirrored and recoloured (fur, outfit) and then gets procedural
add-ons that grow with the tier (mane, horns and wings, a rubber arm, smoke, lava veins, shadow
tendrils, orbiting rocks, crystals).

  python3 scripts/art/kitbash.py            # all eight
  python3 scripts/art/kitbash.py drake ghost

Writes public/sprites/t_<id>[_p<path>_<tier>].webp and updates src/assets/sprites.json.
"""
import json
import zlib
import math
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SPR = ROOT / 'public' / 'sprites'
INDEX = ROOT / 'src' / 'assets' / 'sprites.json'
PAD = 70  # room around the body for wings, smoke, orbits

VARIANTS = [('', 0, 1)] + [(f'_p{p}_{t}', p, t - 1) for p in (1, 2, 3) for t in (3, 4, 5)]


# --------------------------------------------------------------------------------------------- colour
def soft(x, lo, hi):
    return np.clip((x - lo) / (hi - lo), 0, 1)


def hue_dist(H, c):
    d = np.abs(H - c)
    return np.minimum(d, 256 - d)


def hsv_to_rgb(H, S, V):
    hsv = np.stack([H, S, V], -1)
    return cv2.cvtColor(np.clip(hsv, 0, 255).astype(np.uint8)[None] if hsv.ndim == 1 else np.clip(hsv, 0, 255).astype(np.uint8), cv2.COLOR_HSV2RGB_FULL).astype(np.float32)


def recolour(img, fur, dark, outfit, keep_gold=True, white=None, out_sat=1.0):
    """fur/dark/white: (hue 0-255, sat, value mul, value add) or None; outfit: hue for saturated parts."""
    a = np.array(img)[..., 3]
    rgb = np.array(img.convert('RGB')).astype(np.float32)
    hsv = cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    # the painted fur is a warm grey (hue around 5, saturation up to ~100); outfits are more saturated
    warm = np.clip(1 - hue_dist(H, 5) / 32, 0, 1)
    greyish = warm * (1 - soft(S, 92, 118)) + (1 - warm) * (1 - soft(S, 42, 64))
    m_fur = greyish * soft(V, 40, 75) * (1 - soft(V, 200, 232))
    m_dark = greyish * (1 - soft(V, 40, 75))
    m_white = greyish * soft(V, 200, 232)
    m_sat = 1 - greyish
    if keep_gold:
        m_sat = m_sat * np.clip(hue_dist(H, 30) / 14 - 0.4, 0, 1)

    def apply(rgb, mask, hue, sat, vmul, vadd):
        tgt = hsv_to_rgb(np.full_like(H, hue), np.broadcast_to(sat, H.shape).astype(np.float32), np.clip(V * vmul + vadd, 0, 255))
        m = mask[..., None]
        return rgb * (1 - m) + tgt * m

    if fur:
        rgb = apply(rgb, m_fur, *fur)
    if dark:
        rgb = apply(rgb, m_dark, *dark)
    if white:
        rgb = apply(rgb, m_white, *white)
    if outfit is not None:
        rgb = apply(rgb, m_sat, outfit, np.clip(S * out_sat, 0, 255), 1.0, 0)
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255).astype(np.uint8), a]), 'RGBA')


# --------------------------------------------------------------------------------------------- canvas
class Canvas:
    """The (padded) sprite plus layers behind and in front of it; coordinates in padded pixels."""

    def __init__(self, img):
        w, h = img.size
        self.w, self.h = w + 2 * PAD, h + PAD
        self.body = np.zeros((self.h, self.w, 4), np.float32)
        self.body[PAD:, PAD:PAD + w] = np.array(img).astype(np.float32) / 255
        self.back = np.zeros_like(self.body)
        self.front = np.zeros_like(self.body)
        al = self.body[..., 3] > 0.5
        ys, xs = np.nonzero(al)
        self.x0, self.x1, self.y0, self.y1 = xs.min(), xs.max(), ys.min(), ys.max()
        self.bw, self.bh = self.x1 - self.x0, self.y1 - self.y0
        self.cx = (self.x0 + self.x1) / 2
        self.alpha = self.body[..., 3].copy()

    def at(self, fx, fy):
        """Point at a fraction of the body's bounding box."""
        return (self.x0 + fx * self.bw, self.y0 + fy * self.bh)

    def head(self):
        """Approximate head centre and radius: the widest blob in the top third of the silhouette."""
        top = self.alpha[self.y0:self.y0 + int(self.bh * 0.38)] > 0.5
        rows = top.sum(1)
        cols = np.nonzero(top.any(0))[0]
        cx = self.cx if len(cols) == 0 else (cols.min() + cols.max()) / 2
        return cx, self.y0 + self.bh * 0.2, self.bw * 0.27

    def layer(self, which):
        return {'back': self.back, 'front': self.front}[which]

    def compose(self):
        out = self.back.copy()
        for top in (self.body, self.front):
            a = top[..., 3:4]
            out[..., :3] = top[..., :3] * a + out[..., :3] * (1 - a)
            out[..., 3:4] = a + out[..., 3:4] * (1 - a)
        rgba = (np.clip(out, 0, 1) * 255).astype(np.uint8)
        return Image.fromarray(rgba, 'RGBA')


def rgbf(hexs):
    hexs = hexs.lstrip('#')
    return np.array([int(hexs[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)


def paint(layer, mask, colour, alpha=1.0):
    """Paints `colour` over `layer` where `mask` (0..1 float) is set."""
    m = np.clip(mask * alpha, 0, 1)[..., None]
    c = rgbf(colour) if isinstance(colour, str) else colour
    layer[..., :3] = c * m + layer[..., :3] * (1 - m)
    layer[..., 3:4] = m + layer[..., 3:4] * (1 - m)


def blank(cv):
    return np.zeros((cv.h, cv.w), np.float32)


def poly(cv, pts, blur=0):
    m = np.zeros((cv.h, cv.w), np.uint8)
    cv2.fillPoly(m, [np.array(pts, np.int32)], 255, cv2.LINE_AA)
    m = m.astype(np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), blur) if blur else m


def disc(cv, x, y, r, blur=0):
    m = np.zeros((cv.h, cv.w), np.uint8)
    cv2.circle(m, (int(x), int(y)), max(1, int(r)), 255, -1, cv2.LINE_AA)
    m = m.astype(np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), blur) if blur else m


def stroke(cv, pts, width, blur=0):
    m = np.zeros((cv.h, cv.w), np.uint8)
    cv2.polylines(m, [np.array(pts, np.int32)], False, 255, max(1, int(width)), cv2.LINE_AA)
    m = m.astype(np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), blur) if blur else m


def outline(cv, mask, colour='#1a0f14', width=3):
    """Dark outline around a shape (the art style uses soft dark outlines)."""
    k = np.ones((width * 2 + 1, width * 2 + 1), np.uint8)
    grown = cv2.dilate((mask > 0.4).astype(np.uint8), k).astype(np.float32)
    return np.clip(grown - (mask > 0.4), 0, 1)


def glow(cv, which, colour, strength, spread):
    """Coloured glow around the silhouette."""
    k = int(spread)
    m = cv2.GaussianBlur(cv.alpha, (0, 0), spread / 2.2)
    m = np.clip(m * 1.8, 0, 1) * strength
    paint(cv.layer(which), m, colour)


def shaded(cv, layer, mask, base, light, dark, ol='#1a0f14', olw=3):
    """Paints a shape with a vertical light-to-dark gradient and an outline."""
    paint(layer, outline(cv, mask, ol, olw), ol)
    ys = np.linspace(0, 1, cv.h, dtype=np.float32)[:, None]
    yy, xx = np.nonzero(mask > 0.05)
    if len(yy) == 0:
        return
    y0, y1 = yy.min(), yy.max()
    t = np.clip((np.arange(cv.h)[:, None] - y0) / max(1, y1 - y0), 0, 1).astype(np.float32)
    col = rgbf(light) * (1 - t[..., None]) + rgbf(dark) * t[..., None]
    col = np.broadcast_to(col, (cv.h, cv.w, 3))
    m = np.clip(mask, 0, 1)[..., None]
    layer[..., :3] = col * m + layer[..., :3] * (1 - m)
    layer[..., 3:4] = m + layer[..., 3:4] * (1 - m)


def body_only(cv, mask):
    return mask * cv.alpha


# --------------------------------------------------------------------------------------------- add-ons
def mane(cv, n, length, colour, tip, rng):
    """Wild spiky fur along the top half of the silhouette."""
    al = (cv.alpha > 0.5).astype(np.uint8)
    cnts, _ = cv2.findContours(al, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cnts, key=len)[:, 0, :]
    hx, hy, hr = cv.head()
    cand = [p for p in c if p[1] < cv.y0 + cv.bh * 0.62 and abs(p[0] - hx) > hr * 0.35]
    if not cand:
        return
    idx = np.linspace(0, len(cand) - 1, n).astype(int)
    m = blank(cv)
    for i in idx:
        x, y = cand[i]
        cx, cy = cv.cx, cv.y0 + cv.bh * 0.5
        a = math.atan2(y - cy, x - cx) + rng.uniform(-0.25, 0.25)
        L = length * rng.uniform(0.7, 1.15)
        wdt = length * 0.42
        px, py = -math.sin(a), math.cos(a)
        bx, by = x - math.cos(a) * 6, y - math.sin(a) * 6
        pts = [(bx + px * wdt, by + py * wdt), (x + math.cos(a) * L, y + math.sin(a) * L), (bx - px * wdt, by - py * wdt)]
        m = np.maximum(m, poly(cv, pts))
    m = np.clip(m - cv.alpha * 0.0, 0, 1)
    shaded(cv, cv.back, m, colour, tip, colour)


def horns(cv, size, colour='#f2e3c0', dark='#8a6a3a'):
    hx, hy, hr = cv.head()
    top = cv.y0 + cv.bh * 0.06
    m = blank(cv)
    for s in (-1, 1):
        bx = hx + s * hr * 0.35
        by = top + cv.bh * 0.07
        pts = [(bx - s * size * 0.25, by), (bx + s * size * 0.55, by - size * 0.55), (bx + s * size * 0.95, by - size * 1.25), (bx + s * size * 0.55, by - size * 0.45), (bx + s * size * 0.32, by + size * 0.05)]
        m = np.maximum(m, poly(cv, pts))
    shaded(cv, cv.front, m, colour, colour, dark)


def wings(cv, span, colour, membrane, rng):
    hx, hy, hr = cv.head()
    sy = cv.y0 + cv.bh * 0.42
    m_bone = blank(cv)
    m_mem = blank(cv)
    for s in (-1, 1):
        sx = cv.cx + s * cv.bw * 0.12
        tipx, tipy = sx + s * span, sy - span * 0.75
        fingers = [(sx + s * span * f, sy - span * (0.75 - 0.95 * (f - 0.2) ** 2 * 1.0) + span * 0.45 * f) for f in (0.55, 0.8, 1.0)]
        pts = [(sx, sy), (tipx, tipy)]
        mem = [(sx, sy - 6), (tipx, tipy)]
        for i, (fx, fy) in enumerate([(sx + s * span * 1.0, sy + span * 0.15), (sx + s * span * 0.78, sy + span * 0.42), (sx + s * span * 0.45, sy + span * 0.55)]):
            # scalloped edge
            mem.append(((fx + mem[-1][0]) / 2 - s * 6, (fy + mem[-1][1]) / 2 - 10))
            mem.append((fx, fy))
        mem.append((sx, sy + span * 0.3))
        m_mem = np.maximum(m_mem, poly(cv, mem))
        for fx, fy in [(sx + s * span * 1.0, sy + span * 0.15), (sx + s * span * 0.78, sy + span * 0.42), (sx + s * span * 0.45, sy + span * 0.55)]:
            m_bone = np.maximum(m_bone, stroke(cv, [(tipx, tipy), (fx, fy)], max(2, span * 0.035)))
        m_bone = np.maximum(m_bone, stroke(cv, [(sx, sy), (tipx, tipy)], max(3, span * 0.06)))
    shaded(cv, cv.back, m_mem, membrane, membrane, colour)
    paint(cv.back, m_bone, colour)


def smoke_puffs(cv, which, n, rmin, rmax, colour, rng, region=(0.0, 1.0, 0.55, 1.05), alpha=0.85):
    """Soft clouds: a blurred blob with a lighter top and a darker underside."""
    m = blank(cv)
    hi = blank(cv)
    for _ in range(n):
        x, y = cv.at(rng.uniform(region[0], region[1]), rng.uniform(region[2], region[3]))
        r = rng.uniform(rmin, rmax)
        m = np.maximum(m, disc(cv, x, y, r))
        hi = np.maximum(hi, disc(cv, x - r * 0.15, y - r * 0.35, r * 0.55))
    m = np.clip(cv2.GaussianBlur(m, (0, 0), rmax * 0.3) * 1.4, 0, 1)
    hi = cv2.GaussianBlur(hi, (0, 0), rmax * 0.3) * m
    c = rgbf(colour)
    paint(cv.layer(which), m, c * 0.8, alpha)
    paint(cv.layer(which), hi, np.minimum(1, c * 1.15 + 0.1), alpha * 0.9)
    return m


def fade_bottom(cv, start, strength):
    """Makes the lower body dissolve (ghost)."""
    ys = (np.arange(cv.h, dtype=np.float32) - (cv.y0 + cv.bh * start)) / (cv.bh * (1 - start))
    f = 1 - np.clip(ys, 0, 1)[:, None] * strength
    cv.body[..., 3] *= f
    cv.alpha = cv.body[..., 3].copy()


def veins(cv, n, colour, width, rng, glow_c):
    """Glowing cracks over the body (lava)."""
    m = blank(cv)
    for _ in range(n):
        x, y = cv.at(rng.uniform(0.15, 0.85), rng.uniform(0.3, 0.95))
        pts = [(x, y)]
        a = rng.uniform(0, 2 * math.pi)
        for _ in range(rng.integers(3, 6)):
            a += rng.uniform(-0.9, 0.9)
            L = rng.uniform(8, 20)
            x, y = x + math.cos(a) * L, y + math.sin(a) * L
            pts.append((x, y))
        m = np.maximum(m, stroke(cv, pts, width))
    m = m * (cv.alpha > 0.6)
    g = cv2.GaussianBlur(m, (0, 0), width * 1.6) * 1.6
    paint(cv.body, np.clip(g, 0, 1) * (cv.alpha > 0.6), glow_c, 0.7)
    paint(cv.body, m, colour)


def tendrils(cv, n, length, colour, rng, width=7):
    m = blank(cv)
    for i in range(n):
        x, y = cv.at(rng.uniform(0.1, 0.9), rng.uniform(0.75, 1.0))
        a = -math.pi / 2 + (i / max(1, n - 1) - 0.5) * 2.4 + rng.uniform(-0.2, 0.2)
        pts = []
        L = length * rng.uniform(0.7, 1.1)
        ph = rng.uniform(0, 6)
        for k in range(14):
            t = k / 13
            d = t * L
            wob = math.sin(t * 7 + ph) * 8 * t
            pts.append((x + math.cos(a) * d - math.sin(a) * wob, y + math.sin(a) * d + math.cos(a) * wob))
        for k in range(len(pts) - 1):
            m = np.maximum(m, stroke(cv, pts[k:k + 2], width * (1 - k / 14) + 1))
    paint(cv.back, cv2.GaussianBlur(m, (0, 0), 1), colour)


def orbit(cv, n, rx, ry, rock_r, rng, ring_c, rock_c, rock_d):
    cx, cy = cv.at(0.5, 0.55)
    ring = blank(cv)
    cv2.ellipse(ring, (int(cx), int(cy)), (int(rx), int(ry)), -12, 0, 360, 1.0, 3, cv2.LINE_AA)
    ring = cv2.GaussianBlur(ring, (0, 0), 1.2)
    # back half of the ring behind the body, front half in front
    yy = np.arange(cv.h)[:, None]
    paint(cv.back, ring * (yy < cy), ring_c, 0.8)
    paint(cv.front, ring * (yy >= cy), ring_c, 0.8)
    for i in range(n):
        a = i / n * 2 * math.pi + rng.uniform(-0.2, 0.2)
        x = cx + math.cos(a) * rx
        y = cy + math.sin(a) * ry - math.cos(a) * rx * 0.2
        r = rock_r * rng.uniform(0.75, 1.2)
        pts = [(x + math.cos(b) * r * rng.uniform(0.75, 1.1), y + math.sin(b) * r * rng.uniform(0.75, 1.1)) for b in np.linspace(0, 2 * math.pi, 7)[:-1]]
        m = poly(cv, pts)
        shaded(cv, cv.front if math.sin(a) > 0 else cv.back, m, rock_c, rock_c, rock_d, olw=2)


def crystals(cv, which, spots, size, rng, light='#e8fbff', mid='#7fd0ff', dark='#2a6ab8'):
    for fx, fy, ang in spots:
        x, y = cv.at(fx, fy)
        L = size * rng.uniform(0.8, 1.2)
        wdt = L * 0.32
        a = math.radians(ang)
        dx, dy = math.cos(a), math.sin(a)
        px, py = -dy, dx
        pts = [(x + px * wdt, y + py * wdt), (x + dx * L * 0.75 + px * wdt * 0.8, y + dy * L * 0.75 + py * wdt * 0.8), (x + dx * L, y + dy * L), (x + dx * L * 0.75 - px * wdt * 0.8, y + dy * L * 0.75 - py * wdt * 0.8), (x - px * wdt, y - py * wdt)]
        m = poly(cv, pts)
        layer = cv.layer(which)
        paint(layer, outline(cv, m, '#123a6a', 2), '#123a6a')
        # two-tone facets: left half light, right half mid
        half = poly(cv, [pts[0], pts[1], pts[2], (x, y)])
        paint(layer, m, mid)
        paint(layer, half, light, 0.85)
        paint(layer, stroke(cv, [(x, y), pts[2]], 1.5), dark, 0.6)


def sparkles(cv, which, n, colour, rng, rmax=3.5, region=(-0.1, 1.1, -0.05, 1.0)):
    m = blank(cv)
    for _ in range(n):
        x, y = cv.at(rng.uniform(region[0], region[1]), rng.uniform(region[2], region[3]))
        r = rng.uniform(1.2, rmax)
        m = np.maximum(m, disc(cv, x, y, r))
        m = np.maximum(m, stroke(cv, [(x - r * 2.2, y), (x + r * 2.2, y)], 1) * 0.8)
        m = np.maximum(m, stroke(cv, [(x, y - r * 2.2), (x, y + r * 2.2)], 1) * 0.8)
    paint(cv.layer(which), m, colour)


def flames(cv, which, n, size, rng, region, c_out='#ff5a1f', c_mid='#ffb02e', c_in='#fff2a8'):
    for _ in range(n):
        x, y = cv.at(rng.uniform(region[0], region[1]), rng.uniform(region[2], region[3]))
        s = size * rng.uniform(0.6, 1.2)
        lean = rng.uniform(-0.3, 0.3)
        for sc, col in ((1.0, c_out), (0.66, c_mid), (0.36, c_in)):
            ss = s * sc
            pts = [(x - ss * 0.45, y), (x - ss * 0.3 + lean * ss, y - ss * 0.7), (x + lean * ss * 1.6, y - ss * 1.5), (x + ss * 0.3 + lean * ss, y - ss * 0.7), (x + ss * 0.45, y), (x, y + ss * 0.35)]
            paint(cv.layer(which), poly(cv, pts, blur=0.8), col)


def slashes(cv, n, colour, size, rng):
    m = blank(cv)
    x, y = cv.at(rng.uniform(0.92, 1.02), rng.uniform(0.15, 0.3))
    for i in range(n):
        o = (i - (n - 1) / 2) * size * 0.28
        pts = [(x - size * 0.5 + o, y - size * 0.55), (x + o * 0.6, y), (x + size * 0.45 + o, y + size * 0.6)]
        m = np.maximum(m, stroke(cv, pts, max(2, size * 0.07)))
    paint(cv.front, cv2.GaussianBlur(m, (0, 0), 3), colour, 0.6)
    paint(cv.front, m, '#ffffff')


def rubber_arm(cv, length, fur, glove, side=1):
    """A long stretchy arm with a boxing glove reaching out to the side."""
    sx, sy = cv.at(0.5 + side * 0.22, 0.52)
    ex, ey = sx + side * length, sy - length * 0.22
    pts = []
    for k in range(25):
        t = k / 24
        x = sx + (ex - sx) * t
        y = sy + (ey - sy) * t - math.sin(t * math.pi) * length * 0.12
        pts.append((x, y))
    arm = np.maximum(stroke(cv, pts[:8], 17), stroke(cv, pts[6:], 13))
    shaded(cv, cv.front, arm, fur, fur, fur)
    paint(cv.front, stroke(cv, [(x, y - 4) for x, y in pts[2:-2]], 3, blur=1.5), '#ffffff', 0.25)
    # stretch rings
    for t in (0.3, 0.5, 0.7):
        x, y = pts[int(t * 24)]
        paint(cv.front, stroke(cv, [(x, y - 7), (x, y + 7)], 3), '#2a1a14', 0.5)
    g = disc(cv, ex + side * 14, ey - 2, 21)
    g = np.maximum(g, disc(cv, ex + side * 4, ey + 12, 11))
    shaded(cv, cv.front, g, glove, '#ff8a7a', '#9a1010')
    paint(cv.front, disc(cv, ex + side * 14, ey - 9, 5, blur=1.5), '#ffffff', 0.7)
    cuff = stroke(cv, [(ex - side * 6, ey - 13), (ex - side * 6, ey + 13)], 7)
    paint(cv.front, cuff, '#f4f4f4')


def motion_lines(cv, n, colour, rng, side=1):
    m = blank(cv)
    for i in range(n):
        x, y = cv.at(0.5 + side * rng.uniform(0.45, 0.7), rng.uniform(0.3, 0.55))
        L = rng.uniform(18, 40)
        m = np.maximum(m, stroke(cv, [(x, y), (x - side * L, y + L * 0.12)], 2))
    paint(cv.front, m, colour, 0.8)


# --------------------------------------------------------------------------------------------- bandits
def b_wild(img, path, lv, rng):
    img = recolour(img, fur=(4, 150, 0.68, 0), dark=(0, 90, 0.6, 0), outfit=4, white=(20, 40, 0.92, 0), out_sat=1.1)
    cv = Canvas(img)
    aura = {0: '#ff3b2a', 1: '#ff3b2a', 2: '#ff7a1a', 3: '#ffd23c'}[path]
    if lv >= 1:
        glow(cv, 'back', aura, 0.25 + 0.15 * lv, 10 + 4 * lv)
    mane(cv, 7 + lv * 3, 10 + lv * 5, '#3a2218', '#7a4a2a', rng)
    if lv >= 2:
        slashes(cv, 3, aura, 26 + lv * 6, rng)
    if path == 2 and lv >= 3:
        # bone spikes on the shoulders of the brute
        for s in (-1, 1):
            x, y = cv.at(0.5 + s * 0.28, 0.42)
            m = poly(cv, [(x - 7, y + 4), (x + s * 14, y - 22 - lv * 3), (x + 7, y + 4)])
            shaded(cv, cv.front, m, '#f2e3c0', '#fff8e6', '#b09a6a', olw=2)
    if path == 3 and lv >= 2:
        sparkles(cv, 'front', 4 + lv * 3, '#ffe066', rng)
    # grows with the tier: the renderer scales by `foot`
    return cv, 1 + 0.05 * lv


def b_drake(img, path, lv, rng):
    img = recolour(img, fur=(88, 120, 0.85, 6), dark=(92, 90, 0.75, 0), outfit=250 if path != 3 else 8, white=(40, 60, 0.95, 0), out_sat=1.15)
    cv = Canvas(img)
    if path == 1 and lv >= 2 or lv >= 4:
        wings(cv, 48 + lv * 14, '#1f6a3a', '#3fbf6a', rng)
    if lv >= 1:
        horns(cv, 12 + lv * 5)
    if path == 2 and lv >= 2:
        # scales sparkle
        sparkles(cv, 'front', 6 + lv * 3, '#b8ffd0', rng, 2.5, (0.1, 0.9, 0.3, 0.95))
    if lv >= 2:
        flames(cv, 'front', 2 + lv, 10 + lv * 3, rng, (0.0, 1.0, 0.85, 1.0))
    if path == 3 and lv >= 2:
        glow(cv, 'back', '#ff6a1f', 0.35 + 0.1 * lv, 14)
    else:
        glow(cv, 'back', '#3fd86a', 0.15 + 0.08 * lv, 10)
    return cv, 1 + 0.02 * lv


def b_stretch(img, path, lv, rng):
    img = recolour(img, fur=(22, 120, 0.95, 18), dark=(14, 120, 0.7, 0), outfit=36 if path != 2 else 0, white=(30, 35, 1.0, 0), keep_gold=False, out_sat=1.0)
    cv = Canvas(img)
    rubber_arm(cv, 34 + lv * 14, '#8a5a3a', '#e8202a' if path != 3 else '#2a8aff', side=1)
    if lv >= 2:
        motion_lines(cv, 2 + lv * 2, '#ffffff', rng, side=1)
    if path == 3 and lv >= 2:
        # bouncy springs
        sparkles(cv, 'front', 3 + lv * 2, '#ffe066', rng)
    if path == 1 and lv >= 3:
        rubber_arm(cv, 20 + lv * 10, '#8a5a3a', '#e8202a', side=-1)
    return cv, 1.0


def b_ghost(img, path, lv, rng):
    img = recolour(img, fur=(190, 45, 0.85, 70), dark=(190, 60, 0.6, 20), outfit=200, white=(190, 18, 1.0, 0), keep_gold=False, out_sat=0.55)
    cv = Canvas(img)
    fade_bottom(cv, 0.62 - 0.03 * lv, 0.55 + 0.1 * lv)
    smoke_puffs(cv, 'back', 10 + lv * 3, 18, 28 + lv * 3, '#a89cc8', rng, (-0.12, 1.12, 0.5, 1.04), 0.85)
    smoke_puffs(cv, 'front', 6 + lv * 2, 16, 24 + lv * 2, '#e2dcf4', rng, (0.05, 0.95, 0.84, 1.06), 0.9)
    if path == 1 and lv >= 2:
        smoke_puffs(cv, 'back', 6 + lv * 2, 16, 26, '#6a5f88', rng, (-0.3, 1.3, -0.05, 0.6), 0.45)
    if path == 2 and lv >= 2:
        for _ in range(1 + lv):
            x, y = cv.at(rng.uniform(-0.15, 1.15), rng.uniform(0.0, 0.5))
            paint(cv.front, disc(cv, x, y, 7, blur=4), '#c8b8ff', 0.9)
            paint(cv.front, disc(cv, x, y, 4), '#ffffff')
    if path == 3 and lv >= 2:
        smoke_puffs(cv, 'front', 4 + lv * 2, 8, 14, '#9ad86a', rng, (0.0, 1.0, 0.7, 1.05), 0.5)
    glow(cv, 'back', '#b8a8ff', 0.2 + 0.08 * lv, 12)
    return cv, 1.0


def b_magma(img, path, lv, rng):
    img = recolour(img, fur=(10, 25, 0.48, 6), dark=(0, 30, 0.5, 0), outfit=14, white=(20, 50, 0.75, 0), out_sat=1.2)
    cv = Canvas(img)
    veins(cv, 3 + lv * 2, '#ffd166', 2 + lv * 0.4, rng, '#ff5a1f')
    glow(cv, 'back', '#ff4a10', 0.3 + 0.12 * lv, 10 + 3 * lv)
    # lava pool at the feet
    x, y = cv.at(0.5, 1.0)
    pool = blank(cv)
    cv2.ellipse(pool, (int(x), int(y)), (int(cv.bw * (0.3 + 0.05 * lv)), int(10 + lv * 2)), 0, 0, 360, 1.0, -1, cv2.LINE_AA)
    pool = cv2.GaussianBlur(pool, (0, 0), 1.5)
    paint(cv.back, cv2.GaussianBlur(pool, (0, 0), 6) * 1.3, '#ff3a10', 0.7)
    paint(cv.back, pool, '#e8420c')
    inner = cv2.GaussianBlur(cv2.erode(pool, np.ones((7, 7), np.uint8)), (0, 0), 3)
    paint(cv.back, inner, '#ffb02e', 0.9)
    if lv >= 2:
        flames(cv, 'front', lv, 9 + lv * 2, rng, (0.05, 0.95, 0.9, 1.0), '#c82a00', '#ff7a1a', '#ffd166')
    if path == 2 and lv >= 2:
        for s in (-1, 1):
            hx, hy = cv.at(0.5 + s * 0.4, 0.58)
            paint(cv.front, disc(cv, hx, hy, 14 + lv * 2, blur=6), '#ff7a1a', 0.85)
            paint(cv.front, disc(cv, hx, hy, 7 + lv, blur=2), '#fff2a8', 0.9)
    if path == 3 and lv >= 2:
        sparkles(cv, 'front', 4 + lv * 3, '#ffb02e', rng, 3)
    return cv, 1 + 0.03 * lv


def b_thief(img, path, lv, rng):
    img = recolour(img, fur=(196, 95, 0.55, 6), dark=(200, 80, 0.4, 0), outfit=200, white=(200, 25, 0.85, 0), keep_gold=path == 3, out_sat=0.9)
    cv = Canvas(img)
    tendrils(cv, 3 + lv * 2, 30 + lv * 10, '#24123a', rng, 6 + lv)
    glow(cv, 'back', '#7a3bff', 0.25 + 0.1 * lv, 12)
    if lv >= 1:
        # glowing eyes slit across the mask
        hx, hy, hr = cv.head()
        for s in (-1, 1):
            ex, ey = hx + s * hr * 0.33, cv.y0 + cv.bh * 0.25
            paint(cv.front, disc(cv, ex, ey, 6 + lv, blur=3), '#c070ff', 0.55 + 0.08 * lv)
    if path == 1 and lv >= 2:
        sparkles(cv, 'front', 3 + lv * 2, '#ffe066', rng)  # stolen loot glitters
    if path == 2 and lv >= 2:
        slashes(cv, 2, '#c070ff', 22 + lv * 5, rng)
    if path == 3 and lv >= 2:
        # coin bag glint
        sparkles(cv, 'front', 4 + lv * 3, '#ffd23c', rng, 4, (0.0, 1.0, 0.6, 1.0))
    return cv, 1.0


def b_gravity(img, path, lv, rng):
    img = recolour(img, fur=(178, 120, 0.8, 10), dark=(185, 110, 0.55, 0), outfit=190, white=(170, 30, 1.0, 0), out_sat=1.1)
    cv = Canvas(img)
    n = 2 + lv + (2 if path == 3 else 0)
    orbit(cv, n, cv.bw * (0.58 + 0.04 * lv), cv.bh * 0.17, 7 + lv * 1.2, rng, '#b08aff', '#8a7a9a', '#3a2a4a')
    glow(cv, 'back', '#6a3bff', 0.25 + 0.1 * lv, 12)
    if path == 1 and lv >= 2:
        # black hole behind the head
        hx, hy, hr = cv.head()
        paint(cv.back, disc(cv, hx, cv.y0 + cv.bh * 0.15, hr * (0.9 + 0.15 * lv), blur=8), '#b08aff', 0.8)
        paint(cv.back, disc(cv, hx, cv.y0 + cv.bh * 0.15, hr * (0.6 + 0.12 * lv), blur=2), '#0a0418', 1.0)
    if path == 2 and lv >= 2:
        sparkles(cv, 'front', 4 + lv * 3, '#ff9ad8', rng)
    if lv >= 3:
        sparkles(cv, 'back', 6 + lv * 2, '#ffffff', rng, 2.5)
    return cv, 1.0


def b_golem(img, path, lv, rng):
    img = recolour(img, fur=(146, 125, 0.8, 40), dark=(160, 130, 0.55, 0), outfit=150, white=(140, 25, 1.0, 0), out_sat=0.9)
    cv = Canvas(img)
    glow(cv, 'back', '#7fd0ff', 0.25 + 0.1 * lv, 12)
    spots = [(0.24, 0.4, -120), (0.76, 0.4, -60), (0.5, 0.05, -90)]
    if lv >= 2:
        spots += [(0.15, 0.55, -150), (0.85, 0.55, -30)]
    if lv >= 3:
        spots += [(0.35, 0.18, -105), (0.65, 0.18, -75)]
    crystals(cv, 'back', spots[: 2 + lv], 18 + lv * 6, rng)
    # crystal ground
    gs = [(0.12 + 0.76 * i / max(1, lv), 0.98, -90 + rng.uniform(-30, 30)) for i in range(lv + 1)]
    crystals(cv, 'front', gs, 12 + lv * 3, rng)
    if path == 2 and lv >= 2:
        crystals(cv, 'front', [(rng.uniform(0.0, 1.0), rng.uniform(0.1, 0.5), rng.uniform(-180, 0)) for _ in range(lv)], 9, rng, '#ffffff', '#c8a8ff', '#6a3bb8')
    if path == 3 and lv >= 2:
        sparkles(cv, 'front', 4 + lv * 3, '#ffffff', rng)
    return cv, 1 + 0.03 * lv


BANDITS = {
    'wild': ('boomer', True, b_wild),
    'drake': ('ember', True, b_drake),
    'stretch': ('spike', True, b_stretch),
    'ghost': ('frost', True, b_ghost),
    'magma': ('zap', True, b_magma),
    'thief': ('hoot', True, b_thief),
    'gravity': ('buzz', True, b_gravity),
    'golem': ('acorn', True, b_golem),
}


def build_one(job):
    tid, suf, path, lv, info = job
    base, mirror, fn = BANDITS[tid]
    img = Image.open(ROOT / 'public' / info['file']).convert('RGBA')
    if mirror:
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    rng = np.random.default_rng(zlib.crc32((tid + suf).encode()))
    cv, grow = fn(img, path, lv, rng)
    out = cv.compose()
    # crop to content (keeping the anchor) to save bytes
    w0, h0 = img.size
    ax_px = (1 - info['ax'] if mirror else info['ax']) * w0 + PAD
    ay_px = info['ay'] * h0 + PAD
    x0, y0, x1, y1 = out.getbbox()
    x0, x1 = min(x0, int(ax_px) - 4), max(x1, int(ax_px) + 4)
    y1 = max(y1, int(ay_px) + 4)
    out = out.crop((x0, y0, x1, y1))
    w, h = out.size
    name = f't_{tid}{suf}'
    out.save(SPR / f'{name}.webp', 'WEBP', quality=90, method=6)
    return name, {'file': f'sprites/{name}.webp', 'w': w, 'h': h, 'ax': round((ax_px - x0) / w, 4), 'ay': round((ay_px - y0) / h, 4), 'foot': round(info['foot'] * w0 / grow / w, 4)}


if __name__ == '__main__':
    from multiprocessing import Pool

    ids = sys.argv[1:] or list(BANDITS)
    index = json.loads(INDEX.read_text())
    jobs = [(t, suf, path, lv, index[f't_{BANDITS[t][0]}{suf}']) for t in ids for suf, path, lv in VARIANTS]
    with Pool() as pool:
        for name, entry in pool.imap_unordered(build_one, jobs):
            index[name] = entry
    INDEX.write_text(json.dumps(index, indent=1) + '\n')
    print('built', ', '.join(ids))
