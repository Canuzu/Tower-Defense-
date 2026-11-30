"""Removes the wooden spool platform baked into the bandit / hero sprites (Can, 2026-11-30: "die
Plattform unter den Füßen weg"). The platform geometry comes from process_art.spool_anchor (bottom
row, width S, top centre 0.27*S above the bottom); GrabCut, seeded with the platform wall as sure
background and the body as sure foreground, separates the feet from the wood on the top surface.

The sprite keeps its size and anchor (ay = where the feet stand), so sprites.json stays valid.
Usage: python3 scripts/art/depedestal.py public/sprites/t_*.webp public/sprites/h_*.webp [--out DIR]
"""
import sys, os, json
import numpy as np
import cv2
from PIL import Image

SP = json.load(open(os.path.join(os.path.dirname(__file__), '../../src/assets/sprites.json')))


def geometry(id_, a):
    info = SP[id_]
    H, W = a.shape
    op = a > 128
    rows = np.nonzero(op.any(axis=1))[0]
    bottom = int(rows.max())
    S = info['foot'] * W
    cx = info['ax'] * W
    cy = info['ay'] * H
    return cx, cy, S, bottom


def process(path, out):
    id_ = os.path.splitext(os.path.basename(path))[0]
    im = Image.open(path).convert('RGBA')
    arr = np.array(im)
    a = arr[..., 3]
    H, W = a.shape
    cx, cy, S, bottom = geometry(id_, a)
    rx = S / 2 + 3
    ry = 0.135 * S  # top surface half height
    yy, xx = np.mgrid[0:H, 0:W]
    dx = (xx - cx) / rx
    top_ell = dx ** 2 + ((yy - cy) / ry) ** 2 <= 1
    below = (yy >= cy) & (np.abs(dx) <= 1) & (yy <= bottom + 2)
    plat = top_ell | below
    # band in which the wall is (no raccoon there)
    wall = below & (yy > cy + 0.12 * S)

    rgb = arr[..., :3].copy()
    rgb[a < 20] = (255, 0, 255)
    mask = np.full((H, W), cv2.GC_PR_FGD, np.uint8)
    mask[a < 20] = cv2.GC_BGD
    mask[plat & (a >= 20)] = cv2.GC_PR_BGD
    mask[wall & (a >= 20)] = cv2.GC_BGD
    # sides of the top surface: wood
    side = top_ell & (np.abs(dx) > 0.78)
    mask[side & (a >= 20)] = cv2.GC_BGD
    # colours of the platform (wall + side wood): anything in the platform region that close to them is wood
    samp = rgb[(wall | side) & (a > 200)].astype(np.float32)
    if len(samp) > 50:
        K = min(10, len(samp) // 10)
        _, _, centers = cv2.kmeans(samp, K, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0), 3, cv2.KMEANS_PP_CENTERS)
        d = np.min(np.linalg.norm(rgb[..., None, :].astype(np.float32) - centers[None, None], axis=-1), axis=-1)
        hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
        woody = (hsv[..., 1] > 90) & (hsv[..., 2] > 115)  # coloured wood / gold / paint, never the dark paws
        mask[plat & (a >= 20) & (d < 22) & woody] = cv2.GC_BGD
    fg = (yy < cy - 0.22 * S) & (a > 200)
    mask[fg] = cv2.GC_FGD
    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), mask, None, bgd, fgd, 6, cv2.GC_INIT_WITH_MASK)
    keep = (mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)
    keep &= a >= 20
    # thin leftovers (rim lines, sparks on the wood): open inside the platform region
    opened = cv2.morphologyEx(keep.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))) > 0
    keep = np.where(plat, opened, keep)
    # only what hangs together with the body
    n, lab = cv2.connectedComponents(keep.astype(np.uint8), connectivity=8)
    body_labels = set(np.unique(lab[fg & keep])) - {0}
    keep = np.isin(lab, list(body_labels))
    # outside the platform region nothing changes
    keep |= ~plat & (a >= 20)
    # stray specks anywhere below the body (haze, sparks that lost their platform)
    n, lab, stats, _ = cv2.connectedComponentsWithStats((keep & (a >= 20)).astype(np.uint8), connectivity=8)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] < 60 and stats[i, cv2.CC_STAT_TOP] > cy - 0.3 * S:
            keep[lab == i] = False
    plat = plat | (yy > cy - 0.3 * S)  # specks may sit outside the ellipse
    # soften the new cut edge inside the platform region
    k = keep.astype(np.float32)
    soft = cv2.GaussianBlur(k, (3, 3), 0.8)
    na = a.astype(np.float32) / 255.0
    new_a = np.where(plat, np.minimum(na, soft), na)
    arr[..., 3] = np.clip(new_a * 255, 0, 255).astype(np.uint8)
    Image.fromarray(arr).save(os.path.join(out, id_ + '.webp'), 'WEBP', quality=90, method=6)
    return id_


if __name__ == '__main__':
    args = sys.argv[1:]
    out = None
    if '--out' in args:
        i = args.index('--out')
        out = args[i + 1]
        args = args[:i] + args[i + 2:]
    for p in args:
        print(process(p, out or os.path.dirname(p)))
