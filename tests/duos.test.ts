import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/Game';
import { SYNERGIES } from '../src/game/synergy';
import { DUOS, DUO_WINDUP } from '../src/game/duos';
import type { TowerId } from '../src/game/towerTypes';
import type { Tower } from '../src/game/Tower';

function run(g: Game, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) g.step(1 / 60);
}

/** Places `a` and `b` next to each other (within bond range) on the meadow. */
function pair(g: Game, a: TowerId, b: TowerId): [Tower, Tower] {
  g.cash = 1e7;
  for (let y = 120; y < 860; y += 40) {
    for (let x = 120; x < 1480; x += 40) {
      if (!g.canPlace(40, x, y) || !g.canPlace(40, x + 110, y)) continue;
      const ta = g.placeTower(a, x, y);
      if (!ta) continue;
      const tb = g.placeTower(b, x + 110, y);
      if (tb) return [ta, tb];
      g.sell(ta);
    }
  }
  throw new Error('no room for the pair');
}

function maxOut(g: Game, t: Tower) {
  t.tiers = [5, 0, 0];
  t.refreshStats();
  g.recomputeBuffs();
}

/** A running round with a slow boss far back so the round does not end. */
function liveRound(g: Game) {
  g.round = 40;
  g.startRound();
  (g as unknown as { spawnQueue: unknown[] }).spawnQueue = [];
  g.spawn('zomg', { dist: 1 });
}

describe('bond finale (duo moves)', () => {
  it('every Bond has its own Duo move', () => {
    for (const s of SYNERGIES) expect(DUOS[s.id], s.id).toBeTruthy();
    expect(new Set(Object.values(DUOS).map((d) => d.name)).size).toBe(SYNERGIES.length);
  });

  it('unlocks only when both bandits of the pair reach tier 5, announced once', () => {
    const g = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null });
    const seen: string[] = [];
    g.events.on('duoUnlocked', (d) => seen.push(d.def.id));
    const [a, b] = pair(g, 'spike', 'hoot');
    g.recomputeBuffs();
    expect(a.bonds.length).toBe(1);
    expect(g.duos.length).toBe(0);
    maxOut(g, a);
    expect(g.duos.length).toBe(0);
    maxOut(g, b);
    expect(g.duos.map((d) => d.def.id)).toEqual(['spotter']);
    expect(g.duos[0].a).toBe(a); // the Bond's "a" side leads
    g.recomputeBuffs();
    expect(seen).toEqual(['spotter']);
    expect(g.duoReady(g.duos[0])).toBe(true);
  });

  it('fires after the wind-up, then cools down only while stars come', () => {
    const g = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null });
    const [a, b] = pair(g, 'ember', 'frost');
    maxOut(g, a);
    maxOut(g, b);
    liveRound(g);
    const d = g.duos[0];
    expect(d.def.id).toBe('thermal');
    const boss = g.enemies[0];
    const hp = boss.hp;
    expect(g.useDuo(d)).toBe(true);
    expect(g.useDuo(d)).toBe(false); // cooling down
    expect(boss.hp).toBe(hp); // nothing lands during the wind-up
    run(g, DUO_WINDUP + 0.05);
    expect(boss.hp).toBeLessThan(hp);
    expect(boss.vulnT).toBeGreaterThan(0);
    const cd = g.duoCd.get(d.key)!;
    expect(cd).toBeGreaterThan(0);
    run(g, 1);
    expect(g.duoCd.get(d.key)!).toBeLessThan(cd);
    expect(g.stats.duosUsed).toBe(1);
  });

  it('Pack Hunt speeds up the whole gang, Bandit Ambush throws stars back', () => {
    const g = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null });
    const [a, b] = pair(g, 'boomer', 'hoot');
    maxOut(g, a);
    maxOut(g, b);
    liveRound(g);
    const d = g.duos.find((x) => x.def.id === 'packhunt')!;
    expect(d).toBeTruthy();
    g.useDuo(d);
    run(g, DUO_WINDUP + 0.05);
    expect(a.timed.some((t) => t.source === 'duo:packhunt')).toBe(true);

    const h = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null });
    const [c, e] = pair(h, 'acorn', 'dojo');
    maxOut(h, c);
    maxOut(h, e);
    liveRound(h);
    const star = h.spawn('ceramic', { dist: 900 });
    const cash = h.cash;
    h.useDuo(h.duos[0]);
    run(h, DUO_WINDUP + 0.02);
    expect(star.dist).toBeLessThan(900);
    expect(h.cash).toBeGreaterThan(cash);
  });

  it('a continued game knows its Duos without announcing them again', () => {
    const g = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null });
    const [a, b] = pair(g, 'spike', 'buzz');
    maxOut(g, a);
    maxOut(g, b);
    const r = Game.restore(g.serialize());
    const seen: string[] = [];
    r.events.on('duoUnlocked', (d) => seen.push(d.def.id));
    r.recomputeBuffs();
    expect(r.duos.map((d) => d.def.id)).toEqual(['stingquill']);
    expect(seen).toEqual([]);
  });
});
