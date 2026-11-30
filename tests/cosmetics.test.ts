import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/Game';
import { COSMETICS, buyCosmetic, equipCosmetic, defaultCosmetics, POPS_PER_SHARD, BOSS_SHARDS } from '../src/game/cosmetics';

function run(g: Game, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) g.step(1 / 60);
}

describe('star loot (cosmetics)', () => {
  it('has unique ids, at least twelve shop looks per slot with positive prices, plus six event exclusives', () => {
    expect(new Set(COSMETICS.map((c) => c.id)).size).toBe(COSMETICS.length);
    const shop = COSMETICS.filter((c) => !c.event);
    for (const slot of ['skin', 'aura', 'trail']) expect(shop.filter((c) => c.slot === slot).length).toBeGreaterThanOrEqual(12);
    for (const c of shop) expect(c.price).toBeGreaterThan(0);
    expect(COSMETICS.filter((c) => c.event).length).toBe(6);
  });

  it('buys once with enough shards, then any bandit can wear it', () => {
    const s = defaultCosmetics();
    expect(buyCosmetic(s, 'gold')).toBe(false); // too expensive
    s.shards = 700;
    expect(equipCosmetic(s, 'spike', 'skin', 'gold')).toBe(false); // not owned
    expect(buyCosmetic(s, 'gold')).toBe(true);
    expect(s.shards).toBe(100);
    expect(buyCosmetic(s, 'gold')).toBe(false); // already owned
    expect(equipCosmetic(s, 'spike', 'aura', 'gold')).toBe(false); // wrong slot
    expect(equipCosmetic(s, 'spike', 'skin', 'gold')).toBe(true);
    expect(equipCosmetic(s, 'boomer', 'skin', 'gold')).toBe(true);
    expect(s.outfits.spike?.skin).toBe('gold');
    expect(equipCosmetic(s, 'spike', 'skin', null)).toBe(true);
    expect(s.outfits.spike?.skin).toBeUndefined();
    expect(s.outfits.boomer?.skin).toBe('gold');
  });

  it('shattered stars drop shards: per layers, per boss, never in sandbox', () => {
    const g = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null });
    const drops: number[] = [];
    g.fx = { ...g.fx, shards: (_x: number, _y: number, n: number) => drops.push(n) };
    g.round = 30;
    g.startRound();
    (g as unknown as { spawnQueue: unknown[] }).spawnQueue = [];
    const boss = g.spawn('moab', { dist: 200 });
    boss.hp = 0.5;
    g.cash = 1e6;
    // finish it with a quake from a placed bandit: simplest is a direct hit via an ability-free path
    (g as unknown as { damageEnemy: (e: unknown, d: number, t: string, c: unknown) => void }).damageEnemy(boss, 10, 'normal', { tower: null, hitSet: null, canHitAll: true });
    expect(drops[0]).toBe(BOSS_SHARDS.moab);
    expect(g.stats.shards).toBeGreaterThanOrEqual(BOSS_SHARDS.moab!);

    const sb = new Game({ mapId: 'meadow', difficulty: 'sandbox', heroId: null });
    sb.round = 30;
    sb.startRound();
    (sb as unknown as { spawnQueue: unknown[] }).spawnQueue = [];
    const b2 = sb.spawn('moab', { dist: 200 });
    (sb as unknown as { damageEnemy: (e: unknown, d: number, t: string, c: unknown) => void }).damageEnemy(b2, 1e6, 'normal', { tower: null, hitSet: null, canHitAll: true });
    expect(sb.stats.shards ?? 0).toBe(0);
  });

  it('a 30-round run on the meadow earns a sensible amount', () => {
    const g = new Game({ mapId: 'meadow', difficulty: 'easy', heroId: null });
    g.cash = 1e7;
    for (const [id, x, y] of [['boomer', 470, 520], ['ember', 330, 640], ['spike', 600, 610], ['zap', 900, 420], ['frost', 1200, 600]] as const) g.placeTower(id, x, y);
    for (const t of g.towers) {
      t.tiers = [4, 2, 0];
      t.refreshStats();
    }
    g.recomputeBuffs();
    for (let r = 0; r < 30 && !g.over; r++) {
      g.startRound();
      let guard = 0;
      while (g.roundActive && guard++ < 60 * 200) g.step(1 / 60);
    }
    const pops = g.stats.pops;
    expect(g.stats.shards ?? 0).toBeGreaterThanOrEqual(Math.floor(pops / POPS_PER_SHARD));
    // 30 rounds should be worth one to three cheap looks, not the whole shop
    expect(g.stats.shards ?? 0).toBeGreaterThan(20);
    expect(g.stats.shards ?? 0).toBeLessThan(600);
    run(g, 0);
  });
});
