import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/Game';
import { TOWERS, TOWER_ORDER } from '../src/game/towers';
import { HEROES, HERO_ORDER, heroStats } from '../src/game/heroes';
import { computeStats, canTier } from '../src/game/towerTypes';
import type { TowerId } from '../src/game/towerTypes';
import type { Tower } from '../src/game/Tower';
import sprites from '../src/assets/sprites.json';

const S = sprites as Record<string, unknown>;

function run(g: Game, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 30) g.step(1 / 30);
}

function spot(g: Game, r: number): [number, number] {
  for (let y = 120; y < 860; y += 30) for (let x = 120; x < 1480; x += 30) if (g.canPlace(r, x, y)) return [x, y];
  throw new Error('no room');
}

describe('new bandits and heroes', () => {
  it('12 bandits and 4 heroes, each with all its painted looks', () => {
    expect(TOWER_ORDER.length).toBe(12);
    expect(HERO_ORDER.length).toBe(4);
    for (const id of TOWER_ORDER) {
      expect(S['t_' + id], id).toBeTruthy();
      for (const p of [1, 2, 3]) for (const t of [3, 4, 5]) expect(S[`t_${id}_p${p}_${t}`], `${id} ${p} ${t}`).toBeTruthy();
    }
    for (const id of HERO_ORDER) for (const l of [1, 2, 3]) expect(S[`h_${id}_${l}`], id).toBeTruthy();
  });

  it('every upgrade of the new bandits applies cleanly', () => {
    for (const id of ['goo', 'thorn', 'gong'] as TowerId[]) {
      const def = TOWERS[id];
      for (let p = 0; p < 3; p++) {
        for (const other of [0, 1, 2]) {
          if (other === p) continue;
          const tiers = [0, 0, 0];
          tiers[p] = 5;
          tiers[other] = 2;
          expect(canTier([...tiers.map((v, i) => (i === other ? v - 1 : v))], other)).toBe(true);
          expect(() => computeStats(def, tiers)).not.toThrow();
        }
      }
    }
    for (const id of ['shade', 'volt'] as const) expect(() => heroStats(HEROES[id], 20)).not.toThrow();
  });

  it('the new bandits and heroes fight and their abilities work', () => {
    const cases: [TowerId | 'shade' | 'volt', number[]][] = [
      ['goo', [5, 2, 0]],
      ['goo', [0, 2, 5]],
      ['goo', [2, 5, 0]],
      ['thorn', [5, 0, 2]],
      ['thorn', [0, 5, 2]],
      ['thorn', [2, 0, 5]],
      ['gong', [5, 2, 0]],
      ['gong', [0, 5, 2]],
      ['gong', [2, 0, 5]],
      ['shade', [20]],
      ['volt', [20]],
    ];
    for (const [id, tiers] of cases) {
      const g = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: id === 'shade' || id === 'volt' ? id : null });
      g.cash = 1e7;
      let t: Tower | null;
      if (id === 'shade' || id === 'volt') {
        const [x, y] = spot(g, 24);
        t = g.placeHero(id, x, y);
        t!.heroLevel = 20;
        t!.refreshStats();
      } else {
        const [x, y] = [403, 180];
        t = g.placeTower(id, x, y) ?? g.placeTower(id, ...spot(g, 26));
        t!.tiers = tiers as [number, number, number];
        t!.refreshStats();
      }
      g.recomputeBuffs();
      g.round = 30;
      g.startRound();
      run(g, 12);
      if (!g.roundActive) g.startRound(); // abilities only work while a round runs
      for (const ab of t!.stats.abilities) {
        g.spawn('ceramic', { dist: 300 });
        expect(g.useAbility(t!, ab), `${id} ${ab.id}`).toBe(true);
      }
      run(g, 6);
      expect(g.stats.pops, String(id)).toBeGreaterThan(0);
    }
  });
});
