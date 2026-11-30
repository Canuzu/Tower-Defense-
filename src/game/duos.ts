/**
 * Bond finale: when both bandits of a Bond pair (see synergy.ts) reach tier 5 on any path, the pair
 * unlocks a shared Duo move. Every Bond has its own move, fired from the ability dock; it plays a
 * linked animation between the two bandits before the effect lands. Duo moves recharge like
 * abilities (only while stars are coming) and get stronger with the round, so they stay relevant
 * in freeplay.
 */
import type { Tower } from './Tower';

export interface DuoDef {
  /** the Bond (synergy id) this move belongs to */
  id: string;
  name: string;
  desc: string;
  icon: string;
  cooldown: number;
  /** numbers interpreted by Game.useDuo; damage values are scaled by duoPower(round) */
  params: Record<string, number>;
}

/** seconds the pair charges up (linked animation) before a Duo move lands */
export const DUO_WINDUP = 0.6;

export const DUOS: Record<string, DuoDef> = {
  spotter: { id: 'spotter', name: 'Bullseye Volley', icon: '🎯', desc: '12 perfect shots at the strongest stars.', cooldown: 70, params: { shots: 12, damage: 450 } },
  shatter: { id: 'shatter', name: 'Glacier Bomb', icon: '🧊', desc: 'Freezes the biggest crowd solid, then blows it apart.', cooldown: 70, params: { radius: 230, damage: 500, freeze: 3 } },
  thermal: { id: 'thermal', name: 'Steam Burst', icon: '♨️', desc: 'Scalding steam: every star takes damage and +3 damage from all hits for 8s.', cooldown: 75, params: { damage: 150, vuln: 3, duration: 8 } },
  plasma: { id: 'plasma', name: 'Plasma Storm', icon: '🟣', desc: 'Plasma bolts rain on the track for 5 seconds.', cooldown: 75, params: { duration: 5, damage: 70, perTick: 8 } },
  pollination: { id: 'pollination', name: 'Golden Harvest', icon: '🍯', desc: 'A big pile of coins and every bandit attacks 50% faster for 8s.', cooldown: 80, params: { cash: 2000, perRound: 40, mul: 1.5, duration: 8 } },
  stingquill: { id: 'stingquill', name: 'Quill Rain', icon: '🪶', desc: '200 quills shower the track over 4 seconds.', cooldown: 70, params: { count: 200, damage: 22, pierce: 6, duration: 4 } },
  napalm: { id: 'napalm', name: 'Firewall', icon: '🧨', desc: 'Every star is blasted and set ablaze for 8s.', cooldown: 75, params: { damage: 300, burn: 60, duration: 8 } },
  lightningrod: { id: 'lightningrod', name: 'Thunder Chain', icon: '🌩️', desc: 'Lightning strikes the 8 strongest stars and stuns them.', cooldown: 70, params: { targets: 8, damage: 1200, stun: 1 } },
  superconductor: { id: 'superconductor', name: 'Stasis Field', icon: '🔷', desc: 'Every star stops in its tracks for 4s and takes +2 damage from all hits.', cooldown: 80, params: { duration: 4, bossMul: 0.5 } },
  harvestguard: { id: 'harvestguard', name: 'Bandit Ambush', icon: '🥷', desc: 'Stars are thrown back along the track, stunned, and drop coins.', cooldown: 75, params: { push: 260, stun: 1.5, cash: 800 } },
  packhunt: { id: 'packhunt', name: 'Pack Hunt', icon: '🐾', desc: 'The whole gang attacks twice as fast for 10s.', cooldown: 80, params: { mul: 2, duration: 10 } },
  honeyfox: { id: 'honeyfox', name: 'Ember Swarm', icon: '🐝', desc: 'Blazing drones dive on stars for 5 seconds and leave them burning.', cooldown: 70, params: { count: 70, damage: 40, burn: 25, duration: 5 } },
};

/** Duo moves scale with the round: x1 at round 30, x2 at round 55, x3 at round 80… */
export function duoPower(round: number): number {
  return Math.max(1, 1 + (round - 30) / 25);
}

/** A bandit counts as finished for its Bond finale once any of its paths is at tier 5. */
export function isMaxed(t: Tower): boolean {
  return !!t.def && (t.tiers[0] >= 5 || t.tiers[1] >= 5 || t.tiers[2] >= 5);
}

/** An unlocked Duo: a Bond pair whose bandits are both maxed. `key` identifies the pair. */
export interface DuoPair {
  key: string;
  def: DuoDef;
  a: Tower;
  b: Tower;
  color: string;
}

export function duoKey(synergyId: string, a: Tower, b: Tower): string {
  return `${synergyId}:${Math.min(a.id, b.id)}:${Math.max(a.id, b.id)}`;
}
