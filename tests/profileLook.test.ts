import { describe, expect, it } from 'vitest';
import { AVATARS, FRAMES, TITLES, buyFrame, defaultLook, lookOpen, lookProgress, sanitizeLook, type LookCtx } from '../src/game/profileLook';
import { TOWER_ORDER } from '../src/game/towers';
import { DE } from '../src/i18n/de';

const ctx = (over: Partial<LookCtx> = {}): LookCtx => ({
  level: 1,
  stats: { wins: 0, pops: 0, bosses: 0, golden: 0, bestRound: 0, stars: 0, achievements: 0, looks: 0, wonders: 0, games: 0 },
  seenBosses: [],
  framesOwned: [],
  ...over,
});

describe('profile looks', () => {
  it('a new player starts with an open avatar, frame and title', () => {
    const l = defaultLook();
    const c = ctx();
    expect(lookOpen(AVATARS.find((a) => a.id === l.avatar)!.req, c, l.avatar)).toBe(true);
    expect(lookOpen(FRAMES.find((f) => f.id === l.frame)!.req, c, l.frame)).toBe(true);
    expect(lookOpen(TITLES.find((t) => t.id === l.title)!.req, c, l.title)).toBe(true);
  });

  it('every bandit is an avatar, unlocked with the bandit itself', () => {
    for (const id of TOWER_ORDER) expect(AVATARS.some((a) => a.id === 't:' + id)).toBe(true);
    const golem = AVATARS.find((a) => a.id === 't:golem')!;
    expect(lookOpen(golem.req, ctx({ level: 18 }))).toBe(false);
    expect(lookOpen(golem.req, ctx({ level: 19 }))).toBe(true);
  });

  it('shard frames are bought once, and only with enough shards', () => {
    const l = defaultLook();
    const f = FRAMES.find((x) => x.req.kind === 'shards')!;
    const price = (f.req as { price: number }).price;
    expect(buyFrame(l, f.id, price - 1)).toBeNull();
    expect(buyFrame(l, f.id, price + 5)).toBe(5);
    expect(l.frames).toContain(f.id);
    expect(buyFrame(l, f.id, 1e6)).toBeNull();
    expect(lookOpen(f.req, ctx({ framesOwned: l.frames }), f.id)).toBe(true);
  });

  it('progress bars and broken saves', () => {
    expect(lookProgress({ kind: 'stat', stat: 'wins', n: 10 }, ctx({ stats: { ...ctx().stats, wins: 5 } }))).toBe(0.5);
    const l = sanitizeLook({ avatar: 'nope', frame: 'nope', title: 'nope', frames: ['nope', 'gold'], name: 'x'.repeat(40), wonders: -3 } as never);
    expect(l).toMatchObject({ avatar: defaultLook().avatar, frame: 'wood', title: 'rookie', frames: ['gold'], wonders: 0 });
    expect(l.name).toHaveLength(16);
  });

  it('every frame and title has a German name', () => {
    for (const x of [...FRAMES, ...TITLES]) expect(DE[x.name], x.name).toBeTruthy();
  });
});
