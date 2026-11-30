import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/Game';
import { MAPS } from '../src/game/maps';
import { MAP_EVENTS, EVENT_DELAY, isEventRound, inZones } from '../src/game/mapEvents';

/** A game on `mapId` at an event round with no spawns of its own. */
function eventGame(mapId: string) {
  const g = new Game({ mapId, difficulty: 'medium', heroId: null });
  g.round = 5;
  g.startRound();
  (g as unknown as { spawnQueue: unknown[] }).spawnQueue = [];
  // a slow, tough boss far back keeps the round (and so the event) running
  g.spawn('zomg', { dist: 1 });
  return g;
}

/** Steps the game in small ticks. */
function run(g: Game, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) g.step(1 / 60);
}

describe('living map events', () => {
  it('every map has an event whose zones touch its track', () => {
    for (const m of MAPS) {
      const ev = MAP_EVENTS[m.id];
      expect(ev, m.id).toBeTruthy();
      const g = new Game({ mapId: m.id, difficulty: 'easy', heroId: null });
      const touches = g.paths.some((p) => {
        for (let i = 0; i < p.count; i++) if (inZones(ev.zones, p.xs[i], p.ys[i])) return true;
        return false;
      });
      // the rally event lights bandits, not the track; all others need track inside a zone
      if (ev.kind !== 'rally') expect(touches, m.id).toBe(true);
    }
  });

  it('fires on every 5th round only, announced first, then runs and ends', () => {
    expect(isEventRound(4)).toBe(false);
    expect(isEventRound(5)).toBe(true);
    expect(isEventRound(10)).toBe(true);
    const g = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null });
    const phases: string[] = [];
    g.events.on('mapEvent', ({ phase }) => phases.push(phase));
    g.round = 4;
    g.startRound();
    expect(g.mapEvent).toBeNull();
    g.roundActive = false;
    g.round = 5;
    g.startRound();
    (g as unknown as { spawnQueue: unknown[] }).spawnQueue = [];
    g.spawn('ceramic', { dist: 10 });
    expect(phases).toEqual(['warn']);
    run(g, EVENT_DELAY + 0.1);
    expect(g.mapEvent?.active).toBe(true);
    expect(phases).toEqual(['warn', 'start']);
    for (const e of g.enemies) e.alive = false;
    run(g, 1);
    // the round ended: so did the event
    expect(g.mapEvent).toBeNull();
    expect(phases).toEqual(['warn', 'start', 'end']);
  });

  it('mud slows stars inside the zone (meadow)', () => {
    const g = eventGame('meadow');
    run(g, EVENT_DELAY + 0.1);
    const zone = MAP_EVENTS.meadow.zones[0];
    // find a track distance inside the zone
    const p = g.paths[0];
    let d = 0;
    for (let i = 0; i < p.count; i++) if (inZones([zone], p.xs[i], p.ys[i])) { d = p.cum[i]; break; }
    const a = g.spawn('red', { dist: d });
    const b = new Game({ mapId: 'meadow', difficulty: 'medium', heroId: null });
    b.round = 4;
    b.startRound();
    (b as unknown as { spawnQueue: unknown[] }).spawnQueue = [];
    b.spawn('zomg', { dist: 1 });
    const c = b.spawn('red', { dist: d });
    run(g, 0.5);
    run(b, 0.5);
    expect(a.dist - d).toBeLessThan((c.dist - d) * 0.7);
  });

  it('lava burns stars in the zone (forge) and the flood pushes them back (rivers)', () => {
    const g = eventGame('forge');
    run(g, EVENT_DELAY + 0.1);
    const zone = MAP_EVENTS.forge.zones[0];
    const p = g.paths[0];
    let d = 0;
    for (let i = 0; i < p.count; i++) if (inZones([zone], p.xs[i], p.ys[i])) { d = p.cum[i] + 20; break; }
    const e = g.spawn('ceramic', { dist: d });
    const hp = e.hp;
    run(g, 0.4);
    expect(e.hp < hp || !e.alive).toBe(true);

    const r = eventGame('rivers');
    run(r, EVENT_DELAY + 0.1);
    const rz = MAP_EVENTS.rivers.zones[0];
    const rp = r.paths[0];
    let rd = 0;
    for (let i = 0; i < rp.count; i++) if (inZones([rz], rp.xs[i], rp.ys[i])) { rd = rp.cum[i] + 30; break; }
    const s = r.spawn('red', { dist: rd });
    run(r, 0.1);
    expect(s.dist).toBeLessThan(rd);
  });

  it('crystal resonance speeds up bandits in its glow (caverns)', () => {
    const g = eventGame('caverns');
    const z = MAP_EVENTS.caverns.zones[0];
    g.cash = 10000;
    const t = g.placeTower('spike', z.x - 120, z.y) ?? g.placeTower('spike', z.x + 120, z.y) ?? g.placeTower('spike', z.x, z.y + 140);
    expect(t).toBeTruthy();
    run(g, EVENT_DELAY + 0.1);
    expect(t!.timed.some((b) => b.source.startsWith('event:'))).toBe(true);
  });
});
