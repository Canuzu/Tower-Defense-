/**
 * Moving paths (MapDef.shift): the routes the stars don't use this round are closed off. The part
 * of a closed route that isn't shared with an open one is dimmed and gets a barricade at both ends
 * (wooden mine barrier, snowdrift, ...). When the route has just switched, the newly opened
 * section glows with a flowing dash until the round starts.
 */
import type { Game } from '../game/Game';
import type { MapTheme } from '../game/maps';

interface Section {
  pi: number;
  /** arc distances on path pi where the closed part starts / ends */
  d0: number;
  d1: number;
}

const cache = new Map<string, Section[]>();

/** Parts of the routes outside `open` that no open route covers. */
function exclusiveSections(g: Game, open: number[]): Section[] {
  const key = g.map.id + (g.map.mirrored ? '~' : '') + ':' + open.join(',');
  const hit = cache.get(key);
  if (hit) return hit;
  const out: Section[] = [];
  const near = g.map.pathWidth * 0.55;
  g.paths.forEach((p, pi) => {
    if (open.includes(pi)) return;
    let start = -1;
    for (let d = 0; d <= p.length; d += 6) {
      const pt = { x: 0, y: 0 };
      p.sample(Math.min(d, p.length), pt);
      const covered = open.some((oi) => g.paths[oi].distanceTo(pt.x, pt.y) < near);
      if (!covered && start < 0) start = d;
      if ((covered || d + 6 > p.length) && start >= 0) {
        if (d - start > 30) out.push({ pi, d0: start, d1: d });
        start = -1;
      }
    }
  });
  cache.set(key, out);
  return out;
}

function strokeSection(ctx: CanvasRenderingContext2D, g: Game, s: Section) {
  const p = g.paths[s.pi];
  const pt = { x: 0, y: 0 };
  ctx.beginPath();
  for (let d = s.d0; d <= s.d1; d += 8) {
    p.sample(d, pt);
    if (d === s.d0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  p.sample(s.d1, pt);
  ctx.lineTo(pt.x, pt.y);
  ctx.stroke();
}

/** Draws the closed routes (dimmed, barricaded) and, before the round, the newly opened one. */
export function drawRoutes(ctx: CanvasRenderingContext2D, g: Game, time: number) {
  if (!g.map.shift) return;
  const open = g.routesFor();
  const closed = exclusiveSections(g, open);
  const pw = g.map.pathWidth;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // dim the closed parts
  ctx.strokeStyle = 'rgba(20,16,40,0.38)';
  ctx.lineWidth = pw + 10;
  for (const s of closed) strokeSection(ctx, g, s);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 4;
  ctx.setLineDash([6, 16]);
  for (const s of closed) strokeSection(ctx, g, s);
  ctx.setLineDash([]);
  // the newly opened route glows until the round starts
  const prev = g.routesFor(g.round - 1);
  if (!g.roundActive && prev.join() !== open.join()) {
    const fresh = exclusiveSections(g, prev).filter((s) => open.includes(s.pi));
    const pulse = 0.55 + Math.sin(time * 5) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = 'rgba(255,224,102,0.35)';
    ctx.lineWidth = pw + 8;
    for (const s of fresh) strokeSection(ctx, g, s);
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#fff3a8';
    ctx.lineWidth = 5;
    ctx.setLineDash([14, 20]);
    ctx.lineDashOffset = -time * 90;
    for (const s of fresh) strokeSection(ctx, g, s);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  // barricades at both ends of every closed part
  for (const s of closed) {
    const p = g.paths[s.pi];
    for (const [d, dir] of [
      [s.d0 + pw * 0.45, 1],
      [s.d1 - pw * 0.45, -1],
    ] as const) {
      const pt = { x: 0, y: 0 };
      const ang = p.sample(Math.max(0, Math.min(p.length, d)), pt);
      if (pt.x < -20 || pt.x > 1620 || pt.y < -20 || pt.y > 920) continue;
      barricade(ctx, pt.x, pt.y, ang + (dir < 0 ? Math.PI : 0), pw, g.map.theme, time);
    }
  }
  ctx.restore();
}

function barricade(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, pw: number, theme: MapTheme, time: number) {
  ctx.save();
  ctx.translate(x, y);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(4, 8, pw * 0.62, 12, ang + Math.PI / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(ang + Math.PI / 2);
  const w = pw + 14;
  if (theme === 'snow') {
    // a heaped snowdrift
    const grad = ctx.createLinearGradient(0, -18, 0, 16);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#bcd3ee');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-w / 2, 12);
    ctx.bezierCurveTo(-w / 2, -8, -w / 4, -20, 0, -18);
    ctx.bezierCurveTo(w / 4, -22, w / 2, -6, w / 2, 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7f9cc4';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [bx, by, br] of [
      [-w * 0.28, -6, 7],
      [w * 0.12, -12, 8],
      [w * 0.33, 0, 6],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // posts and a striped plank (mine barrier)
    const wood = theme === 'cave' ? '#8a5a32' : theme === 'lava' ? '#5b4a44' : '#9a6a3c';
    for (const px of [-w / 2 + 5, w / 2 - 5]) {
      ctx.fillStyle = wood;
      ctx.strokeStyle = '#2b1a10';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(px - 5, -20, 10, 30, 3);
      ctx.fill();
      ctx.stroke();
    }
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-w / 2, -16, w, 13, 4);
    ctx.clip();
    ctx.fillStyle = '#fff4e0';
    ctx.fillRect(-w / 2, -16, w, 13);
    ctx.fillStyle = '#e63946';
    for (let sx = -w / 2 - 12; sx < w / 2 + 12; sx += 16) {
      ctx.beginPath();
      ctx.moveTo(sx, -3);
      ctx.lineTo(sx + 8, -3);
      ctx.lineTo(sx + 16, -16);
      ctx.lineTo(sx + 8, -16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#2b1a10';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -16, w, 13, 4);
    ctx.stroke();
    // a lantern blinking on top
    const on = Math.sin(time * 4) > 0;
    ctx.fillStyle = on ? '#ffd166' : '#a8742a';
    ctx.beginPath();
    ctx.arc(0, -20, 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (on) {
      ctx.fillStyle = 'rgba(255,209,102,0.35)';
      ctx.beginPath();
      ctx.arc(0, -20, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
