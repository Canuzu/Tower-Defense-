import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/Game';
import { MAP_BY_ID } from '../src/game/maps';
import { CHAPTERS, LEVELS, campaignCash, levelChallenge, levelOpen, nextLevel, starsFor, totalStars, MAX_STARS } from '../src/game/campaign';
import { DIFFICULTIES } from '../src/game/types';
import { play } from './bot';

describe('campaign', () => {
  it('six chapters of four levels on real maps, rounds going up', () => {
    expect(CHAPTERS.length).toBe(6);
    expect(LEVELS.length).toBe(24);
    expect(MAX_STARS).toBe(72);
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(24);
    for (const c of CHAPTERS) {
      expect(c.levels.length).toBe(4);
      expect(c.intro.length).toBeGreaterThan(0);
      expect(c.outro.length).toBeGreaterThan(0);
      expect(c.levels[3].boss, c.id + ' finale').toBeTruthy();
    }
    for (const l of LEVELS) {
      expect(MAP_BY_ID[l.mapId], l.id).toBeTruthy();
      expect(l.lastRound).toBeGreaterThan(l.startRound);
    }
    // mid-game starts come with a war chest that grows with the start round
    expect(campaignCash(LEVELS[0])).toBe(DIFFICULTIES.easy.cash);
    expect(campaignCash(LEVELS[3])).toBeGreaterThan(3000);
    expect(campaignCash(LEVELS[20])).toBeGreaterThan(campaignCash(LEVELS[8]));
  });

  it('a level starts at its round with its cash and the finale boss joins the last round', () => {
    const lv = LEVELS[3];
    const g = new Game({ mapId: lv.mapId, difficulty: lv.difficulty, heroId: null, challenge: levelChallenge(lv) });
    expect(g.round).toBe(lv.startRound);
    expect(g.cash).toBe(campaignCash(lv));
    expect(g.lastRound).toBe(lv.lastRound);
    g.round = lv.lastRound;
    g.startRound();
    const q = (g as unknown as { spawnQueue: { type: string }[] }).spawnQueue;
    expect(q.some((x) => x.type === lv.boss)).toBe(true);
  });

  it('levels unlock in order and stars count lives', () => {
    const p: Record<string, number> = {};
    expect(levelOpen(p, 'c1-1')).toBe(true);
    expect(levelOpen(p, 'c1-2')).toBe(false);
    p['c1-1'] = 2;
    expect(levelOpen(p, 'c1-2')).toBe(true);
    expect(nextLevel(p)!.id).toBe('c1-2');
    expect(totalStars(p)).toBe(2);
    expect(starsFor(200, 200)).toBe(3);
    expect(starsFor(120, 200)).toBe(2);
    expect(starsFor(20, 200)).toBe(1);
  });
});

// balance probe: BALANCE=1 npx vitest run tests/campaign.test.ts
describe.runIf(process.env.BALANCE)('campaign balance', () => {
  for (const lv of LEVELS) {
    it(lv.id, () => {
      const ch = levelChallenge(lv);
      const lives0 = ch.lives ?? DIFFICULTIES[lv.difficulty].lives;
      const r = play(lv.mapId, lv.difficulty as 'easy' | 'medium' | 'hard', undefined, { challenge: ch, heroId: ch.noHero ? null : 'nova' });
      console.log(`${lv.id} ${lv.mapId.padEnd(8)} r${lv.startRound}-${lv.lastRound} cash ${ch.cash} -> ${r.won ? 'WON ' + starsFor(r.lives, lives0) + '*' : 'lost at ' + r.round} lives ${r.lives}/${lives0}`);
    }, 600000);
  }
});
