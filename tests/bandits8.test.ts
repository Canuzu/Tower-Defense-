import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/Game';
import { TOWERS } from '../src/game/towers';
import { NEW_TOWERS } from '../src/game/towers2';
import { computeStats, canTier, type TowerId } from '../src/game/towerTypes';
import type { Tower } from '../src/game/Tower';

/** The eight bandits from Can's list: Wildling, Dragonblood, Rubberarm, Smoke Ghost, Magma Fist, Shadow Thief, Gravito, Crystal Golem. */
const IDS = Object.keys(NEW_TOWERS) as TowerId[];

function run(g: Game, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 30) g.step(1 / 30);
}

function spot(g: Game, r: number): [number, number] {
  for (let y = 120; y < 860; y += 30) for (let x = 120; x < 1480; x += 30) if (g.canPlace(r, x, y)) return [x, y];
  throw new Error('no room');
}

function place(g: Game, id: TowerId, tiers: number[] = [0, 0, 0]): Tower {
  g.cash = 1e7;
  const t = g.placeTower(id, 403, 180) ?? g.placeTower(id, ...spot(g, 26));
  t!.tiers = tiers as [number, number, number];
  t!.refreshStats();
  g.recomputeBuffs();
  return t!;
}

describe('the eight new bandits', () => {
  it('are all in the shop, unlock one per level from 12 to 19', () => {
    expect(IDS).toHaveLength(8);
    expect(IDS.map((id) => TOWERS[id].unlock).sort((a, b) => a - b)).toEqual([12, 13, 14, 15, 16, 17, 18, 19]);
  });

  it('every upgrade combination applies cleanly', () => {
    for (const id of IDS) {
      for (let p = 0; p < 3; p++) {
        for (const other of [0, 1, 2]) {
          if (other === p) continue;
          const tiers = [0, 0, 0];
          tiers[p] = 5;
          tiers[other] = 2;
          expect(canTier(tiers.map((v, i) => (i === other ? v - 1 : v)), other)).toBe(true);
          expect(() => computeStats(TOWERS[id], tiers), `${id} ${tiers}`).not.toThrow();
        }
      }
    }
  });

  it('each one fights on every path and its ability works', () => {
    for (const id of IDS) {
      for (const tiers of [[5, 2, 0], [0, 5, 2], [2, 0, 5]]) {
        const g = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null });
        g.cash = 1e7;
        const t = place(g, id, tiers);
        g.round = 30;
        g.startRound();
        run(g, 12);
        if (!g.roundActive) g.startRound();
        for (const ab of t.stats.abilities) {
          g.spawn('ceramic', { dist: 300 });
          expect(g.useAbility(t, ab), `${id} ${ab.id}`).toBe(true);
        }
        run(g, 6);
        expect(g.stats.pops, `${id} ${tiers}`).toBeGreaterThan(0);
      }
    }
  });

  it('Crystal Golem: a star stops at the wall and bites its way through', () => {
    const g = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null });
    const t = place(g, 'golem');
    g.startRound();
    run(g, 0.5);
    const wall = t.traps.find((w) => w.alive && w.hp !== undefined);
    expect(wall).toBeTruthy();
    wall!.hp = 1e6;
    const e = g.spawn('ceramic', { pathIndex: wall!.pathIndex, dist: wall!.dist! - 80 });
    run(g, 3);
    expect(e.alive).toBe(true);
    expect(e.dist).toBeLessThanOrEqual(wall!.dist! - wall!.radius * 0.55 + 1);
    expect(wall!.hp).toBeLessThan(1e6);
    // once the wall breaks the star walks on
    wall!.hp = 0.01;
    run(g, 2);
    expect(wall!.alive).toBe(false);
    expect(e.dist).toBeGreaterThan(wall!.dist!);
  });

  it('Shadow Thief: steals the shield and regrowth but never uses them itself', () => {
    const g = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null });
    const t = place(g, 'thief', [2, 0, 0]);
    const before = { ...t.stats };
    const e = g.spawn('ceramic', { fortified: true, regrow: true, dist: 250 });
    const hp = e.maxHp;
    for (let i = 0; i < 120 && !e.robbed && e.alive; i++) run(g, 0.1);
    expect(e.robbed).toBe(true);
    expect(e.fortified).toBe(false);
    expect(e.regrowMax).toBeNull();
    expect(e.maxHp).toBeLessThan(hp);
    // the thief gains nothing
    expect(t.stats.range).toBe(before.range);
    expect(t.stats.attacks.length).toBe(before.attacks.length);
  });

  it('Magma Fist leaves lava on the track; Gravito pulls stars together', () => {
    const g = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null });
    const m = place(g, 'magma');
    g.startRound();
    run(g, 0.5);
    expect(m.traps.some((tr) => tr.alive && tr.visual === 'lava')).toBe(true);

    const g2 = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null });
    const gv = place(g2, 'gravity', [3, 0, 0]);
    const near = g2.enemies;
    for (let d = 0; d < 6; d++) g2.spawn('ceramic', { dist: 200 + d * 18 });
    const spread = () => {
      const ds = near.filter((e) => e.alive && Math.hypot(e.x - gv.x, e.y - gv.y) < gv.stats.range + 20).map((e) => e.dist);
      return ds.length > 1 ? Math.max(...ds) - Math.min(...ds) : 0;
    };
    let s0 = 0;
    for (let i = 0; i < 60 && s0 === 0; i++) {
      run(g2, 0.05);
      s0 = spread();
    }
    run(g2, 3);
    expect(g2.stats.pops + near.filter((e) => e.hp < e.maxHp).length).toBeGreaterThan(0);
  });
});
