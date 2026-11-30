/**
 * Star loot (Sternenbeute): shattered stars drop star shards, and shards buy looks for the bandits:
 * a coat (the whole raccoon recoloured as a material), an aura (a glow with things orbiting behind it) and
 * a throw trail (particles behind its shots). Looks only, never power. A look is bought once and
 * can then be worn by any bandit type; every type keeps its own outfit.
 */
import type { TowerId } from './towerTypes';
import type { GloopId } from './gloops';

export type CosmeticSlot = 'skin' | 'aura' | 'trail';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface CosmeticDef {
  id: string;
  slot: CosmeticSlot;
  name: string;
  desc: string;
  rarity: Rarity;
  price: number;
  /** main colour (swatches, previews, particles) */
  color: string;
  /** second colour for gradients */
  color2: string;
  /** only earned from this weekly event (see events.ts), never sold */
  event?: string;
}

export const COSMETICS: CosmeticDef[] = [
  // coats
  { id: 'candy', slot: 'skin', name: 'Sugar Glaze', desc: 'Pink candy glaze from ears to toes.', rarity: 'rare', price: 180, color: '#ff8fd0', color2: '#ffd6ef' },
  { id: 'neon', slot: 'skin', name: 'Neon Night', desc: 'Glows like a city at midnight.', rarity: 'rare', price: 200, color: '#e040ff', color2: '#7bdff2' },
  { id: 'frost', slot: 'skin', name: 'Ice Crystal', desc: 'Carved from glacier ice.', rarity: 'epic', price: 320, color: '#9be7ff', color2: '#e8fbff' },
  { id: 'lava', slot: 'skin', name: 'Lava Glow', desc: 'Molten rock with a fiery heart.', rarity: 'epic', price: 320, color: '#ff6a1f', color2: '#ffd166' },
  { id: 'shadow', slot: 'skin', name: 'Shadow Bandit', desc: 'Darker than a new moon.', rarity: 'epic', price: 350, color: '#4b3a78', color2: '#9b8cff' },
  { id: 'gold', slot: 'skin', name: 'Golden Statue', desc: 'Solid gold. The stars will be jealous.', rarity: 'legendary', price: 600, color: '#ffc531', color2: '#fff3a8' },
  // auras (float behind the bandit, never a platform under it)
  { id: 'blossom', slot: 'aura', name: 'Petal Aura', desc: 'Petals swirl around it.', rarity: 'common', price: 80, color: '#ff9ecb', color2: '#fff0f6' },
  { id: 'starring', slot: 'aura', name: 'Star Halo', desc: 'Little stars orbit around it.', rarity: 'rare', price: 140, color: '#ffe066', color2: '#fff8d6' },
  { id: 'frostmist', slot: 'aura', name: 'Frost Mist', desc: 'A cold mist with drifting snowflakes.', rarity: 'rare', price: 140, color: '#9be7ff', color2: '#ffffff' },
  { id: 'flames', slot: 'aura', name: 'Flame Aura', desc: 'Dancing flames rise behind it.', rarity: 'rare', price: 160, color: '#ff7a2f', color2: '#ffd166' },
  { id: 'goldring', slot: 'aura', name: 'Golden Halo', desc: 'A glowing golden halo behind it.', rarity: 'epic', price: 260, color: '#ffc531', color2: '#fff3a8' },
  { id: 'rainbow', slot: 'aura', name: 'Rainbow Halo', desc: 'A shimmering halo in every colour.', rarity: 'legendary', price: 450, color: '#ff5fb7', color2: '#3fb2ff' },
  // throw trails
  { id: 'stardust', slot: 'trail', name: 'Stardust', desc: 'Shots leave a trail of tiny stars.', rarity: 'common', price: 60, color: '#fff3a8', color2: '#ffe066' },
  { id: 'bubbles', slot: 'trail', name: 'Soap Bubbles', desc: 'Shots leave floating bubbles.', rarity: 'common', price: 60, color: '#bfefff', color2: '#ffffff' },
  { id: 'sparks', slot: 'trail', name: 'Spark Tail', desc: 'Shots spray hot sparks.', rarity: 'common', price: 90, color: '#ffb347', color2: '#ff7a2f' },
  { id: 'snow', slot: 'trail', name: 'Snow Flurry', desc: 'Shots leave a flurry of snowflakes.', rarity: 'rare', price: 130, color: '#e8fbff', color2: '#9be7ff' },
  { id: 'confetti', slot: 'trail', name: 'Party Confetti', desc: 'Every shot is a celebration.', rarity: 'rare', price: 160, color: '#ff4d6d', color2: '#4cc9ff' },
  { id: 'comet', slot: 'trail', name: 'Comet Tail', desc: 'Shots glow with a bright comet tail.', rarity: 'epic', price: 280, color: '#c77dff', color2: '#7bdff2' },
  // weekly event exclusives (earned, never sold)
  { id: 'coinring', slot: 'aura', name: 'Coin Circle', desc: 'Gold coins dance around it.', rarity: 'legendary', price: 0, color: '#ffc531', color2: '#fff3a8', event: 'goldrush' },
  { id: 'aurora', slot: 'aura', name: 'Northern Lights', desc: 'A shimmering aurora behind it.', rarity: 'legendary', price: 0, color: '#6ff0d0', color2: '#b07cff', event: 'frostnight' },
  { id: 'galaxy', slot: 'aura', name: 'Galaxy Swirl', desc: 'A tiny galaxy spins behind it.', rarity: 'legendary', price: 0, color: '#ff5fb7', color2: '#7b8cff', event: 'giants' },
  { id: 'meteor', slot: 'trail', name: 'Meteor Fire', desc: 'Shots burn like a falling meteor.', rarity: 'legendary', price: 0, color: '#ff7a2f', color2: '#ffe066', event: 'comets' },
  { id: 'lightning', slot: 'trail', name: 'Lightning Trail', desc: 'Shots crackle with lightning.', rarity: 'legendary', price: 0, color: '#7fe4ff', color2: '#ffffff', event: 'turbo' },
  { id: 'crystals', slot: 'trail', name: 'Crystal Trail', desc: 'Shots leave sparkling star crystals.', rarity: 'legendary', price: 0, color: '#c77dff', color2: '#f2d9ff', event: 'shardstorm' },
];

export const COSMETIC_BY_ID: Record<string, CosmeticDef> = Object.fromEntries(COSMETICS.map((c) => [c.id, c]));

export const SLOTS: CosmeticSlot[] = ['skin', 'aura', 'trail'];

export const RARITY_COLOR: Record<Rarity, string> = { common: '#9ad46b', rare: '#3fb2ff', epic: '#c77dff', legendary: '#ffc531' };

/** What one bandit type wears (empty = the plain look). */
export type Outfit = Partial<Record<CosmeticSlot, string>>;

export interface CosmeticsState {
  shards: number;
  owned: string[];
  outfits: Partial<Record<TowerId, Outfit>>;
}

export const defaultCosmetics = (): CosmeticsState => ({ shards: 0, owned: [], outfits: {} });

/** Old saves wore pedestals; the same looks are auras now. Unknown ids are dropped. */
export function migrateCosmetics(s: CosmeticsState): CosmeticsState {
  s.owned = (s.owned ?? []).filter((id) => COSMETIC_BY_ID[id]);
  for (const o of Object.values(s.outfits ?? {}) as Record<string, string>[]) {
    if (!o) continue;
    if (o.pedestal) {
      if (!o.aura) o.aura = o.pedestal;
      delete o.pedestal;
    }
    for (const k of Object.keys(o)) if (!COSMETIC_BY_ID[o[k]] || COSMETIC_BY_ID[o[k]].slot !== k) delete o[k];
  }
  return s;
}

/** Buys `id` if affordable and not owned yet. */
export function buyCosmetic(s: CosmeticsState, id: string): boolean {
  const c = COSMETIC_BY_ID[id];
  if (!c || c.event || s.owned.includes(id) || s.shards < c.price) return false;
  s.shards -= c.price;
  s.owned.push(id);
  return true;
}

/** Gives an event look (no shards). Returns true when it was new. */
export function grantCosmetic(s: CosmeticsState, id: string): boolean {
  if (!COSMETIC_BY_ID[id] || s.owned.includes(id)) return false;
  s.owned.push(id);
  return true;
}

/** shards the Wonder Star gives instead when every look is owned already */
export const WONDER_SHARDS = 300;

/**
 * The Wonder Star's free look: a random one not owned yet (event exclusives included), granted at
 * once. Null when everything is owned (then it adds WONDER_SHARDS instead).
 */
export function grantWonderLook(s: CosmeticsState, rnd: () => number = Math.random): CosmeticDef | null {
  const left = COSMETICS.filter((c) => !s.owned.includes(c.id));
  if (!left.length) {
    s.shards += WONDER_SHARDS;
    return null;
  }
  const c = left[Math.floor(rnd() * left.length) % left.length];
  s.owned.push(c.id);
  return c;
}

/** Puts `id` on bandit type `tower` (or takes the slot off with id null). Only owned looks. */
export function equipCosmetic(s: CosmeticsState, tower: TowerId, slot: CosmeticSlot, id: string | null): boolean {
  if (id && (!s.owned.includes(id) || COSMETIC_BY_ID[id]?.slot !== slot)) return false;
  const o = (s.outfits[tower] ??= {});
  if (id) o[slot] = id;
  else delete o[slot];
  return true;
}

// ------------------------------------------------------------------------------------------------
// Shard drops
// ------------------------------------------------------------------------------------------------

/** Shards a shattered boss drops. */
export const BOSS_SHARDS: Partial<Record<GloopId, number>> = { moab: 2, bfb: 4, ddt: 5, zomg: 8, bad: 20 };
/** a Lucky Star drops this many */
export const GOLDEN_SHARDS = 3;
/** one shard per this many shattered layers */
export const POPS_PER_SHARD = 250;
/** shards for a victory, before the difficulty multiplier */
export const WIN_SHARDS = 25;
