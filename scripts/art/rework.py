"""Recolours a bandit's painted sprites into a new character (fur, outfit) without changing size or
anchor. Used for Bongo (russet fur, plum robe, mirrored) and Volt (arctic fur, black suit, mirrored).

  python3 scripts/art/rework.py bongo|volt IN.webp OUT.webp
"""
import sys
import numpy as np
import cv2
from PIL import Image


def hsv(img):
    rgb = np.array(img.convert('RGB'))
    return cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV_FULL).astype(np.float32)  # H 0-255


def to_rgb(h):
    return cv2.cvtColor(np.clip(h, 0, 255).astype(np.uint8), cv2.COLOR_HSV2RGB_FULL)


def hue_dist(H, c):
    d = np.abs(H - c)
    return np.minimum(d, 256 - d)


def soft(x, lo, hi):
    return np.clip((x - lo) / (hi - lo), 0, 1)


def recolor(rgb, H, S, V, mask, hue=None, sat=None, val=None):
    """Lerps `rgb` towards the colour with the given hue / saturation / value (arrays or numbers;
    None keeps the pixel's own) by `mask` (0..1). Blending happens in RGB, so partial masks never
    pass through unrelated hues."""
    t = np.stack([
        np.broadcast_to(H if hue is None else hue, H.shape),
        np.broadcast_to(S if sat is None else sat, S.shape),
        np.broadcast_to(V if val is None else val, V.shape),
    ], -1)
    tgt = to_rgb(t).astype(np.float32)
    m = mask[..., None]
    return rgb * (1 - m) + tgt * m


def prep(img):
    a = np.array(img)[..., 3]
    h = hsv(img)
    rgb = np.array(img.convert('RGB')).astype(np.float32)
    return a, rgb, h[..., 0], h[..., 1], h[..., 2]


def done(rgb, a):
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255).astype(np.uint8), a]), 'RGBA')


def bongo(img):
    a, rgb, H, S, V = prep(img)
    grey = (1 - soft(S, 45, 80)) * soft(V, 35, 70) * (1 - soft(V, 205, 235))
    dark = (1 - soft(S, 60, 100)) * (1 - soft(V, 35, 70))
    white = (1 - soft(S, 30, 60)) * soft(V, 205, 235)
    robe = soft(S, 70, 110) * np.clip(1 - hue_dist(H, 150) / 28, 0, 1)
    # grey fur -> russet fox-red, dark mask -> chocolate, white -> cream, blue robe -> plum
    rgb = recolor(rgb, H, S, V, grey, 14, 150 + V * 0.25, np.minimum(255, V * 1.08 + 8))
    rgb = recolor(rgb, H, S, V, dark, 12, 140, V * 0.8 + 8)
    rgb = recolor(rgb, H, S, V, white, 28, 45, None)
    rgb = recolor(rgb, H, S, V, robe, 205, np.minimum(255, S * 1.05), None)
    return done(rgb, a)


def volt(img):
    a, rgb, H, S, V = prep(img)
    grey = (1 - soft(S, 45, 80)) * soft(V, 35, 70) * (1 - soft(V, 215, 240))
    hot = soft(S, 90, 130) * np.clip(1 - hue_dist(H, 0) / 22, 0, 1)
    navy = soft(S, 40, 80) * np.clip(1 - hue_dist(H, 165) / 30, 0, 1) * (1 - soft(V, 150, 200))
    leather = soft(S, 60, 100) * np.clip(1 - hue_dist(H, 20) / 18, 0, 1) * (1 - soft(V, 190, 230))
    # arctic fur, electric-cyan helmet, black-violet suit, charcoal straps
    rgb = recolor(rgb, H, S, V, grey, 150, 50, np.minimum(255, 95 + V * 0.72))
    rgb = recolor(rgb, H, S, V, hot, 132, None, None)
    rgb = recolor(rgb, H, S, V, navy, 192, None, V * 0.65)
    rgb = recolor(rgb, H, S, V, leather, 150, 60, V * 0.55)
    return done(rgb, a)


if __name__ == '__main__':
    kind, src, dst = sys.argv[1:4]
    img = Image.open(src).convert('RGBA')
    res = {'bongo': bongo, 'volt': volt}[kind](img)
    res.save(dst, 'WEBP', quality=92, method=6)
