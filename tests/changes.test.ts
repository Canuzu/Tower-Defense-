import { describe, expect, it } from "vitest";
import { Game, WONDER_CHANCE } from "../src/game/Game";
import { BOSS_HP, bossHealthMul } from "../src/game/rounds";
import {
  COSMETICS,
  defaultCosmetics,
  grantWonderLook,
  migrateCosmetics,
  WONDER_SHARDS,
} from "../src/game/cosmetics";
import { PERKS } from "../src/game/perks";

function run(g: Game, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 30) g.step(1 / 30);
}

describe("Can's change list", () => {
  it("abilities only work while a round runs (not before the start, not while paused)", () => {
    const g = new Game({ mapId: "meadow", difficulty: "medium", heroId: null });
    expect(g.abilitiesLive).toBe(false);
    g.startRound();
    expect(g.abilitiesLive).toBe(true);
    g.paused = true;
    expect(g.abilitiesLive).toBe(false);
  });

  it("the Frenzy is gone", () => {
    expect(PERKS.some((p) => /frenzy/i.test(p.id))).toBe(false);
    expect("activateFrenzy" in Game.prototype).toBe(false);
  });

  it("boss stars have double health", () => {
    expect(BOSS_HP).toBe(2);
    expect(bossHealthMul(10)).toBe(2);
    const g = new Game({ mapId: "meadow", difficulty: "medium", heroId: null });
    const e = g.spawn("moab");
    expect(e.maxHp).toBe(e.def.hp * 2);
  });

  it("the Wonder Star: rare, announced a round ahead, saved, and spawned prismatic and tough", () => {
    expect(WONDER_CHANCE).toBeCloseTo(0.001);
    const g = new Game({ mapId: "meadow", difficulty: "medium", heroId: null });
    let warned = 0;
    g.events.on("wonderWarn", () => warned++);
    g.announceWonder();
    expect(warned).toBe(1);
    expect(g.serialize().wonderNext).toBe(true);
    expect(Game.restore(g.serialize()).wonderNext).toBe(true);
    g.startRound();
    expect(g.wonderNext).toBe(false);
    run(g, 30);
    const seen = g.enemies.some((e) => e.wonder) || g.stats.goldenPopped > 0;
    expect(seen).toBe(true);
    const w = g.spawn("golden", { wonder: true });
    const lucky = g.spawn("golden");
    expect(w.wonder).toBe(true);
    expect(w.maxHp).toBeGreaterThan(lucky.maxHp * 5);
  });

  it("the Wonder Star gives a random look not owned yet, shards when all are owned", () => {
    const s = defaultCosmetics();
    const got = new Set<string>();
    for (let i = 0; i < COSMETICS.length; i++) {
      const c = grantWonderLook(s);
      expect(c).toBeTruthy();
      expect(got.has(c!.id)).toBe(false);
      got.add(c!.id);
    }
    expect(grantWonderLook(s)).toBe(null);
    expect(s.shards).toBe(WONDER_SHARDS);
  });

  it("old pedestals move to the aura slot", () => {
    const s = migrateCosmetics({
      shards: 0,
      owned: ["blossom", "gone"],
      outfits: { spike: { pedestal: "blossom" } as never },
    });
    expect(s.owned).toEqual(["blossom"]);
    expect(s.outfits.spike).toEqual({ aura: "blossom" });
  });
});
