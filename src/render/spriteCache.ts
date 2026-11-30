/**
 * Pre-scaled copies of painted sprites. Drawing a 320 px sprite at 40 device px every frame makes
 * the browser resample the big image each time (slow, and aliased with low-quality smoothing), so
 * every sprite is rendered once per size bucket (steps of 2^(1/6), ~12%) with a high-quality
 * multi-step downscale and reused. Tinted variants (white flash, camo, invalid red) are cached the
 * same way. All lookups are allocation-free after the first use.
 */
import type { LoadedSprite } from '../assets/sprites';

export const enum SV {
  Normal = 0,
  /** white silhouette (hit / upgrade flash, drawn additively) */
  White = 1,
  /** camouflaged: darkened, desaturated, with a faint light rim */
  Camo = 2,
  /** invalid placement ghost */
  Red = 3,
  /** star-loot coats (cosmetics.ts): the whole raccoon recoloured as a material */
  SkinCandy = 4,
  SkinNeon = 5,
  SkinFrost = 6,
  SkinLava = 7,
  SkinShadow = 8,
  SkinGold = 9,
  SkinMint = 10,
  SkinOcean = 11,
  SkinRuby = 12,
  SkinEmerald = 13,
  SkinChrome = 14,
  SkinMidnight = 15,
  SkinSunset = 16,
  SkinRainbow = 17,
  SkinGalaxy = 18,
}
const VARIANTS = 19;

/** Coat id (cosmetics.ts) -> sprite variant. */
export const SKIN_VARIANT: Record<string, SV> = {
  candy: SV.SkinCandy,
  neon: SV.SkinNeon,
  frost: SV.SkinFrost,
  lava: SV.SkinLava,
  shadow: SV.SkinShadow,
  gold: SV.SkinGold,
  mint: SV.SkinMint,
  ocean: SV.SkinOcean,
  ruby: SV.SkinRuby,
  emerald: SV.SkinEmerald,
  chrome: SV.SkinChrome,
  midnight: SV.SkinMidnight,
  sunset: SV.SkinSunset,
  rainbowfur: SV.SkinRainbow,
  galaxyfur: SV.SkinGalaxy,
};

/**
 * Coat recipes: a 'color' blend gives every pixel the coat's hue and saturation (keeping the
 * painted light and shade), then an optional second layer adds shine or depth. The sprite's own
 * alpha is restored at the end, so nothing spills outside the silhouette.
 */
const SKIN_RECIPE: Partial<Record<SV, { color: string; alpha: number; op2?: GlobalCompositeOperation; color2?: string; alpha2?: number; grad?: string[] }>> = {
  [SV.SkinCandy]: { color: '#ff6fc0', alpha: 0.85, op2: 'screen', color2: '#5a2a44', alpha2: 0.45 },
  [SV.SkinNeon]: { color: '#e040ff', alpha: 0.9, op2: 'screen', color2: '#2a0a50', alpha2: 0.55 },
  [SV.SkinFrost]: { color: '#8fdcff', alpha: 0.9, op2: 'screen', color2: '#4a6a88', alpha2: 0.55 },
  [SV.SkinLava]: { color: '#ff4d0a', alpha: 0.9, op2: 'overlay', color2: '#ffb000', alpha2: 0.45 },
  [SV.SkinShadow]: { color: '#5a40b0', alpha: 0.85, op2: 'multiply', color2: '#6c5fa8', alpha2: 0.8 },
  [SV.SkinGold]: { color: '#e8a800', alpha: 1, op2: 'overlay', color2: '#fff0a0', alpha2: 0.5 },
  [SV.SkinMint]: { color: '#3fe0a8', alpha: 0.85, op2: 'screen', color2: '#1f5a48', alpha2: 0.4 },
  [SV.SkinOcean]: { color: '#2f7bff', alpha: 0.9, op2: 'screen', color2: '#102a5a', alpha2: 0.45 },
  [SV.SkinRuby]: { color: '#e0193f', alpha: 0.95, op2: 'overlay', color2: '#ff9ab0', alpha2: 0.35 },
  [SV.SkinEmerald]: { color: '#12b05a', alpha: 0.95, op2: 'overlay', color2: '#b8ffd6', alpha2: 0.35 },
  [SV.SkinChrome]: { color: '#9aa8bc', alpha: 1, op2: 'overlay', color2: '#ffffff', alpha2: 0.55 },
  [SV.SkinMidnight]: { color: '#2233aa', alpha: 0.95, op2: 'multiply', color2: '#8090ff', alpha2: 0.7 },
  [SV.SkinSunset]: { color: '#ff8a2b', alpha: 0.95, op2: 'screen', color2: '#401030', alpha2: 0.35, grad: ['#ffcf3a', '#ff7a2b', '#ff3f8e'] },
  [SV.SkinRainbow]: { color: '#ff5fb7', alpha: 0.9, op2: 'screen', color2: '#202040', alpha2: 0.35, grad: ['#ff4d4d', '#ffb02e', '#ffe34d', '#4ddb6a', '#3fb2ff', '#a46bff'] },
  [SV.SkinGalaxy]: { color: '#6a3bff', alpha: 0.95, op2: 'screen', color2: '#1a0a40', alpha2: 0.4, grad: ['#2a1a8f', '#6a3bff', '#ff6ad5', '#3fb2ff'] },
};
const STEPS = 6; // buckets per octave
const MAX_BUCKET = 12 * STEPS; // 4096 px

type Buckets = (HTMLCanvasElement | undefined)[];
interface Slot {
  v: Buckets[];
  /** cache generation the buckets belong to */
  g: number;
}
const slots = new WeakMap<LoadedSprite, Slot>();
/** slots of the current generation, so a reset can drop their canvases right away */
const live: Slot[] = [];
let pixels = 0;
const PIXEL_BUDGET = 60_000_000;
let generation = 0;

function newCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
}

/** Device-pixel width -> bucket index (rounded up so we only ever downscale a little). */
export function bucketOf(px: number): number {
  if (px <= 4) return 2 * STEPS;
  const b = Math.ceil(Math.log2(px) * STEPS - 1e-6);
  return b > MAX_BUCKET ? MAX_BUCKET : b;
}

function render(s: LoadedSprite, b: number): HTMLCanvasElement {
  const w = Math.max(1, Math.round(Math.pow(2, b / STEPS)));
  const h = Math.max(1, Math.round((w * s.h) / s.w));
  // halve in steps for quality (bilinear only looks at 2x2 texels)
  let src: CanvasImageSource = s.img;
  let sw = s.img.naturalWidth || s.w;
  let sh = s.img.naturalHeight || s.h;
  while (sw / 2 >= w * 1.15) {
    const nw = Math.max(w, Math.round(sw / 2));
    const nh = Math.max(h, Math.round(sh / 2));
    const tmp = newCanvas(nw, nh);
    const tc = tmp.getContext('2d')!;
    tc.imageSmoothingEnabled = true;
    tc.imageSmoothingQuality = 'high';
    tc.drawImage(src, 0, 0, sw, sh, 0, 0, nw, nh);
    src = tmp;
    sw = nw;
    sh = nh;
  }
  const c = newCanvas(w, h);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, sw, sh, 0, 0, w, h);
  return c;
}

function variant(base: HTMLCanvasElement, v: SV): HTMLCanvasElement {
  const w = base.width;
  const h = base.height;
  const c = newCanvas(w, h);
  const ctx = c.getContext('2d')!;
  if (v === SV.White) {
    ctx.drawImage(base, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  } else if (v === SV.Red) {
    ctx.drawImage(base, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,40,50,0.6)';
    ctx.fillRect(0, 0, w, h);
  } else if (SKIN_RECIPE[v]) {
    const r = SKIN_RECIPE[v]!;
    ctx.drawImage(base, 0, 0);
    ctx.globalCompositeOperation = 'color';
    ctx.globalAlpha = r.alpha;
    if (r.grad) {
      // multi-colour coats run diagonally across the raccoon
      const g = ctx.createLinearGradient(0, 0, w, h);
      r.grad.forEach((c, i) => g.addColorStop(i / (r.grad!.length - 1), c));
      ctx.fillStyle = g;
    } else ctx.fillStyle = r.color;
    ctx.fillRect(0, 0, w, h);
    if (v === SV.SkinGalaxy) {
      // a sprinkle of stars (fixed pattern so every frame matches)
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#ffffff';
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const n = Math.round((w * h) / 900);
      for (let i = 0; i < n; i++) {
        const s = Math.max(1, (w / 160) * (0.5 + rnd()));
        ctx.fillRect(rnd() * w, rnd() * h, s, s);
      }
    }
    if (r.op2) {
      ctx.globalCompositeOperation = r.op2;
      ctx.globalAlpha = r.alpha2 ?? 0.5;
      ctx.fillStyle = r.color2 ?? '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(base, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  } else if (v === SV.Camo) {
    // light rim: silhouette offset in 8 directions, then the darkened body on top
    const rim = newCanvas(w, h);
    const rc = rim.getContext('2d')!;
    rc.drawImage(base, 0, 0);
    rc.globalCompositeOperation = 'source-in';
    rc.fillStyle = '#c8fbff';
    rc.fillRect(0, 0, w, h);
    const o = Math.max(1, Math.round(w / 70));
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.drawImage(rim, Math.round(Math.cos(a) * o), Math.round(Math.sin(a) * o));
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(base, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    // body: darkened, cool tint
    const body = newCanvas(w, h);
    const bc = body.getContext('2d')!;
    bc.drawImage(base, 0, 0);
    bc.globalCompositeOperation = 'source-atop';
    bc.fillStyle = 'rgba(24,20,44,0.62)';
    bc.fillRect(0, 0, w, h);
    bc.fillStyle = 'rgba(70,90,130,0.22)';
    bc.fillRect(0, 0, w, h);
    ctx.drawImage(body, 0, 0);
  }
  return c;
}

/**
 * Canvas holding sprite `s` about `pxW` device pixels wide (never smaller), optionally tinted.
 * Draw it with the destination size you want; the remaining resample is at most ~12%.
 */
export function scaledSprite(s: LoadedSprite, pxW: number, v: SV = SV.Normal): HTMLCanvasElement {
  const b = bucketOf(pxW);
  let slot = slots.get(s);
  if (!slot || slot.g !== generation) {
    slot = { v: [], g: generation };
    for (let i = 0; i < VARIANTS; i++) slot.v.push([]);
    slots.set(s, slot);
    live.push(slot);
  }
  const arr = slot.v[v];
  let c = arr[b];
  if (c) return c;
  if (pixels > PIXEL_BUDGET) {
    // a resize storm left lots of unused buckets around: start over
    resetCache();
    return scaledSprite(s, pxW, v);
  }
  if (v === SV.Normal) {
    c = render(s, b);
  } else {
    c = variant(scaledSprite(s, pxW, SV.Normal), v);
  }
  arr[b] = c;
  pixels += c.width * c.height;
  return c;
}

/** Drops every cached copy (e.g. after the device pixel ratio changed). */
export function clearSpriteCache() {
  resetCache();
}

/** Forgets every bucket (the canvases are freed with them, not only the pixel count). */
function resetCache() {
  for (const slot of live) for (const arr of slot.v) arr.length = 0;
  live.length = 0;
  generation++;
  pixels = 0;
}
