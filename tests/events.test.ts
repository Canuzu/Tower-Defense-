import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/Game';
import { EVENTS, claimable, currentEventState, eventChallenge, eventFor, goalProgress, msLeft, weekKey } from '../src/game/events';
import { COSMETIC_BY_ID, buyCosmetic, defaultCosmetics, grantCosmetic } from '../src/game/cosmetics';
import { MAP_BY_ID } from '../src/game/maps';

describe('weekly events', () => {
  it('a week runs Monday to Sunday and the events take turns', () => {
    expect(weekKey(new Date(2026, 10, 30))).toBe('2026-11-30'); // a Monday
    expect(weekKey(new Date(2026, 11, 6, 23))).toBe('2026-11-30'); // the Sunday after
    expect(weekKey(new Date(2026, 11, 7))).toBe('2026-12-07');
    expect(msLeft(new Date(2026, 11, 6, 23))).toBe(3600000);
    const seen = new Set<string>();
    for (let w = 0; w < 6; w++) seen.add(eventFor(weekKey(new Date(2026, 11, 7 + w * 7))).id);
    expect(seen.size).toBe(6);
    expect(eventFor('2026-11-30').id).toBe(eventFor('2026-11-30').id);
  });

  it('every event has a real map, three goals and its own exclusive look that cannot be bought', () => {
    for (const ev of EVENTS) {
      expect(MAP_BY_ID[ev.mapId], ev.id).toBeTruthy();
      expect(ev.goals.length).toBe(3);
      expect(ev.goals[0].kind).toBe('event');
      const look = COSMETIC_BY_ID[ev.reward];
      expect(look?.event).toBe(ev.id);
    }
    const c = defaultCosmetics();
    c.shards = 1e6;
    expect(buyCosmetic(c, 'coinring')).toBe(false);
    expect(grantCosmetic(c, 'coinring')).toBe(true);
    expect(c.owned).toContain('coinring');
  });

  it('goals count from the start of the week, a new week starts over', () => {
    const now = { pops: 5000, bosses: 3, golden: 1, wins: 10 };
    const s = currentEventState(null, now, '2026-11-30');
    expect(currentEventState(s, now, '2026-11-30')).toBe(s);
    const ev = eventFor('2026-11-30');
    const later = { pops: 5000 + 40000, bosses: 3 + 30, golden: 1 + 20, wins: 10 + 5 };
    for (const g of ev.goals.slice(1)) expect(goalProgress(g, s, later)).toBeGreaterThanOrEqual(g.n);
    expect(claimable(ev, s, later)).toEqual([1, 2]);
    s.eventWon = true;
    expect(claimable(ev, s, later)).toEqual([0, 1, 2]);
    const next = currentEventState(s, later, '2026-12-07');
    expect(next).not.toBe(s);
    expect(next.eventWon).toBe(false);
    expect(goalProgress(ev.goals[1], next, later)).toBe(0);
  });

  it('event twists change the game: comets, faster stars, more cash and shards', () => {
    const turbo = EVENTS.find((e) => e.id === 'turbo')!;
    const g = new Game({ mapId: turbo.mapId, difficulty: 'medium', heroId: null, challenge: eventChallenge(turbo, '2026-11-30') });
    const plain = new Game({ mapId: turbo.mapId, difficulty: 'medium', heroId: null });
    expect(g.spawn('red').speedMul).toBeCloseTo(plain.spawn('red').speedMul * 1.25);
    const c0 = g.cash;
    g.earn(100);
    expect(g.cash - c0).toBeCloseTo(130);

    const comets = EVENTS.find((e) => e.id === 'comets')!;
    const h = new Game({ mapId: comets.mapId, difficulty: 'medium', heroId: null, challenge: eventChallenge(comets, 'w') });
    h.round = 15;
    h.startRound();
    const q = (h as unknown as { spawnQueue: { type: string }[] }).spawnQueue;
    expect(q.some((x) => x.type === 'moab')).toBe(true);
  });
});
