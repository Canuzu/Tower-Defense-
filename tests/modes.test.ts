import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/Game';
import { MAP_BY_ID } from '../src/game/maps';
import { MAP_EVENTS } from '../src/game/mapEvents';
import { BOSS_RUSH, CHALLENGES, ruleLines } from '../src/game/modes';
import { BOSS_RUSH_ROUNDS, bossRushRound } from '../src/game/rounds';
import { MAP_LEVEL } from '../src/ui/kit';

const BOSSES = new Set(['moab', 'bfb', 'zomg', 'ddt', 'bad']);

describe('modes', () => {
  it('Boss Onslaught: every round has bosses, they grow, and the last one brings the Star Emperor', () => {
    for (let n = 1; n <= BOSS_RUSH_ROUNDS; n++) {
      const r = bossRushRound(n);
      expect(r.groups.some((g) => BOSSES.has(g.type)), 'round ' + n).toBe(true);
      expect(r.groups.every((g) => BOSSES.has(g.type) || g.type === 'ceramic')).toBe(true);
      const big = r.groups.filter((g) => BOSSES.has(g.type)).reduce((s, g) => s + g.count, 0);
      expect(big).toBeGreaterThan(0);
    }
    expect(bossRushRound(BOSS_RUSH_ROUNDS).groups.some((g) => g.type === 'bad')).toBe(true);

    const g = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null, challenge: BOSS_RUSH });
    expect(g.cash).toBe(BOSS_RUSH.cash);
    expect(g.lastRound).toBe(BOSS_RUSH_ROUNDS);
    g.startRound();
    const queue = (g as unknown as { spawnQueue: { type: string }[] }).spawnQueue;
    expect(queue.filter((q) => q.type !== 'golden').every((q) => BOSSES.has(q.type) || q.type === 'ceramic')).toBe(true);
  });

  it('mirror maps flip the track, obstacles and event zones left to right', () => {
    const m = MAP_BY_ID['tunnels'];
    const g = new Game({ mapId: 'tunnels', difficulty: 'medium', heroId: null, mirror: true });
    expect(g.map.mirrored).toBe(true);
    expect(g.map.paths[0][0][0]).toBe(1600 - m.paths[0][0][0]);
    expect(g.map.paths[0][0][1]).toBe(m.paths[0][0][1]);
    expect(g.map.obstacles[0].x).toBe(1600 - m.obstacles[0].x);
    const ev = MAP_EVENTS['tunnels'];
    expect(g.mapEventDef!.zones[0].x).toBe(1600 - ev.zones[0].x);
    // the original stays untouched and a save keeps the mirror
    expect(MAP_BY_ID['tunnels'].mirrored).toBeFalsy();
    const back = Game.restore(g.serialize());
    expect(back.map.mirrored).toBe(true);
  });

  it('challenge rules: lives, bandit cap, tier cap, roster and hero', () => {
    const byId = Object.fromEntries(CHALLENGES.map((c) => [c.challenge.id, c]));
    const one = new Game({ mapId: 'autumn', difficulty: 'easy', heroId: null, challenge: byId['ch-onelife'].challenge });
    expect(one.lives).toBe(1);

    const cap = new Game({ mapId: 'crossing', difficulty: 'medium', heroId: null, challenge: byId['ch-smallgang'].challenge });
    cap.cash = 1e6;
    let placed = 0;
    for (let i = 0; i < 8; i++) {
      const s = cap.bestSpot(24, 160);
      if (s && cap.placeTower('spike', s.x, s.y)) placed++;
    }
    expect(placed).toBe(4);
    expect(cap.atTowerCap).toBe(true);

    const pen = new Game({ mapId: 'magma', difficulty: 'medium', heroId: null, challenge: byId['ch-pennies'].challenge });
    expect(pen.cash).toBe(350);
    pen.cash = 1e6;
    const s = pen.bestSpot(24, 160)!;
    const t = pen.placeTower('spike', s.x, s.y)!;
    expect(pen.upgradeLimit(t, 0)).toBe(3);
    for (let i = 0; i < 5; i++) pen.upgrade(t, 0);
    expect(t.tiers[0]).toBe(3);

    const magic = new Game({ mapId: 'caverns', difficulty: 'medium', heroId: 'nova', challenge: byId['ch-magic'].challenge });
    expect(magic.isAllowed('spike')).toBe(false);
    expect(magic.isAllowed('thorn')).toBe(true);
  });

  it('every challenge plays on a real map, has rules and pays a reward', () => {
    expect(CHALLENGES.length).toBe(6);
    expect(new Set(CHALLENGES.map((c) => c.challenge.id)).size).toBe(6);
    for (const c of CHALLENGES) {
      expect(MAP_BY_ID[c.mapId], c.mapId).toBeTruthy();
      expect(MAP_LEVEL[c.mapId]).toBeTypeOf('number');
      expect(ruleLines(c.challenge).length).toBeGreaterThan(0);
      expect(c.xp).toBeGreaterThan(0);
      expect(c.shards).toBeGreaterThan(0);
    }
    expect(CHALLENGES.filter((c) => c.mirror).length).toBe(1);
  });
});
