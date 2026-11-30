/**
 * Weekly events: every calendar week (Monday to Sunday) brings one of six events, the same for every
 * player. An event has its own game (a map with a twist, see GameMods) and three goals for the week:
 * winning the event game plus two goals counted over every game played that week (stars shattered,
 * bosses, Lucky Stars, wins). Each goal pays star shards; all three earn the event's exclusive look,
 * which can't be bought in the Star Loot shop.
 */
import type { ChallengeDef, GameMods } from './Game';
import type { Difficulty } from './types';

export type GoalKind = 'event' | 'pops' | 'bosses' | 'golden' | 'wins';

export interface EventGoal {
  kind: GoalKind;
  n: number;
  shards: number;
}

export interface WeeklyEvent {
  id: string;
  name: string;
  desc: string;
  mapId: string;
  difficulty: Difficulty;
  lastRound: number;
  mods: GameMods;
  goals: EventGoal[];
  /** exclusive cosmetic (see cosmetics.ts, `event` field) */
  reward: string;
  /** accent colour of the event card */
  color: string;
}

export const EVENTS: WeeklyEvent[] = [
  {
    id: 'goldrush',
    name: 'Gold Rush',
    desc: 'Lucky Stars in almost every round. Catch them for bonus cash!',
    mapId: 'meadow',
    difficulty: 'medium',
    lastRound: 40,
    mods: { golden: 0.9 },
    goals: [
      { kind: 'event', n: 1, shards: 40 },
      { kind: 'golden', n: 15, shards: 30 },
      { kind: 'pops', n: 20000, shards: 30 },
    ],
    reward: 'coinring',
    color: '#ffc531',
  },
  {
    id: 'comets',
    name: 'Comet Week',
    desc: 'From round 10, every fifth round brings an extra comet.',
    mapId: 'caverns',
    difficulty: 'medium',
    lastRound: 45,
    mods: { comets: true },
    goals: [
      { kind: 'event', n: 1, shards: 40 },
      { kind: 'bosses', n: 20, shards: 30 },
      { kind: 'wins', n: 3, shards: 30 },
    ],
    reward: 'meteor',
    color: '#ff7a2f',
  },
  {
    id: 'frostnight',
    name: 'Frost Night',
    desc: 'The cold makes the stars sluggish, but it also freezes the cash.',
    mapId: 'fjord',
    difficulty: 'hard',
    lastRound: 45,
    mods: { speed: 0.85, cash: 0.85 },
    goals: [
      { kind: 'event', n: 1, shards: 40 },
      { kind: 'pops', n: 30000, shards: 30 },
      { kind: 'wins', n: 2, shards: 30 },
    ],
    reward: 'aurora',
    color: '#6ff0d0',
  },
  {
    id: 'turbo',
    name: 'Turbo Week',
    desc: 'Stars race 25% faster, every shattered star pays 30% more.',
    mapId: 'rivers',
    difficulty: 'medium',
    lastRound: 40,
    mods: { speed: 1.25, cash: 1.3 },
    goals: [
      { kind: 'event', n: 1, shards: 40 },
      { kind: 'pops', n: 25000, shards: 30 },
      { kind: 'bosses', n: 10, shards: 30 },
    ],
    reward: 'lightning',
    color: '#4cc9ff',
  },
  {
    id: 'shardstorm',
    name: 'Shard Storm',
    desc: 'Every star drops twice the shards.',
    mapId: 'candy',
    difficulty: 'medium',
    lastRound: 40,
    mods: { shards: 2 },
    goals: [
      { kind: 'event', n: 1, shards: 40 },
      { kind: 'golden', n: 10, shards: 30 },
      { kind: 'pops', n: 25000, shards: 30 },
    ],
    reward: 'crystals',
    color: '#c77dff',
  },
  {
    id: 'giants',
    name: 'Giant Week',
    desc: 'Bosses have 30% more health, but every star pays 25% more.',
    mapId: 'magma',
    difficulty: 'hard',
    lastRound: 60,
    mods: { bossHp: 1.3, cash: 1.25 },
    goals: [
      { kind: 'event', n: 1, shards: 40 },
      { kind: 'bosses', n: 15, shards: 30 },
      { kind: 'wins', n: 3, shards: 30 },
    ],
    reward: 'galaxy',
    color: '#ff5fb7',
  },
];

export const EVENT_BY_ID: Record<string, WeeklyEvent> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

const DAY = 86400000;

/** Monday 00:00 (local time) of the week containing `d`. */
export function weekStart(d = new Date()): Date {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  return s;
}

/** Week key 'YYYY-MM-DD' of the Monday that starts it. */
export function weekKey(d = new Date()): string {
  const s = weekStart(d);
  return `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, '0')}-${String(s.getDate()).padStart(2, '0')}`;
}

/** Milliseconds until the current week's event ends (next Monday 00:00). */
export function msLeft(d = new Date()): number {
  const s = weekStart(d);
  const end = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 7);
  return end.getTime() - d.getTime();
}

/** The event of a week: they take turns, the same for everyone. */
export function eventFor(key: string): WeeklyEvent {
  const [y, m, d] = key.split('-').map(Number);
  const weeks = Math.round(Date.UTC(y, m - 1, d) / (7 * DAY));
  return EVENTS[((weeks % EVENTS.length) + EVENTS.length) % EVENTS.length];
}

export function eventChallenge(ev: WeeklyEvent, key: string): ChallengeDef {
  return { id: 'event-' + ev.id + '-' + key, name: ev.name, desc: ev.desc, lastRound: ev.lastRound, mods: ev.mods };
}

/** Lifetime counters the week goals are measured against. */
export interface EventCounters {
  pops: number;
  bosses: number;
  golden: number;
  wins: number;
}

/** One week's progress, kept in the profile. */
export interface EventState {
  week: string;
  /** lifetime counters when the week started (progress = now - base) */
  base: EventCounters;
  eventWon: boolean;
  /** goal indexes already paid out */
  claimed: number[];
}

/** The state for this week: a new week starts from the current counters. */
export function currentEventState(prev: EventState | null | undefined, now: EventCounters, key = weekKey()): EventState {
  if (prev && prev.week === key) return prev;
  return { week: key, base: { ...now }, eventWon: false, claimed: [] };
}

export function goalProgress(g: EventGoal, s: EventState, now: EventCounters): number {
  if (g.kind === 'event') return s.eventWon ? 1 : 0;
  return Math.max(0, now[g.kind] - s.base[g.kind]);
}

export const goalDone = (g: EventGoal, s: EventState, now: EventCounters) => goalProgress(g, s, now) >= g.n;

/** Goals finished but not paid out yet. */
export function claimable(ev: WeeklyEvent, s: EventState, now: EventCounters): number[] {
  return ev.goals.map((g, i) => (goalDone(g, s, now) && !s.claimed.includes(i) ? i : -1)).filter((i) => i >= 0);
}

/** Text key of a goal for the UI. */
export function goalLabel(g: EventGoal): string {
  switch (g.kind) {
    case 'event':
      return 'Win the event game';
    case 'pops':
      return 'Shatter {n} stars';
    case 'bosses':
      return 'Defeat {n} bosses';
    case 'golden':
      return 'Catch {n} Lucky Stars';
    case 'wins':
      return 'Win {n} games';
  }
}
