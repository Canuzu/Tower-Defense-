import { describe, expect, it } from 'vitest';
import { defaultProfile } from '../src/save/storage';
import { mergeProfiles, parseCloud } from '../src/save/cloud';

describe('cloud save', () => {
  it('keeps the best of both copies', () => {
    const local = defaultProfile();
    const remote = defaultProfile();
    local.xp = 5000;
    remote.xp = 3000;
    local.updatedAt = 100;
    remote.updatedAt = 200;
    local.campaign = { 'c1-1': 3, 'c1-2': 1 };
    remote.campaign = { 'c1-2': 2, 'c2-1': 3 };
    local.achievements = { firstWin: 50 };
    remote.achievements = { firstWin: 20, campaign: 30 };
    local.cosmetics.owned = ['gold'];
    remote.cosmetics.owned = ['meteor'];
    local.cosmetics.shards = 10;
    remote.cosmetics.shards = 99;
    local.bossRushBest = 4;
    remote.bossRushBest = 7;
    local.story = ['c1-intro'];
    remote.story = ['c2-intro'];
    local.settings.music = 0.1;
    remote.settings.music = 0.9;
    const m = mergeProfiles(local, remote);
    expect(m.xp).toBe(5000);
    expect(m.campaign).toEqual({ 'c1-1': 3, 'c1-2': 2, 'c2-1': 3 });
    expect(m.achievements).toEqual({ firstWin: 20, campaign: 30 });
    expect(new Set(m.cosmetics.owned)).toEqual(new Set(['gold', 'meteor']));
    // spendables from the copy saved last
    expect(m.cosmetics.shards).toBe(99);
    expect(m.bossRushBest).toBe(7);
    expect(new Set(m.story)).toEqual(new Set(['c1-intro', 'c2-intro']));
    // this device's settings stay
    expect(m.settings.music).toBe(0.1);
    expect(m.updatedAt).toBe(200);
    // inputs untouched
    expect(local.campaign).toEqual({ 'c1-1': 3, 'c1-2': 1 });
  });

  it('merges the same week of an event, takes the newer week otherwise', () => {
    const a = defaultProfile();
    const b = defaultProfile();
    const base = { pops: 0, bosses: 0, golden: 0, wins: 0 };
    a.weekly = { week: '2026-11-30', base, eventWon: true, claimed: [0] };
    b.weekly = { week: '2026-11-30', base, eventWon: false, claimed: [1] };
    b.updatedAt = 5;
    const m = mergeProfiles(a, b);
    expect(m.weekly?.eventWon).toBe(true);
    expect(new Set(m.weekly?.claimed)).toEqual(new Set([0, 1]));
    b.weekly = { week: '2026-12-07', base, eventWon: false, claimed: [] };
    expect(mergeProfiles(a, b).weekly?.week).toBe('2026-12-07');
  });

  it('merging is stable: merging the result again changes nothing', () => {
    const a = defaultProfile();
    const b = defaultProfile();
    a.xp = 10;
    b.campaign = { 'c1-1': 2 };
    b.updatedAt = 9;
    const m = mergeProfiles(a, b);
    expect(mergeProfiles(m, b)).toEqual(m);
  });

  it('parses only real profiles', () => {
    expect(parseCloud(null)).toBeNull();
    expect(parseCloud('not json')).toBeNull();
    expect(parseCloud('{"v":2}')).toBeNull();
    const p = defaultProfile();
    expect(parseCloud(JSON.stringify(p))?.xp).toBe(p.xp);
  });
});
