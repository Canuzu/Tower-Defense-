/**
 * Profile looks: the player's avatar, the frame around it and a title under the name. Avatars are
 * the bandits, heroes and stars the player has met; frames and titles are earned by playing (player
 * level, wins, bosses, campaign stars, ...) or bought with star shards. Looks only, never power.
 */
import { TOWER_ORDER, TOWERS } from './towers';
import { HERO_ORDER, HEROES } from './heroes';
import type { GloopId } from './gloops';

export interface ProfileLook {
  /** 't:<tower>', 'h:<hero>' or 's:<star>' */
  avatar: string;
  frame: string;
  title: string;
  /** shown on the profile card (empty: "Bandit") */
  name: string;
  /** frames bought with shards */
  frames: string[];
  /** Wonder Stars shattered (a title) */
  wonders: number;
}

export const defaultLook = (): ProfileLook => ({ avatar: 't:spike', frame: 'wood', title: 'rookie', name: '', frames: [], wonders: 0 });

/** What a look needs; `stat` reads a number from the player's progress (see LookCtx). */
export type LookReq =
  | { kind: 'free' }
  | { kind: 'level'; n: number }
  | { kind: 'shards'; price: number }
  | { kind: 'stat'; stat: keyof LookStats; n: number };

export interface LookStats {
  wins: number;
  pops: number;
  bosses: number;
  golden: number;
  bestRound: number;
  stars: number;
  achievements: number;
  looks: number;
  wonders: number;
  games: number;
}

export interface LookCtx {
  level: number;
  stats: LookStats;
  seenBosses: readonly string[];
  framesOwned: readonly string[];
}

export interface FrameDef {
  id: string;
  name: string;
  /** css colours for the ring: main, light, dark */
  c: [string, string, string];
  /** css effect class (animated frames) */
  fx?: 'shine' | 'flame' | 'frost' | 'rainbow' | 'galaxy' | 'pulse';
  req: LookReq;
}

export const FRAMES: FrameDef[] = [
  { id: 'wood', name: 'Wooden Frame', c: ['#b9772f', '#e8b06a', '#6b3f14'], req: { kind: 'free' } },
  { id: 'stone', name: 'Stone Frame', c: ['#8d8a9a', '#c9c6d6', '#4a4858'], req: { kind: 'level', n: 3 } },
  { id: 'leaf', name: 'Leaf Frame', c: ['#4cb84a', '#a8ec7a', '#1f5a20'], req: { kind: 'stat', stat: 'wins', n: 3 } },
  { id: 'silver', name: 'Silver Frame', c: ['#b8c4d6', '#ffffff', '#5a6478'], fx: 'shine', req: { kind: 'level', n: 8 } },
  { id: 'candyframe', name: 'Candy Frame', c: ['#ff7ac8', '#ffd6ef', '#a0306a'], req: { kind: 'shards', price: 200 } },
  { id: 'ice', name: 'Ice Frame', c: ['#7fdcff', '#e8fbff', '#2a6a98'], fx: 'frost', req: { kind: 'shards', price: 260 } },
  { id: 'gold', name: 'Gold Frame', c: ['#ffc531', '#fff3a8', '#9a6200'], fx: 'shine', req: { kind: 'level', n: 15 } },
  { id: 'flame', name: 'Flame Frame', c: ['#ff6a1f', '#ffd166', '#8a1f00'], fx: 'flame', req: { kind: 'stat', stat: 'bosses', n: 25 } },
  { id: 'neonframe', name: 'Neon Frame', c: ['#e040ff', '#7bdff2', '#3a0a60'], fx: 'pulse', req: { kind: 'shards', price: 400 } },
  { id: 'emeraldframe', name: 'Emerald Frame', c: ['#12b05a', '#b8ffd6', '#0a4a26'], fx: 'shine', req: { kind: 'stat', stat: 'stars', n: 30 } },
  { id: 'diamond', name: 'Diamond Frame', c: ['#9be7ff', '#ffffff', '#4a7ab0'], fx: 'shine', req: { kind: 'level', n: 25 } },
  { id: 'crown', name: 'Royal Frame', c: ['#a4161a', '#ffd23c', '#4a0006'], fx: 'shine', req: { kind: 'stat', stat: 'achievements', n: 20 } },
  { id: 'rainbowframe', name: 'Rainbow Frame', c: ['#ff5fb7', '#3fb2ff', '#5a1a8a'], fx: 'rainbow', req: { kind: 'shards', price: 800 } },
  { id: 'galaxyframe', name: 'Galaxy Frame', c: ['#6a3bff', '#ff6ad5', '#140a40'], fx: 'galaxy', req: { kind: 'stat', stat: 'stars', n: 72 } },
  { id: 'wonderframe', name: 'Wonder Frame', c: ['#ffe066', '#ffffff', '#7a3bff'], fx: 'rainbow', req: { kind: 'stat', stat: 'wonders', n: 1 } },
];

export interface TitleDef {
  id: string;
  name: string;
  req: LookReq;
}

export const TITLES: TitleDef[] = [
  { id: 'rookie', name: 'Rookie Bandit', req: { kind: 'free' } },
  { id: 'sneaky', name: 'Sneaky Paws', req: { kind: 'stat', stat: 'games', n: 5 } },
  { id: 'hunter', name: 'Star Hunter', req: { kind: 'stat', stat: 'pops', n: 10000 } },
  { id: 'shredder', name: 'Star Shredder', req: { kind: 'stat', stat: 'pops', n: 250000 } },
  { id: 'lucky', name: 'Lucky Paw', req: { kind: 'stat', stat: 'golden', n: 10 } },
  { id: 'breaker', name: 'Boss Breaker', req: { kind: 'stat', stat: 'bosses', n: 25 } },
  { id: 'comet', name: 'Comet Crusher', req: { kind: 'stat', stat: 'bosses', n: 150 } },
  { id: 'champ', name: 'Champion', req: { kind: 'stat', stat: 'wins', n: 10 } },
  { id: 'legend', name: 'Living Legend', req: { kind: 'stat', stat: 'wins', n: 50 } },
  { id: 'survivor', name: 'Survivor', req: { kind: 'stat', stat: 'bestRound', n: 60 } },
  { id: 'endless', name: 'Endless Night', req: { kind: 'stat', stat: 'bestRound', n: 120 } },
  { id: 'storyteller', name: 'Storyteller', req: { kind: 'stat', stat: 'stars', n: 36 } },
  { id: 'collector', name: 'Collector', req: { kind: 'stat', stat: 'looks', n: 15 } },
  { id: 'fashion', name: 'Fashion Icon', req: { kind: 'stat', stat: 'looks', n: 40 } },
  { id: 'trophy', name: 'Trophy Hunter', req: { kind: 'stat', stat: 'achievements', n: 15 } },
  { id: 'master', name: 'Master Bandit', req: { kind: 'level', n: 30 } },
  { id: 'wonder', name: 'Wonder Finder', req: { kind: 'stat', stat: 'wonders', n: 1 } },
];

export interface AvatarDef {
  id: string;
  kind: 'tower' | 'hero' | 'star';
  ref: string;
  name: string;
  req: LookReq | { kind: 'boss'; boss: GloopId };
}

const STAR_AVATARS: { id: GloopId; req: AvatarDef['req'] }[] = [
  { id: 'red', req: { kind: 'free' } },
  { id: 'blue', req: { kind: 'free' } },
  { id: 'rainbow', req: { kind: 'level', n: 6 } },
  { id: 'ceramic', req: { kind: 'level', n: 10 } },
  { id: 'golden', req: { kind: 'stat', stat: 'golden', n: 1 } },
  { id: 'moab', req: { kind: 'boss', boss: 'moab' } },
  { id: 'bfb', req: { kind: 'boss', boss: 'bfb' } },
  { id: 'zomg', req: { kind: 'boss', boss: 'zomg' } },
  { id: 'ddt', req: { kind: 'boss', boss: 'ddt' } },
  { id: 'bad', req: { kind: 'boss', boss: 'bad' } },
];

export const AVATARS: AvatarDef[] = [
  ...TOWER_ORDER.map((id): AvatarDef => ({ id: 't:' + id, kind: 'tower', ref: id, name: TOWERS[id].name, req: TOWERS[id].unlock > 1 ? { kind: 'level', n: TOWERS[id].unlock } : { kind: 'free' } })),
  ...HERO_ORDER.map((id): AvatarDef => ({ id: 'h:' + id, kind: 'hero', ref: id, name: HEROES[id].name, req: HEROES[id].unlock > 1 ? { kind: 'level', n: HEROES[id].unlock } : { kind: 'free' } })),
  ...STAR_AVATARS.map((s): AvatarDef => ({ id: 's:' + s.id, kind: 'star', ref: s.id, name: 'Star', req: s.req })),
];

export const FRAME_BY_ID: Record<string, FrameDef> = Object.fromEntries(FRAMES.map((f) => [f.id, f]));
export const TITLE_BY_ID: Record<string, TitleDef> = Object.fromEntries(TITLES.map((f) => [f.id, f]));
export const AVATAR_BY_ID: Record<string, AvatarDef> = Object.fromEntries(AVATARS.map((f) => [f.id, f]));

/** Is this look open? Shard frames count as open once bought. */
export function lookOpen(req: AvatarDef['req'], ctx: LookCtx, id = ''): boolean {
  switch (req.kind) {
    case 'free':
      return true;
    case 'level':
      return ctx.level >= req.n;
    case 'shards':
      return ctx.framesOwned.includes(id);
    case 'stat':
      return ctx.stats[req.stat] >= req.n;
    case 'boss':
      return ctx.seenBosses.includes(req.boss);
  }
}

/** Progress towards a look (0..1) for the locked cards' bars; shard frames report 0. */
export function lookProgress(req: AvatarDef['req'], ctx: LookCtx): number {
  if (req.kind === 'level') return Math.min(1, ctx.level / req.n);
  if (req.kind === 'stat') return Math.min(1, ctx.stats[req.stat] / req.n);
  return 0;
}

/** Buys a shard frame. Returns the shards left, or null when it can't be bought. */
export function buyFrame(look: ProfileLook, id: string, shards: number): number | null {
  const f = FRAME_BY_ID[id];
  if (!f || f.req.kind !== 'shards' || look.frames.includes(id) || shards < f.req.price) return null;
  look.frames.push(id);
  return shards - f.req.price;
}

/** Repairs a saved look: unknown ids fall back to the defaults. */
export function sanitizeLook(l: Partial<ProfileLook> | undefined): ProfileLook {
  const d = defaultLook();
  const out = { ...d, ...(l ?? {}) };
  if (!AVATAR_BY_ID[out.avatar]) out.avatar = d.avatar;
  if (!FRAME_BY_ID[out.frame]) out.frame = d.frame;
  if (!TITLE_BY_ID[out.title]) out.title = d.title;
  out.frames = (out.frames ?? []).filter((id) => FRAME_BY_ID[id]);
  out.name = String(out.name ?? '').slice(0, 16);
  out.wonders = Math.max(0, out.wonders | 0);
  return out;
}
