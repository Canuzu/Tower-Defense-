/**
 * Extra modes beside the normal games and the daily challenge:
 *  - Boss Onslaught: 15 rounds of bosses only (rounds.ts bossRushRound), on any unlocked map
 *  - Mirror maps: any map flipped left to right (GameConfig.mirror, chosen on the setup screen)
 *  - Challenges: fixed puzzles with their own rules, each paying XP and star shards once
 */
import type { ChallengeDef } from './Game';
import { BOSS_RUSH_ROUNDS } from './rounds';
import type { Difficulty } from './types';

export interface FixedChallenge {
  challenge: ChallengeDef;
  mapId: string;
  difficulty: Difficulty;
  mirror?: boolean;
  /** XP and star shards for the first win */
  xp: number;
  shards: number;
}

export const BOSS_RUSH: ChallengeDef = {
  id: 'bossrush',
  name: 'Boss Onslaught',
  desc: 'Fifteen rounds of nothing but bosses. A big war chest, but every round hits harder.',
  cash: 4000,
  lastRound: BOSS_RUSH_ROUNDS,
  bossRush: true,
};
export const BOSS_RUSH_XP = 600;
export const BOSS_RUSH_SHARDS = 60;

export const CHALLENGES: FixedChallenge[] = [
  {
    challenge: { id: 'ch-primary', name: 'Primary Colours', desc: 'Only the Primary bandits may play.', allowed: ['spike', 'frost', 'goo'], lastRound: 30 },
    mapId: 'meadow',
    difficulty: 'medium',
    xp: 300,
    shards: 30,
  },
  {
    challenge: { id: 'ch-onelife', name: 'Glass Stash', desc: 'One life. A single star through and it is over.', lives: 1, lastRound: 25 },
    mapId: 'autumn',
    difficulty: 'easy',
    xp: 350,
    shards: 35,
  },
  {
    challenge: { id: 'ch-magic', name: 'Pure Magic', desc: 'Only Magic bandits and no hero.', allowed: ['ember', 'zap', 'thorn'], noHero: true, lastRound: 30 },
    mapId: 'caverns',
    difficulty: 'medium',
    xp: 400,
    shards: 40,
  },
  {
    challenge: { id: 'ch-smallgang', name: 'Four Friends', desc: 'At most four bandits on the field.', maxTowers: 4, lastRound: 30 },
    mapId: 'crossing',
    difficulty: 'medium',
    xp: 400,
    shards: 40,
  },
  {
    challenge: { id: 'ch-pennies', name: 'Penny Pincher', desc: 'Little money and no upgrade above tier 3.', cash: 350, maxTier: 3, lastRound: 30 },
    mapId: 'magma',
    difficulty: 'medium',
    xp: 450,
    shards: 45,
  },
  {
    challenge: {
      id: 'ch-mirror',
      name: 'Through the Looking Glass',
      desc: 'The tunnels flipped around, and no support bandits.',
      allowed: ['spike', 'boomer', 'frost', 'hoot', 'ember', 'zap', 'buzz', 'goo', 'thorn'],
      lastRound: 40,
    },
    mapId: 'tunnels',
    difficulty: 'hard',
    mirror: true,
    xp: 600,
    shards: 60,
  },
];

export const CHALLENGE_BY_ID: Record<string, FixedChallenge> = Object.fromEntries(CHALLENGES.map((c) => [c.challenge.id, c]));

/** The rules of a challenge as short lines for the UI (English keys, translated by the caller). */
export function ruleLines(c: ChallengeDef): { key: string; n?: number }[] {
  const out: { key: string; n?: number }[] = [];
  if (c.lastRound) out.push({ key: 'Survive to round {n}', n: c.lastRound });
  if (c.lives !== undefined) out.push({ key: c.lives === 1 ? 'Only 1 life' : '{n} lives', n: c.lives });
  if (c.cash !== undefined) out.push({ key: 'Starting cash {n}', n: c.cash });
  if (c.maxTowers !== undefined) out.push({ key: 'At most {n} bandits', n: c.maxTowers });
  if (c.maxTier !== undefined) out.push({ key: 'Upgrades up to tier {n}', n: c.maxTier });
  if (c.noHero) out.push({ key: 'No hero' });
  if (c.bossRush) out.push({ key: 'Only bosses' });
  return out;
}
