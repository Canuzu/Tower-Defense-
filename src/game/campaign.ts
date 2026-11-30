/**
 * Campaign "Star Journey": six chapters across the world map, four levels each. Every level is a
 * short game with its own rules (map, difficulty, which rounds, sometimes a twist), the chapters are
 * glued together by a little story told by the gang. Levels unlock one after the other; each pays
 * XP and star shards once and earns up to three stars:
 *   1 star  = won, 2 stars = at least half the lives left, 3 stars = no life lost.
 * Later levels start in the middle of the game (round 30, 50, ...) with the war chest a player
 * would have earned by then (see campaignCash).
 */
import type { ChallengeDef } from './Game';
import type { GloopId } from './gloops';
import { rbe } from './gloops';
import { getRound, popCashMul } from './rounds';
import type { Difficulty } from './types';
import { DIFFICULTIES } from './types';

export type Speaker = { kind: 'tower' | 'hero' | 'star'; id: string; name: string };

export const SPEAKERS = {
  cosmo: { kind: 'hero', id: 'nova', name: 'Cosmo' },
  rocco: { kind: 'hero', id: 'grizz', name: 'Rocco' },
  slinger: { kind: 'tower', id: 'spike', name: 'Slinger' },
  frosti: { kind: 'tower', id: 'frost', name: 'Frosty' },
  hoot: { kind: 'tower', id: 'hoot', name: 'Scope' },
  sensei: { kind: 'tower', id: 'dojo', name: 'Sensei' },
  emperor: { kind: 'star', id: 'bad', name: 'Star Emperor' },
  comet: { kind: 'star', id: 'moab', name: 'Comet' },
} satisfies Record<string, Speaker>;

export type SpeakerId = keyof typeof SPEAKERS;
export interface StoryLine {
  who: SpeakerId;
  text: string;
}

export interface CampaignLevel {
  /** 'c1-1' ... 'c6-4' */
  id: string;
  name: string;
  mapId: string;
  difficulty: Difficulty;
  startRound: number;
  lastRound: number;
  /** extra rules (lives, bandit cap, roster, no hero ...) */
  rules?: Partial<Pick<ChallengeDef, 'lives' | 'maxTowers' | 'maxTier' | 'noHero' | 'allowed'>>;
  /** the last round brings this boss on top (the chapter finales) */
  boss?: GloopId;
  /** a one-line tip shown on the level card */
  tip?: string;
}

export interface Chapter {
  id: string;
  name: string;
  /** map whose painting is the chapter's island on the world map */
  mapId: string;
  intro: StoryLine[];
  outro: StoryLine[];
  levels: CampaignLevel[];
}

const L = (id: string, name: string, mapId: string, difficulty: Difficulty, startRound: number, lastRound: number, more: Partial<CampaignLevel> = {}): CampaignLevel => ({
  id,
  name,
  mapId,
  difficulty,
  startRound,
  lastRound,
  ...more,
});

export const CHAPTERS: Chapter[] = [
  {
    id: 'c1',
    name: 'Raccoon Valley',
    mapId: 'meadow',
    intro: [
      { who: 'cosmo', text: 'Stars are falling on Raccoon Valley, and every one of them wants our stash!' },
      { who: 'slinger', text: 'Then we shatter them. Shiny shards for everybody.' },
      { who: 'emperor', text: 'Ho ho! Little raccoons. My stars will take back every glimmer you ever stole.' },
      { who: 'cosmo', text: 'Who was that?! Gang, positions!' },
    ],
    outro: [
      { who: 'cosmo', text: 'The comet is dust. But it came from the north, from the frozen lakes.' },
      { who: 'frosti', text: 'Cold up there. I like it already.' },
    ],
    levels: [
      L('c1-1', 'First Stars', 'meadow', 'easy', 1, 12, { tip: 'Put Slingers right next to the track.' }),
      L('c1-2', 'By the Pond', 'meadow', 'easy', 1, 18),
      L('c1-3', 'Falling Leaves', 'autumn', 'easy', 1, 24, { tip: 'Every fifth round the wind blows the leaves around.' }),
      L('c1-4', 'The First Comet', 'autumn', 'easy', 26, 40, { boss: 'moab', tip: 'A comet comes in the last round. Save up!' }),
    ],
  },
  {
    id: 'c2',
    name: 'Frost Lands',
    mapId: 'fjord',
    intro: [
      { who: 'frosti', text: 'Frost Lake! The stars slide over the ice twice as fast here.' },
      { who: 'emperor', text: 'Slide, my little stars, slide! Freeze their silly gadgets!' },
      { who: 'cosmo', text: 'He is following us. Good. Then he cannot be at the valley.' },
    ],
    outro: [
      { who: 'hoot', text: 'From up here I can see a glow in the mountains. Crystals... and tunnels.' },
      { who: 'cosmo', text: 'That is where the stars are coming from. Into the mine!' },
    ],
    levels: [
      L('c2-1', 'Thin Ice', 'fjord', 'easy', 10, 26),
      L('c2-2', 'Small Sledge', 'fjord', 'medium', 15, 30, { rules: { maxTowers: 8 }, tip: 'Only eight bandits fit on the sledge.' }),
      L('c2-3', 'Snowdrift Pass', 'drift', 'medium', 20, 36, { tip: 'The snow blocks a route now and then. Cover both!' }),
      L('c2-4', 'Avalanche', 'drift', 'medium', 36, 50, { boss: 'moab' }),
    ],
  },
  {
    id: 'c3',
    name: 'Crystal Caves',
    mapId: 'caverns',
    intro: [
      { who: 'sensei', text: 'Deep in the earth, the stars hide in the dark. Trust your eyes, not your fear.' },
      { who: 'slinger', text: 'And trust night goggles. Some of them are invisible!' },
      { who: 'emperor', text: 'You will never find my crater. These tunnels go round and round and round...' },
    ],
    outro: [
      { who: 'rocco', text: 'The tunnels end at the river. The stars are drifting downstream!' },
      { who: 'cosmo', text: 'Then we follow the water.' },
    ],
    levels: [
      L('c3-1', 'Glittering Dark', 'caverns', 'medium', 25, 40, { tip: 'Camo stars appear. Bring a bandit who can see them.' }),
      L('c3-2', 'Alone in the Mine', 'caverns', 'medium', 30, 45, { rules: { noHero: true } }),
      L('c3-3', 'Echo Tunnels', 'tunnels', 'medium', 35, 50),
      L('c3-4', 'The Moon Brute', 'tunnels', 'hard', 46, 60, { boss: 'bfb', tip: 'The Moon Brute is huge. Build damage, not range.' }),
    ],
  },
  {
    id: 'c4',
    name: 'River Lands',
    mapId: 'rivers',
    intro: [
      { who: 'hoot', text: 'Two rivers, two tracks. The stars are splitting up.' },
      { who: 'cosmo', text: 'Then so do we. Half the gang left, half the gang right.' },
      { who: 'emperor', text: 'Split up? Excellent. Little raccoons are easier to catch one by one.' },
    ],
    outro: [
      { who: 'frosti', text: 'Is it me, or does the water taste... sweet?' },
      { who: 'slinger', text: 'Candy! Upstream there is a whole land of candy!' },
    ],
    levels: [
      L('c4-1', 'Twin Rivers', 'rivers', 'medium', 40, 55),
      L('c4-2', 'Leaky Raft', 'rivers', 'hard', 44, 58, { rules: { lives: 40 }, tip: 'Only 40 lives on the raft.' }),
      L('c4-3', 'Willow Crossing', 'crossing', 'hard', 48, 62),
      L('c4-4', 'Flood', 'crossing', 'hard', 56, 68, { boss: 'bfb' }),
    ],
  },
  {
    id: 'c5',
    name: 'Candy Land',
    mapId: 'candy',
    intro: [
      { who: 'slinger', text: 'Everything is made of sugar! Can I eat the map?' },
      { who: 'sensei', text: 'First the stars. Then dessert.' },
      { who: 'emperor', text: 'Enjoy the sweets, raccoons. The road ends at my crater, and it is very, very hot.' },
    ],
    outro: [
      { who: 'cosmo', text: 'Smoke on the horizon. The crater. He is waiting for us there.' },
      { who: 'rocco', text: 'Then let us not keep him waiting.' },
    ],
    levels: [
      L('c5-1', 'Sugar Rush', 'candy', 'hard', 55, 66),
      L('c5-2', 'Tooth Ache', 'candy', 'hard', 58, 70, { rules: { maxTier: 4 }, tip: 'No upgrade above tier 4.' }),
      L('c5-3', 'Candy Spiral', 'spiral', 'hard', 60, 72),
      L('c5-4', 'Caramel Storm', 'spiral', 'hard', 64, 75, { boss: 'zomg' }),
    ],
  },
  {
    id: 'c6',
    name: 'The Star Crater',
    mapId: 'magma',
    intro: [
      { who: 'emperor', text: 'Welcome to my crater! Every star in the sky was born here, and every one of them obeys me.' },
      { who: 'cosmo', text: 'Not for long. Gang, this is it. Everything we have!' },
    ],
    outro: [
      { who: 'emperor', text: 'Impossible... beaten by... raccoons...' },
      { who: 'cosmo', text: 'The sky is quiet. The stash is safe. Star Bandits, we did it!' },
      { who: 'slinger', text: 'And look at all these shards. Best. Heist. Ever.' },
    ],
    levels: [
      L('c6-1', 'Scrap Forge', 'forge', 'hard', 66, 76),
      L('c6-2', 'Hot Metal', 'forge', 'hard', 68, 78, { rules: { maxTowers: 10 } }),
      L('c6-3', 'Magma Gate', 'magma', 'hard', 70, 80),
      L('c6-4', 'The Star Emperor', 'magma', 'hard', 72, 82, { boss: 'bad', tip: 'The Star Emperor himself. Everything you have!' }),
    ],
  },
];

export const LEVELS: CampaignLevel[] = CHAPTERS.flatMap((c) => c.levels);
export const LEVEL_BY_ID: Record<string, CampaignLevel> = Object.fromEntries(LEVELS.map((l) => [l.id, l]));
export const chapterOf = (levelId: string): Chapter => CHAPTERS.find((c) => c.levels.some((l) => l.id === levelId))!;
export const MAX_STARS = LEVELS.length * 3;

/** Cash a player would have earned before round `start` (pops and round bonuses), as a war chest. */
const incomeCache = new Map<number, number>();
export function incomeBefore(start: number): number {
  let hit = incomeCache.get(start);
  if (hit !== undefined) return hit;
  let c = 0;
  for (let r = 1; r < start; r++) {
    const def = getRound(r);
    let pops = 0;
    for (const g of def.groups) pops += rbe(g.type, !!g.fortified) * g.count;
    c += pops * popCashMul(r) + 100 + r;
  }
  hit = Math.round(c);
  incomeCache.set(start, hit);
  return hit;
}

/** Starting cash of a level: the base cash plus a bit more than the skipped rounds would have paid (the hero starts at level 1). */
export function campaignCash(level: CampaignLevel): number {
  const base = DIFFICULTIES[level.difficulty].cash;
  if (level.startRound <= 1) return base;
  return Math.round((base + incomeBefore(level.startRound) * 1.2) / 50) * 50;
}

/** The game rules of a level. */
export function levelChallenge(level: CampaignLevel): ChallengeDef {
  return {
    id: 'camp-' + level.id,
    name: level.name,
    desc: level.tip ?? '',
    lastRound: level.lastRound,
    startRound: level.startRound,
    cash: campaignCash(level),
    finalBoss: level.boss,
    campaign: true,
    ...level.rules,
  };
}

/** Stars for a won level: 3 = no life lost, 2 = at least half the lives left, 1 = won. */
export function starsFor(lives: number, startLives: number): number {
  if (lives >= startLives) return 3;
  if (lives * 2 >= startLives) return 2;
  return 1;
}

/** XP and shards for the first win of a level; shards are also paid per newly earned star. */
export function levelReward(level: CampaignLevel): { xp: number; shards: number } {
  const ch = CHAPTERS.findIndex((c) => c.levels.includes(level));
  const finale = level.boss !== undefined;
  return { xp: 200 + ch * 60 + (finale ? 150 : 0), shards: 10 + ch * 3 + (finale ? 15 : 0) };
}
export const SHARDS_PER_STAR = 5;

export type CampaignProgress = Record<string, number>;

/** A level is open once the one before it is won (the first is always open). */
export function levelOpen(progress: CampaignProgress, levelId: string): boolean {
  const i = LEVELS.findIndex((l) => l.id === levelId);
  return i === 0 || (progress[LEVELS[i - 1]?.id] ?? 0) > 0;
}

export function totalStars(progress: CampaignProgress): number {
  return LEVELS.reduce((s, l) => s + (progress[l.id] ?? 0), 0);
}

/** The level the player should play next (the first not won yet), or null when all are won. */
export function nextLevel(progress: CampaignProgress): CampaignLevel | null {
  return LEVELS.find((l) => !(progress[l.id] > 0)) ?? null;
}

export function chapterDone(progress: CampaignProgress, ch: Chapter): boolean {
  return ch.levels.every((l) => (progress[l.id] ?? 0) > 0);
}
