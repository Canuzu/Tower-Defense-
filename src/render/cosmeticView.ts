/**
 * Star-loot looks drawn on the battlefield and in the loot preview: pedestal rings at a bandit's
 * feet and the particle trails behind its shots (see game/cosmetics.ts).
 */
import { COSMETIC_BY_ID } from '../game/cosmetics';
import { TAU, rand } from '../core/math';
import { PK, glowSprite, type Particles } from './particles';
import { star } from './draw';

/** One frame of a shot's throw trail. */
export function trailFx(P: Particles, x: number, y: number, id: string) {
  const c = COSMETIC_BY_ID[id];
  if (!c) return;
  const r = Math.random();
  switch (id) {
    case 'stardust':
      if (r < 0.55) P.spawn(PK.Star, x + rand(-4, 4), y + rand(-4, 4), { life: 0.45, size: 3 + Math.random() * 3, color: r < 0.3 ? c.color : c.color2, vr: rand(-5, 5), vy: rand(-10, 10) });
      break;
    case 'bubbles':
      if (r < 0.35) P.spawn(PK.Bubble, x + rand(-4, 4), y + rand(-4, 4), { life: 0.7, size: 2.5 + Math.random() * 2.5, color: c.color, vy: -18 });
      break;
    case 'sparks':
      if (r < 0.6) P.spawn(PK.Spark, x, y, { life: 0.3, size: 5, color: r < 0.3 ? c.color : c.color2, vx: rand(-40, 40), vy: rand(-40, 30) });
      break;
    case 'snow':
      if (r < 0.45) P.spawn(PK.Snow, x + rand(-5, 5), y + rand(-5, 5), { life: 0.6, size: 2 + Math.random() * 1.5, color: '#ffffff', vy: 18 });
      break;
    case 'confetti': {
      const cols = ['#ff4d6d', '#ffd23c', '#5ddc6a', '#4cc9ff', '#c77dff'];
      if (r < 0.5) P.spawn(PK.Confetti, x, y, { life: 0.6, size: 3, color: cols[(Math.random() * cols.length) | 0], vx: rand(-30, 30), vy: rand(-40, 10), gravity: 160, vr: rand(-10, 10) });
      break;
    }
    case 'comet':
      P.spawn(PK.Flash, x, y, { life: 0.22, size: 7, size2: 2, color: r < 0.5 ? c.color : c.color2 });
      break;
  }
}

/**
 * Animated pedestal ring at a bandit's feet (ground layer). `r` is the ring's x radius; `spawn`
 * lets it emit particles (off with reduced effects or while paused).
 */
export function drawPedestal(ctx: CanvasRenderingContext2D, P: Particles, x: number, y: number, r: number, id: string, t: number, still: boolean, spawn: boolean) {
  const c = COSMETIC_BY_ID[id];
  if (!c) return;
  const ry = r * 0.36;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // soft glow pool
  const glow = glowSprite(c.color);
  ctx.globalAlpha = 0.55;
  ctx.drawImage(glow, x - r * 1.35, y - ry * 1.6, r * 2.7, ry * 3.2);
  ctx.lineWidth = 2.5;
  switch (id) {
    case 'goldring':
    case 'frostmist': {
      const pulse = still ? 0.8 : 0.7 + Math.sin(t * 3) * 0.3;
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(x, y, r, ry, 0, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = c.color2;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.82, ry * 0.82, 0, 0, TAU);
      ctx.stroke();
      if (spawn && Math.random() < (id === 'frostmist' ? 0.12 : 0.06)) {
        const a = Math.random() * TAU;
        if (id === 'frostmist') P.spawn(PK.Snow, x + Math.cos(a) * r, y + Math.sin(a) * ry - 10, { vy: -12, life: 0.9, size: 2, color: '#ffffff' });
        else P.spawn(PK.Star, x + Math.cos(a) * r, y + Math.sin(a) * ry, { vy: -30, life: 0.6, size: 4, color: c.color2, vr: 3 });
      }
      break;
    }
    case 'rainbow': {
      const n = 12;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * TAU + (still ? 0 : t * 0.8);
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = `hsl(${(i / n) * 360}, 95%, 62%)`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(x, y, r, ry, 0, a0, a0 + TAU / n + 0.02);
        ctx.stroke();
      }
      break;
    }
    case 'starring':
    case 'blossom': {
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = c.color;
      ctx.beginPath();
      ctx.ellipse(x, y, r, ry, 0, 0, TAU);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      const n = id === 'starring' ? 6 : 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + (still ? 0 : t * (id === 'starring' ? 0.9 : -0.5));
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * ry;
        ctx.globalAlpha = 1;
        if (id === 'starring') {
          ctx.fillStyle = c.color;
          star(ctx, px, py, 5.5, 0.45, 5, a);
          ctx.fill();
          ctx.strokeStyle = 'rgba(60,30,0,0.6)';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          ctx.fillStyle = i % 2 ? c.color : c.color2;
          ctx.beginPath();
          ctx.ellipse(px, py, 5, 2.8, a * 2, 0, TAU);
          ctx.fill();
        }
      }
      break;
    }
    case 'flames': {
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(x, y, r, ry, 0, 0, TAU);
      ctx.stroke();
      if (spawn && Math.random() < 0.45) {
        const a = Math.random() * TAU;
        P.spawn(PK.Flame, x + Math.cos(a) * r, y + Math.sin(a) * ry, { vy: -45, life: 0.45, size: 6 + Math.random() * 4, color: Math.random() < 0.5 ? c.color : c.color2 });
      }
      break;
    }
  }
  ctx.restore();
}

