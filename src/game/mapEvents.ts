/**
 * Living maps: every map has its own event that changes the fight for a few seconds. It fires on
 * every 5th round, is announced at the round start (zone outlined) and starts EVENT_DELAY seconds
 * later. Some events help (mud, crystals, lava, ice, flood), one is a challenge (sugar rush).
 * Zones are circles in world space: a star counts as "in the zone" while its position is inside.
 */
export type MapEventKind = 'slow' | 'fast' | 'burn' | 'freeze' | 'push' | 'rally';

export interface MapEventZone {
  x: number;
  y: number;
  r: number;
}

export interface MapEventDef {
  id: string;
  name: string;
  desc: string;
  kind: MapEventKind;
  zones: MapEventZone[];
  /** seconds the effect lasts once it starts */
  duration: number;
  /** slow / fast: speed multiplier; rally: attack-speed multiplier */
  mul?: number;
  /** burn: damage per second (grows with the round, see burnDps) */
  dps?: number;
  /** freeze: seconds frozen; push: track distance pushed back */
  amount?: number;
  /** zone colour (the renderer tints the track / ground with it) */
  color: string;
  /** helps the player (true) or a challenge (false) */
  good: boolean;
}

/** seconds between the round start (announcement) and the effect */
export const EVENT_DELAY = 2.5;
/** event rounds: every EVENT_EVERY-th round */
export const EVENT_EVERY = 5;

export const MAP_EVENTS: Record<string, MapEventDef> = {
  meadow: {
    id: 'rain',
    name: 'Summer Rain',
    desc: 'The pond overflows: stars wade through mud and slow down.',
    kind: 'slow',
    zones: [{ x: 320, y: 405, r: 150 }],
    duration: 14,
    mul: 0.5,
    color: '#5b3413',
    good: true,
  },
  caverns: {
    id: 'resonance',
    name: 'Crystal Resonance',
    desc: 'The big crystal hums: bandits in its glow attack 35% faster.',
    kind: 'rally',
    zones: [{ x: 1030, y: 400, r: 230 }],
    duration: 15,
    mul: 1.35,
    color: '#c77dff',
    good: true,
  },
  fjord: {
    id: 'icebreak',
    name: 'Cracking Ice',
    desc: 'The lake cracks open: stars passing the ice freeze solid for a moment.',
    kind: 'freeze',
    zones: [{ x: 533, y: 398, r: 225 }],
    duration: 14,
    amount: 1.2,
    color: '#9be7ff',
    good: true,
  },
  forge: {
    id: 'eruption',
    name: 'Lava Eruption',
    desc: 'Molten metal splashes onto the track and scorches every star that crosses it.',
    kind: 'burn',
    zones: [{ x: 1060, y: 640, r: 150 }],
    duration: 13,
    dps: 2,
    color: '#ff6a1f',
    good: true,
  },
  candy: {
    id: 'sugarrush',
    name: 'Sugar Rush',
    desc: 'Spilled candy! Stars on the bottom lane race 45% faster. Be ready.',
    kind: 'fast',
    zones: [{ x: 800, y: 690, r: 200 }],
    duration: 12,
    mul: 1.45,
    color: '#ff5fb7',
    good: false,
  },
  rivers: {
    id: 'flood',
    name: 'Flood Wave',
    desc: 'The creeks surge over the tracks and wash stars back.',
    kind: 'push',
    zones: [
      { x: 800, y: 285, r: 190 },
      { x: 800, y: 615, r: 190 },
    ],
    duration: 12,
    amount: 150,
    color: '#3fb2ff',
    good: true,
  },
  autumn: {
    id: 'leaves',
    name: 'Leaf Pile',
    desc: 'The wind heaps leaves on the bottom bend: stars wade through and slow down.',
    kind: 'slow',
    zones: [{ x: 893, y: 730, r: 200 }],
    duration: 13,
    mul: 0.55,
    color: '#d9822b',
    good: true,
  },
  tunnels: {
    id: 'cavein',
    name: 'Cave-In',
    desc: 'Rocks rumble down onto the last tunnel and knock stars back.',
    kind: 'push',
    zones: [{ x: 1120, y: 450, r: 170 }],
    duration: 12,
    amount: 170,
    color: '#9b8cff',
    good: true,
  },
  drift: {
    id: 'blizzard',
    name: 'Blizzard',
    desc: 'An icy gust sweeps the top road: stars there freeze solid for a moment.',
    kind: 'freeze',
    zones: [{ x: 800, y: 230, r: 230 }],
    duration: 14,
    amount: 1.2,
    color: '#bfe8ff',
    good: true,
  },
  crossing: {
    id: 'fireflies',
    name: 'Firefly Dance',
    desc: 'Fireflies swarm the crossing: bandits in their glow attack 30% faster.',
    kind: 'rally',
    zones: [{ x: 800, y: 450, r: 220 }],
    duration: 15,
    mul: 1.3,
    color: '#c6ff6b',
    good: true,
  },
  spiral: {
    id: 'caramel',
    name: 'Caramel Flood',
    desc: 'Warm caramel floods the inner lane: stars get stuck and slow down.',
    kind: 'slow',
    zones: [{ x: 760, y: 625, r: 210 }],
    duration: 12,
    mul: 0.5,
    color: '#c98a3d',
    good: true,
  },
  magma: {
    id: 'surge',
    name: 'Magma Surge',
    desc: 'The pools overflow at the junction: a sea of stars, but one that burns.',
    kind: 'burn',
    zones: [{ x: 890, y: 450, r: 190 }],
    duration: 13,
    dps: 2,
    color: '#ff6a1f',
    good: true,
  },
};

/** The map's event fires this round (rounds count from 1). */
export function isEventRound(round: number): boolean {
  return round >= EVENT_EVERY && round % EVENT_EVERY === 0;
}

/** Burn damage per second: grows with the round so it stays noticeable late. */
export function burnDps(def: MapEventDef, round: number): number {
  return (def.dps ?? 2) + round * 0.3;
}

export function inZones(zones: readonly MapEventZone[], x: number, y: number): boolean {
  for (const z of zones) {
    const dx = x - z.x;
    const dy = y - z.y;
    if (dx * dx + dy * dy <= z.r * z.r) return true;
  }
  return false;
}

/** The event with its zones flipped left to right (mirror maps). */
export function mirrorEvent(def: MapEventDef): MapEventDef {
  return { ...def, zones: def.zones.map((z) => ({ ...z, x: 1600 - z.x })) };
}
