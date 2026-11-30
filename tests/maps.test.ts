import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/Game';
import { MAPS } from '../src/game/maps';
import { MAP_LEVEL } from '../src/ui/kit';
import sprites from '../src/assets/sprites.json';

describe('maps', () => {
  it('there are 12 maps, each painted, unlockable and with its own level', () => {
    expect(MAPS.length).toBe(12);
    const levels = MAPS.map((m) => MAP_LEVEL[m.id]);
    expect(levels.every((l) => typeof l === 'number')).toBe(true);
    expect(new Set(levels).size).toBe(MAPS.length);
    for (const m of MAPS) expect((sprites as Record<string, unknown>)['m_' + m.id], m.id).toBeTruthy();
  });

  it('two maps have moving paths', () => {
    expect(MAPS.filter((m) => m.shift).map((m) => m.id)).toEqual(['tunnels', 'drift']);
  });

  it('moving paths: stars only use the open route, which switches every few rounds with a warning', () => {
    const g = new Game({ mapId: 'tunnels', difficulty: 'medium', heroId: null });
    const every = g.map.shift!.every;
    const shifts: { soon: boolean; routes: number[] }[] = [];
    g.events.on('pathShift', (e) => shifts.push(e));
    expect(g.routesFor(1)).toEqual([0]);
    expect(g.routesFor(every)).toEqual([0]);
    expect(g.routesFor(every + 1)).toEqual([1]);
    expect(g.routesFor(every * 2 + 1)).toEqual([0]);
    for (let i = 0; i < 6; i++) expect(g.spawn('red').pathIndex).toBe(0);
    g.round = every + 1;
    expect(g.routeOpen(0)).toBe(false);
    for (let i = 0; i < 6; i++) expect(g.spawn('red').pathIndex).toBe(1);

    // the warning comes when the round before ends, the switch banner when the new one starts
    const h = new Game({ mapId: 'drift', difficulty: 'medium', heroId: null });
    h.events.on('pathShift', (e) => shifts.push(e));
    h.round = every;
    h.startRound();
    (h as unknown as { spawnQueue: unknown[] }).spawnQueue = [];
    for (let t = 0; t < 5 && h.roundActive; t += 1 / 30) h.step(1 / 30);
    expect(h.roundActive).toBe(false);
    expect(shifts).toEqual([{ soon: true, routes: [1] }]);
    h.startRound();
    expect(shifts[1]).toEqual({ soon: false, routes: [1] });
  });

  it('maps without moving paths use every route', () => {
    const g = new Game({ mapId: 'magma', difficulty: 'medium', heroId: null });
    expect(g.routesFor(7)).toEqual([0, 1]);
    const seen = new Set([0, 1, 2, 3].map(() => g.spawn('red').pathIndex));
    expect(seen.size).toBe(2);
  });
});
