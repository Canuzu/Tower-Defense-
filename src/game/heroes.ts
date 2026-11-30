import { atk, ability, setAbility, type TowerStats } from './towerTypes';

export type HeroId = 'nova' | 'grizz' | 'shade' | 'volt';

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  desc: string;
  cost: number;
  radius: number;
  color: string;
  unlock: number;
  base: () => TowerStats;
  /** index i = upgrade applied when reaching level i + 2 */
  levels: { desc: string; apply: (s: TowerStats) => void }[];
}

export const MAX_HERO_LEVEL = 20;

/** Cumulative XP needed to reach a level. */
export function heroXpFor(level: number): number {
  if (level <= 1) return 0;
  return Math.round(120 * Math.pow(level - 1, 2.3));
}

const nova: HeroDef = {
  id: 'nova',
  name: 'Cosmo',
  title: 'the Space Bandit',
  desc: 'A raccoon astronaut with a ray gun. Calls down orbital strikes and goes Supernova.',
  cost: 600,
  radius: 21,
  color: '#7b5cff',
  unlock: 1,
  base: () => ({
    range: 150,
    camo: false,
    canHitAll: false,
    sellMul: 0.7,
    abilities: [],
    attacks: [{ id: 'laser', kind: 'shoot', rate: 0.55, count: 1, spread: 0, proj: { visual: 'laser', damage: 1, pierce: 2, dmgType: 'energy', speed: 1150, radius: 7 } }],
  }),
  levels: [
    { desc: 'Shoots 10% faster.', apply: (s) => { atk(s, 'laser', 'shoot').rate *= 0.9; } },
    { desc: 'Unlocks Orbital Strike.', apply: (s) => { setAbility(s, { id: 'orbital', name: 'Orbital Strike', icon: '☄️', desc: 'Blast the strongest star for 60 damage in an area.', cooldown: 35, params: { damage: 60, radius: 80 } }); } },
    { desc: '+1 pierce.', apply: (s) => { atk(s, 'laser', 'shoot').proj.pierce += 1; } },
    { desc: '+1 damage.', apply: (s) => { atk(s, 'laser', 'shoot').proj.damage += 1; } },
    { desc: 'Detects Camo stars.', apply: (s) => { s.camo = true; } },
    { desc: '+20 range.', apply: (s) => { s.range += 20; } },
    { desc: 'Shoots 15% faster.', apply: (s) => { atk(s, 'laser', 'shoot').rate *= 0.85; } },
    { desc: 'Lasers hit Nebulas.', apply: (s) => { atk(s, 'laser', 'shoot').proj.dmgType = 'normal'; } },
    { desc: 'Unlocks Supernova.', apply: (s) => { setAbility(s, { id: 'supernova', name: 'Supernova', icon: '🌟', desc: '1500 damage to everything near Cosmo and stuns.', cooldown: 60, params: { damage: 1500, radius: 320 } }); } },
    { desc: '+5 damage to bosses.', apply: (s) => { atk(s, 'laser', 'shoot').proj.bossBonus = 5; } },
    { desc: '+2 pierce.', apply: (s) => { atk(s, 'laser', 'shoot').proj.pierce += 2; } },
    { desc: '+1 damage.', apply: (s) => { atk(s, 'laser', 'shoot').proj.damage += 1; } },
    { desc: 'Orbital Strike deals 250 damage.', apply: (s) => { ability(s, 'orbital').params.damage = 250; } },
    { desc: 'Shoots 25% faster.', apply: (s) => { atk(s, 'laser', 'shoot').rate *= 0.75; } },
    { desc: 'Twin lasers.', apply: (s) => { const a = atk(s, 'laser', 'shoot'); a.count = 2; a.spread = 8; } },
    { desc: '+2 damage.', apply: (s) => { atk(s, 'laser', 'shoot').proj.damage += 2; } },
    { desc: 'Supernova deals 5000 damage.', apply: (s) => { ability(s, 'supernova').params.damage = 5000; } },
    { desc: '+25 boss damage.', apply: (s) => { atk(s, 'laser', 'shoot').proj.bossBonus = 30; } },
    { desc: 'Triple lasers, +4 damage, much faster.', apply: (s) => { const a = atk(s, 'laser', 'shoot'); a.count = 3; a.spread = 14; a.proj.damage += 4; a.rate *= 0.8; } },
  ],
};

const grizz: HeroDef = {
  id: 'grizz',
  name: 'Rocco',
  title: 'the Junkyard Boss',
  desc: 'A burly raccoon who slams his giant wrench-hammer and rallies nearby bandits.',
  cost: 750,
  radius: 24,
  color: '#a0612e',
  unlock: 3,
  base: () => ({
    range: 130,
    camo: false,
    canHitAll: false,
    sellMul: 0.7,
    abilities: [],
    buffAura: { rateMul: 1.05 },
    attacks: [{ id: 'slam', kind: 'pulse', rate: 1.4, damage: 2, dmgType: 'normal', pierce: 10, statuses: [], visual: 'slam', rangeMul: 0.6 }],
  }),
  levels: [
    { desc: 'Slam deals +1 damage.', apply: (s) => { atk(s, 'slam', 'pulse').damage += 1; } },
    { desc: 'Unlocks Battle Roar.', apply: (s) => { setAbility(s, { id: 'roar', name: 'Battle Roar', icon: '📣', desc: 'Bandits near Rocco attack 60% faster for 8s.', cooldown: 45, params: { duration: 8, mul: 1.6, radius: 260 } }); } },
    { desc: 'Nearby bandits attack 10% faster.', apply: (s) => { s.buffAura!.rateMul = 1.1; } },
    { desc: '+10 slam pierce.', apply: (s) => { atk(s, 'slam', 'pulse').pierce += 10; } },
    { desc: 'Detects Camo stars.', apply: (s) => { s.camo = true; } },
    { desc: '+20 range.', apply: (s) => { s.range += 20; } },
    { desc: '+2 damage, slams faster.', apply: (s) => { const a = atk(s, 'slam', 'pulse'); a.damage += 2; a.rate *= 0.85; } },
    { desc: 'Nearby bandits deal +1 damage.', apply: (s) => { s.buffAura!.damageAdd = 1; } },
    { desc: 'Unlocks Earthquake.', apply: (s) => { setAbility(s, { id: 'earthquake', name: 'Earthquake', icon: '🌋', desc: '200 damage to every star and a 2s stun.', cooldown: 60, params: { damage: 200, stun: 2, bossStun: 0.6 } }); } },
    { desc: 'Slams stun stars.', apply: (s) => { atk(s, 'slam', 'pulse').statuses.push({ kind: 'stun', duration: 0.4, boss: 0.25 }); } },
    { desc: 'Nearby bandits get +10% range.', apply: (s) => { s.buffAura!.rangeMul = 1.1; } },
    { desc: '+3 damage.', apply: (s) => { atk(s, 'slam', 'pulse').damage += 3; } },
    { desc: 'Battle Roar doubles attack speed.', apply: (s) => { ability(s, 'roar').params.mul = 2; } },
    { desc: 'Nearby bandits attack 15% faster.', apply: (s) => { s.buffAura!.rateMul = 1.15; } },
    { desc: 'Bigger slams, +20 pierce.', apply: (s) => { const a = atk(s, 'slam', 'pulse'); a.rangeMul = 0.8; a.pierce += 20; } },
    { desc: '+5 damage.', apply: (s) => { atk(s, 'slam', 'pulse').damage += 5; } },
    { desc: 'Earthquake deals 1500 damage.', apply: (s) => { ability(s, 'earthquake').params.damage = 1500; } },
    { desc: 'Nearby bandits deal +2 damage.', apply: (s) => { s.buffAura!.damageAdd = 2; } },
    { desc: 'Legendary slam: +10 damage and knocks stars back.', apply: (s) => { const a = atk(s, 'slam', 'pulse'); a.damage += 10; a.statuses.push({ kind: 'knockback', value: 10, boss: 0.3 }); } },
  ],
};

const shade: HeroDef = {
  id: 'shade',
  name: 'Shade',
  title: 'the Shadow Slinger',
  desc: 'A silent night raccoon. Sees every Camo star, bounces shadow stones between stars and brings the night.',
  cost: 650,
  radius: 21,
  color: '#6a4cff',
  unlock: 8,
  base: () => ({
    range: 170,
    camo: true,
    canHitAll: false,
    sellMul: 0.7,
    abilities: [],
    attacks: [{ id: 'stone', kind: 'hitscan', rate: 0.7, damage: 1, dmgType: 'sharp', ricochet: 1, ricochetRange: 120 }],
  }),
  levels: [
    { desc: 'Throws 10% faster.', apply: (s) => { atk(s, 'stone', 'hitscan').rate *= 0.9; } },
    { desc: 'Unlocks Shadow Volley.', apply: (s) => { setAbility(s, { id: 'shadowVolley', name: 'Shadow Volley', icon: '🌑', desc: '30 shadow stones rain on stars over 3 seconds.', cooldown: 40, params: { count: 30, damage: 6, pierce: 4 } }); } },
    { desc: 'Stones bounce to one more star.', apply: (s) => { atk(s, 'stone', 'hitscan').ricochet! += 1; } },
    { desc: '+1 damage.', apply: (s) => { atk(s, 'stone', 'hitscan').damage += 1; } },
    { desc: '+20 range.', apply: (s) => { s.range += 20; } },
    { desc: 'Stones mark stars: +1 damage from all hits.', apply: (s) => { atk(s, 'stone', 'hitscan').statuses = [{ kind: 'vuln', value: 1, duration: 2, boss: 1 }]; } },
    { desc: 'Throws 15% faster.', apply: (s) => { atk(s, 'stone', 'hitscan').rate *= 0.85; } },
    { desc: 'Stones hit every star type.', apply: (s) => { s.canHitAll = true; } },
    { desc: 'Unlocks Nightfall.', apply: (s) => { setAbility(s, { id: 'nightfall', name: 'Nightfall', icon: '🌒', desc: 'Darkness: every star is stunned, loses Camo and takes +3 damage for 6s.', cooldown: 60, params: { stun: 1.5, vuln: 3, duration: 6 } }); } },
    { desc: '+4 damage to bosses.', apply: (s) => { atk(s, 'stone', 'hitscan').bossBonus = 4; } },
    { desc: 'Stones bounce to 2 more stars.', apply: (s) => { atk(s, 'stone', 'hitscan').ricochet! += 2; } },
    { desc: '+2 damage.', apply: (s) => { atk(s, 'stone', 'hitscan').damage += 2; } },
    { desc: 'Shadow Volley: 60 stones, 15 damage.', apply: (s) => { const p = ability(s, 'shadowVolley').params; p.count = 60; p.damage = 15; } },
    { desc: 'Throws 25% faster.', apply: (s) => { atk(s, 'stone', 'hitscan').rate *= 0.75; } },
    { desc: 'Every 4th stone is a critical hit (x3).', apply: (s) => { const a = atk(s, 'stone', 'hitscan'); a.critEvery = 4; a.critMul = 3; } },
    { desc: '+3 damage.', apply: (s) => { atk(s, 'stone', 'hitscan').damage += 3; } },
    { desc: 'Nightfall lasts 10 seconds.', apply: (s) => { ability(s, 'nightfall').params.duration = 10; } },
    { desc: '+25 boss damage.', apply: (s) => { atk(s, 'stone', 'hitscan').bossBonus = 29; } },
    { desc: 'Master of shadows: +5 damage, bounces to 3 more stars.', apply: (s) => { const a = atk(s, 'stone', 'hitscan'); a.damage += 5; a.ricochet! += 3; a.rate *= 0.85; } },
  ],
};

const volt: HeroDef = {
  id: 'volt',
  name: 'Volt',
  title: 'the Storm Rider',
  desc: 'A daredevil electrician. Lightning jumps from star to star, and later a whole storm comes down.',
  cost: 800,
  radius: 22,
  color: '#3fd8e8',
  unlock: 10,
  base: () => ({
    range: 140,
    camo: false,
    canHitAll: false,
    sellMul: 0.7,
    abilities: [],
    attacks: [{ id: 'arc', kind: 'chain', rate: 1.0, damage: 1, dmgType: 'energy', chains: 3, chainRange: 110 }],
  }),
  levels: [
    { desc: 'Lightning jumps to 1 more star.', apply: (s) => { atk(s, 'arc', 'chain').chains += 1; } },
    { desc: 'Unlocks Thunderclap.', apply: (s) => { setAbility(s, { id: 'thunderclap', name: 'Thunderclap', icon: '⚡', desc: 'Stuns every star near Volt for 2s and deals 80 damage.', cooldown: 40, params: { radius: 320, stun: 2, damage: 80 } }); } },
    { desc: 'Zaps 15% faster.', apply: (s) => { atk(s, 'arc', 'chain').rate *= 0.85; } },
    { desc: '+1 damage.', apply: (s) => { atk(s, 'arc', 'chain').damage += 1; } },
    { desc: 'Detects Camo stars.', apply: (s) => { s.camo = true; } },
    { desc: '+20 range.', apply: (s) => { s.range += 20; } },
    { desc: 'Lightning shocks: +1 damage taken.', apply: (s) => { atk(s, 'arc', 'chain').statuses = [{ kind: 'shock', value: 1, duration: 2, boss: 1 }]; } },
    { desc: 'Lightning jumps 2 more stars, further.', apply: (s) => { const a = atk(s, 'arc', 'chain'); a.chains += 2; a.chainRange += 30; } },
    { desc: 'Unlocks Storm Call.', apply: (s) => { setAbility(s, { id: 'stormcall', name: 'Storm Call', icon: '🌩️', desc: '40 lightning bolts strike stars over 4 seconds.', cooldown: 60, params: { count: 40, damage: 40, pierce: 6 } }); } },
    { desc: '+6 damage to bosses.', apply: (s) => { atk(s, 'arc', 'chain').bossBonus = 6; } },
    { desc: 'Lightning hits every star type.', apply: (s) => { s.canHitAll = true; } },
    { desc: '+2 damage.', apply: (s) => { atk(s, 'arc', 'chain').damage += 2; } },
    { desc: 'Thunderclap deals 400 damage.', apply: (s) => { ability(s, 'thunderclap').params.damage = 400; } },
    { desc: 'Zaps 25% faster.', apply: (s) => { atk(s, 'arc', 'chain').rate *= 0.75; } },
    { desc: 'Lightning jumps 4 more stars.', apply: (s) => { atk(s, 'arc', 'chain').chains += 4; } },
    { desc: '+3 damage.', apply: (s) => { atk(s, 'arc', 'chain').damage += 3; } },
    { desc: 'Storm Call: 80 bolts, 120 damage.', apply: (s) => { const p = ability(s, 'stormcall').params; p.count = 80; p.damage = 120; } },
    { desc: '+25 boss damage.', apply: (s) => { atk(s, 'arc', 'chain').bossBonus = 31; } },
    { desc: 'Living storm: +6 damage, much faster.', apply: (s) => { const a = atk(s, 'arc', 'chain'); a.damage += 6; a.rate *= 0.7; } },
  ],
};

export const HEROES: Record<HeroId, HeroDef> = { nova, grizz, shade, volt };
export const HERO_ORDER: HeroId[] = ['nova', 'grizz', 'shade', 'volt'];

export function heroStats(def: HeroDef, level: number): TowerStats {
  const s = def.base();
  for (let l = 2; l <= level; l++) def.levels[l - 2].apply(s);
  return s;
}
