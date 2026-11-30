/**
 * The eight newer bandits (Can's list from 2026-11-30): each one changes visibly over its tiers.
 * Wildling loses control, Dragonblood turns half-dragon, Rubberarm stretches, Smoke Ghost fades into
 * smoke, Magma Fist leaves lava on the track, Shadow Thief steals the stars' tricks, Gravito pulls
 * stars into each other and Crystal Golem walls the track off.
 */
import { atk, setAbility, type TowerDef, type TowerStats } from './towerTypes';

const base = (partial: Partial<TowerStats> & { range: number }): TowerStats => ({
  camo: false,
  canHitAll: false,
  attacks: [],
  abilities: [],
  sellMul: 0.7,
  ...partial,
});

// ---------------------------------------------------------------------------------------------
// WILDLING: a beast raccoon that loses more control with every tier: random targets, brutal hits
// ---------------------------------------------------------------------------------------------
export const wild: TowerDef = {
  id: 'wild',
  name: 'Wildling',
  species: 'Beast Raccoon',
  role: 'Military',
  desc: 'Half raccoon, half beast. Lashes out at random stars in reach, but every blow is brutal.',
  cost: 650,
  radius: 24,
  unlock: 15,
  color: '#b8322a',
  hotkey: 'w',
  base: () =>
    base({
      range: 120,
      attacks: [{ id: 'claw', kind: 'shoot', wild: true, rate: 1.1, count: 1, spread: 0, proj: { visual: 'shard', damage: 4, pierce: 2, dmgType: 'sharp', speed: 900, radius: 12, size: 1.5 } }],
    }),
  pathNames: ['Rage', 'Brute', 'Pack'],
  paths: [
    [
      { name: 'Bared Teeth', cost: 300, desc: 'Lashes out 20% faster.', apply: (s) => { atk(s, 'claw', 'shoot').rate *= 0.8; } },
      { name: 'Double Swipe', cost: 650, desc: 'Two claws per lash.', apply: (s) => { const a = atk(s, 'claw', 'shoot'); a.count = 2; a.spread = 18; } },
      { name: 'Loose Leash', cost: 2400, desc: 'Grows bigger and wilder: three claws, much faster.', apply: (s) => { const a = atk(s, 'claw', 'shoot'); a.count = 3; a.spread = 30; a.rate *= 0.7; s.range += 15; } },
      { name: 'Out of Control', cost: 7000, desc: 'Barely holds back: claws deal 9 damage and rip through 4 stars.', apply: (s) => { const p = atk(s, 'claw', 'shoot').proj; p.damage = 9; p.pierce = 4; atk(s, 'claw', 'shoot').rate *= 0.8; } },
      {
        name: 'Unleashed',
        cost: 30000,
        desc: 'The beast breaks free: 20 damage per claw. Ability: a roar makes nearby bandits attack twice as fast.',
        apply: (s) => {
          const a = atk(s, 'claw', 'shoot');
          a.proj.damage = 20;
          a.count = 4;
          a.spread = 50;
          s.range += 20;
          setAbility(s, { id: 'roar', name: 'Wild Roar', icon: '🦁', desc: 'Nearby bandits attack 2x faster for 8s.', cooldown: 50, params: { mul: 2, duration: 8, radius: 220 } });
        },
      },
    ],
    [
      { name: 'Thick Hide', cost: 250, desc: '+2 claw damage.', apply: (s) => { atk(s, 'claw', 'shoot').proj.damage += 2; } },
      { name: 'Crushing Paws', cost: 600, desc: 'Claws shatter Iron stars and Fortified armour.', apply: (s) => { const p = atk(s, 'claw', 'shoot').proj; p.dmgType = 'normal'; p.heavyBonus = 4; } },
      { name: 'Boss Hunter', cost: 2800, desc: 'Claws deal 3x damage to bosses.', apply: (s) => { atk(s, 'claw', 'shoot').proj.bossMul = 3; } },
      { name: 'Savage', cost: 6500, desc: 'Each claw hit tears a wound: stars bleed for 3s.', apply: (s) => { const p = atk(s, 'claw', 'shoot').proj; p.damage += 4; p.statuses = [{ kind: 'poison', dps: 6, duration: 3, boss: 1 }]; } },
      {
        name: 'Alpha Beast',
        cost: 26000,
        desc: 'Ability: stomps the ground, every star is stunned and takes 400 damage.',
        apply: (s) => {
          atk(s, 'claw', 'shoot').proj.damage += 10;
          atk(s, 'claw', 'shoot').proj.bossMul = 5;
          setAbility(s, { id: 'earthquake', name: 'Beast Stomp', icon: '🐾', desc: 'Every star is stunned and takes 400 damage.', cooldown: 55, params: { damage: 400, stun: 2, bossStun: 0.6 } });
        },
      },
    ],
    [
      { name: 'Keen Nose', cost: 200, desc: 'Smells Camo stars. +10 range.', apply: (s) => { s.camo = true; s.range += 10; } },
      { name: 'Howl', cost: 450, desc: 'Nearby bandits deal +1 damage.', apply: (s) => { s.buffAura = { ...(s.buffAura ?? {}), damageAdd: 1 }; } },
      { name: 'Pack Leader', cost: 2200, desc: 'Nearby bandits attack 15% faster.', apply: (s) => { s.buffAura = { ...(s.buffAura ?? {}), damageAdd: 1, rateMul: 1.15 }; s.range += 20; } },
      { name: 'Hunting Party', cost: 6000, desc: 'Nearby bandits: +2 damage, +1 pierce.', apply: (s) => { s.buffAura = { ...(s.buffAura ?? {}), damageAdd: 2, rateMul: 1.2, pierceAdd: 1 }; } },
      {
        name: 'Wild Heart',
        cost: 22000,
        desc: 'The whole pack goes wild: nearby bandits attack 30% faster, +3 damage.',
        apply: (s) => {
          s.buffAura = { ...(s.buffAura ?? {}), damageAdd: 3, rateMul: 1.3, pierceAdd: 2 };
          s.range += 30;
        },
      },
    ],
  ],
};

// ---------------------------------------------------------------------------------------------
// DRAGONBLOOD: turns half-dragon; breathes fire in a line, later spreads wings and burns areas
// ---------------------------------------------------------------------------------------------
export const drake: TowerDef = {
  id: 'drake',
  name: 'Dragonblood',
  species: 'Dragon Raccoon',
  role: 'Magic',
  desc: 'Dragon blood runs in its veins. Breathes a line of fire through the stars, and grows scales, horns and wings.',
  cost: 800,
  radius: 22,
  unlock: 16,
  color: '#2fae5a',
  hotkey: 'e',
  base: () =>
    base({
      range: 130,
      attacks: [
        { id: 'breath', kind: 'shoot', rate: 0.9, count: 1, spread: 0, proj: { visual: 'flame', damage: 2, pierce: 8, dmgType: 'fire', speed: 520, radius: 16, life: 0.32, size: 1.4, statuses: [{ kind: 'burn', dps: 1, duration: 2, boss: 1, dmgType: 'fire' }] } },
      ],
    }),
  pathNames: ['Wings', 'Scales', 'Inferno'],
  paths: [
    [
      { name: 'Hot Breath', cost: 300, desc: 'The flame line reaches further and burns hotter.', apply: (s) => { const p = atk(s, 'breath', 'shoot').proj; p.life = 0.42; p.damage += 1; s.range += 15; } },
      { name: 'Dragon Horns', cost: 700, desc: 'Breathes 30% faster.', apply: (s) => { atk(s, 'breath', 'shoot').rate *= 0.7; } },
      {
        name: 'Fire Wings',
        cost: 3000,
        desc: 'Wings sprout: every few seconds it beats them and sets the ground around it on fire.',
        apply: (s) => {
          s.attacks.push({ id: 'wings', kind: 'pulse', rate: 3, damage: 4, dmgType: 'fire', pierce: 40, visual: 'slam', statuses: [{ kind: 'burn', dps: 4, duration: 3, boss: 1, dmgType: 'fire' }] });
        },
      },
      { name: 'Sky Dragon', cost: 7500, desc: 'Wing beats burn twice as hot and reach further.', apply: (s) => { const a = atk(s, 'wings', 'pulse'); a.damage = 12; a.rate *= 0.75; a.statuses = [{ kind: 'burn', dps: 10, duration: 4, boss: 1, dmgType: 'fire' }]; s.range += 25; } },
      {
        name: 'Dragon Form',
        cost: 36000,
        desc: 'A full dragon. Ability: a firestorm burns the whole map.',
        apply: (s) => {
          atk(s, 'breath', 'shoot').proj.damage += 6;
          atk(s, 'wings', 'pulse').damage = 30;
          setAbility(s, { id: 'firestorm', name: 'Dragon Fire', icon: '🐉', desc: 'The whole map burns: 500 damage and a fierce burn.', cooldown: 60, params: { damage: 500, burn: 25, duration: 6 } });
        },
      },
    ],
    [
      { name: 'Green Scales', cost: 250, desc: 'Flames pierce 4 more stars.', apply: (s) => { atk(s, 'breath', 'shoot').proj.pierce += 4; } },
      { name: 'Ember Scales', cost: 600, desc: 'Flames melt Iron stars and burn even fire-proof ones.', apply: (s) => { s.canHitAll = true; atk(s, 'breath', 'shoot').proj.heavyBonus = 3; } },
      { name: 'Dragon Claws', cost: 2600, desc: 'Flames deal +4 damage to bosses.', apply: (s) => { atk(s, 'breath', 'shoot').proj.bossBonus = 4; atk(s, 'breath', 'shoot').proj.damage += 2; } },
      { name: 'Armoured Hide', cost: 6000, desc: 'Breathes three flame lines at once.', apply: (s) => { const a = atk(s, 'breath', 'shoot'); a.count = 3; a.spread = 26; } },
      {
        name: 'Ancient Wyrm',
        cost: 28000,
        desc: 'Five raging flame lines, +8 damage.',
        apply: (s) => {
          const a = atk(s, 'breath', 'shoot');
          a.count = 5;
          a.spread = 40;
          a.proj.damage += 8;
          a.proj.pierce += 8;
        },
      },
    ],
    [
      { name: 'Smoke Sight', cost: 250, desc: 'Sees Camo stars.', apply: (s) => { s.camo = true; } },
      { name: 'Fireball', cost: 550, desc: 'Also spits a fireball that explodes.', apply: (s) => { s.attacks.push({ id: 'spit', kind: 'shoot', rate: 2.2, count: 1, spread: 0, proj: { visual: 'fireball', damage: 0, pierce: 1, dmgType: 'fire', speed: 560, radius: 11, explode: { radius: 50, damage: 3, pierce: 18, dmgType: 'fire', visual: 'fire' } } }); } },
      { name: 'Lava Spit', cost: 2400, desc: 'Fireballs explode bigger and leave a burn.', apply: (s) => { const e = atk(s, 'spit', 'shoot').proj.explode!; e.radius = 70; e.damage = 8; e.pierce = 30; e.statuses = [{ kind: 'burn', dps: 4, duration: 3, boss: 1, dmgType: 'fire' }]; } },
      { name: 'Meteor Spit', cost: 6800, desc: 'Fireballs come twice as often.', apply: (s) => { atk(s, 'spit', 'shoot').rate *= 0.5; atk(s, 'spit', 'shoot').proj.explode!.damage = 14; } },
      {
        name: 'Volcano Heart',
        cost: 25000,
        desc: 'Fireballs become meteors: huge blasts, 40 damage.',
        apply: (s) => {
          const e = atk(s, 'spit', 'shoot').proj.explode!;
          e.radius = 100;
          e.damage = 40;
          e.pierce = 60;
          e.visual = 'nuke';
        },
      },
    ],
  ],
};

// ---------------------------------------------------------------------------------------------
// RUBBERARM: stretchy arms, huge reach; punches fling stars back down the track
// ---------------------------------------------------------------------------------------------
export const stretch: TowerDef = {
  id: 'stretch',
  name: 'Rubberarm',
  species: 'Rubber Raccoon',
  role: 'Primary',
  desc: 'Its arms stretch across half the map. Every punch flings a star back the way it came.',
  cost: 500,
  radius: 21,
  unlock: 12,
  color: '#ff9a3c',
  hotkey: 'r',
  base: () =>
    base({
      range: 260,
      attacks: [{ id: 'punch', kind: 'hitscan', arm: true, rate: 1.4, damage: 2, dmgType: 'normal', statuses: [{ kind: 'knockback', value: 30, boss: 0 }] }],
    }),
  pathNames: ['Stretch', 'Fling', 'Bounce'],
  paths: [
    [
      { name: 'Longer Arms', cost: 250, desc: '+60 range.', apply: (s) => { s.range += 60; } },
      { name: 'Rubber Eyes', cost: 450, desc: 'Sees Camo stars. +40 range.', apply: (s) => { s.camo = true; s.range += 40; } },
      { name: 'Endless Arms', cost: 2200, desc: 'Reaches every star on the map.', apply: (s) => { atk(s, 'punch', 'hitscan').global = true; s.range = 3200; } },
      { name: 'Gatling Fists', cost: 6200, desc: 'Punches 2.5x as fast.', apply: (s) => { atk(s, 'punch', 'hitscan').rate *= 0.4; } },
      {
        name: 'Rubber King',
        cost: 26000,
        desc: 'Ability: a giant slingshot punch flings every star far back.',
        apply: (s) => {
          atk(s, 'punch', 'hitscan').damage += 8;
          setAbility(s, { id: 'greatGong', name: 'Mega Sling', icon: '🥊', desc: 'Every star is flung far back and stunned.', cooldown: 60, params: { push: 280, stun: 1, damage: 120 } });
        },
      },
    ],
    [
      { name: 'Wind Up', cost: 300, desc: 'Punches fling stars further.', apply: (s) => { atk(s, 'punch', 'hitscan').statuses = [{ kind: 'knockback', value: 50, boss: 0 }]; } },
      { name: 'Heavy Glove', cost: 700, desc: '+3 damage, and even bosses get nudged.', apply: (s) => { const a = atk(s, 'punch', 'hitscan'); a.damage += 3; a.statuses = [{ kind: 'knockback', value: 50, boss: 0.25 }]; } },
      { name: 'Home Run', cost: 2800, desc: 'Every 4th punch is a home run: 4x damage, sends it flying.', apply: (s) => { const a = atk(s, 'punch', 'hitscan'); a.critEvery = 4; a.critMul = 4; a.statuses = [{ kind: 'knockback', value: 80, boss: 0.3 }]; } },
      { name: 'Boss Bopper', cost: 7000, desc: 'Punches deal +20 damage to bosses.', apply: (s) => { atk(s, 'punch', 'hitscan').bossBonus = 20; atk(s, 'punch', 'hitscan').damage += 5; } },
      {
        name: 'Rocket Fist',
        cost: 30000,
        desc: 'Punches deal 40 damage and throw stars far back.',
        apply: (s) => {
          const a = atk(s, 'punch', 'hitscan');
          a.damage = 40;
          a.statuses = [{ kind: 'knockback', value: 120, boss: 0.35 }, { kind: 'stun', duration: 0.4, boss: 0.2 }];
        },
      },
    ],
    [
      { name: 'Springy', cost: 200, desc: 'Punches bounce to a second star.', apply: (s) => { atk(s, 'punch', 'hitscan').ricochet = 1; } },
      { name: 'Super Bounce', cost: 500, desc: 'Bounces to 3 stars.', apply: (s) => { atk(s, 'punch', 'hitscan').ricochet = 3; } },
      { name: 'Pinball', cost: 2000, desc: 'Bounces to 6 stars, +2 damage.', apply: (s) => { const a = atk(s, 'punch', 'hitscan'); a.ricochet = 6; a.damage += 2; } },
      { name: 'Dizzy Punch', cost: 5500, desc: 'Every hit stuns for a moment.', apply: (s) => { const a = atk(s, 'punch', 'hitscan'); a.statuses = [...(a.statuses ?? []), { kind: 'stun', duration: 0.35, boss: 0 }]; a.ricochet = 8; } },
      {
        name: 'Bouncy Castle',
        cost: 21000,
        desc: 'Bounces through 14 stars, +6 damage.',
        apply: (s) => {
          const a = atk(s, 'punch', 'hitscan');
          a.ricochet = 14;
          a.ricochetRange = 200;
          a.damage += 6;
        },
      },
    ],
  ],
};

// ---------------------------------------------------------------------------------------------
// SMOKE GHOST: dissolves into smoke; stars inside it are blinded and slowed
// ---------------------------------------------------------------------------------------------
export const ghost: TowerDef = {
  id: 'ghost',
  name: 'Smoke Ghost',
  species: 'Smoke Raccoon',
  role: 'Support',
  desc: 'Turns into a cloud of smoke. Stars caught in it are blinded: they slow down and take more hits.',
  cost: 600,
  radius: 22,
  unlock: 14,
  color: '#8a7fa8',
  hotkey: 'g',
  base: () =>
    base({
      range: 100,
      attacks: [{ id: 'smoke', kind: 'aura', rate: 0.25, slow: 0.7, slowBoss: 0.92, dps: 0, dmgType: 'normal', statuses: [{ kind: 'vuln', value: 1, duration: 0.5, boss: 1 }] }],
    }),
  pathNames: ['Haze', 'Phantom', 'Smog'],
  paths: [
    [
      { name: 'Thick Smoke', cost: 300, desc: 'The cloud grows: +25 range.', apply: (s) => { s.range += 25; } },
      { name: 'Blinding Fog', cost: 650, desc: 'Stars inside are slowed more.', apply: (s) => { const a = atk(s, 'smoke', 'aura'); a.slow = 0.55; a.slowBoss = 0.85; } },
      { name: 'Smoke Screen', cost: 2600, desc: 'Reveals Camo stars and stars take +2 damage inside.', apply: (s) => { s.camo = true; const a = atk(s, 'smoke', 'aura'); a.statuses = [{ kind: 'decamo' }, { kind: 'vuln', value: 2, duration: 0.5, boss: 1 }]; s.range += 20; } },
      { name: 'Pea Souper', cost: 6500, desc: 'Stars almost stop inside the smoke.', apply: (s) => { const a = atk(s, 'smoke', 'aura'); a.slow = 0.35; a.slowBoss = 0.75; s.range += 20; } },
      {
        name: 'Night Fog',
        cost: 24000,
        desc: 'Ability: smoke fills the whole map, every star is blinded and stunned.',
        apply: (s) => {
          const a = atk(s, 'smoke', 'aura');
          a.statuses = [{ kind: 'decamo' }, { kind: 'vuln', value: 4, duration: 0.5, boss: 1 }];
          setAbility(s, { id: 'nightfall', name: 'Night Fog', icon: '🌫️', desc: 'Every star is stunned, loses camo and takes +5 damage for 8s.', cooldown: 55, params: { stun: 2, vuln: 5, duration: 8 } });
        },
      },
    ],
    [
      { name: 'Ghost Touch', cost: 250, desc: 'Also throws ghost wisps.', apply: (s) => { s.attacks.push({ id: 'wisp', kind: 'shoot', rate: 1.2, count: 1, spread: 0, proj: { visual: 'spirit', damage: 2, pierce: 2, dmgType: 'energy', speed: 420, radius: 10, homing: 6 } }); } },
      { name: 'Haunting', cost: 600, desc: 'Wisps come 40% faster.', apply: (s) => { atk(s, 'wisp', 'shoot').rate *= 0.6; } },
      { name: 'Phantom Pack', cost: 2400, desc: 'Three wisps at once, +2 damage.', apply: (s) => { const a = atk(s, 'wisp', 'shoot'); a.count = 3; a.spread = 40; a.proj.damage += 2; } },
      { name: 'Spirit Form', cost: 6000, desc: 'Wisps pass through 6 stars and scare them stiff.', apply: (s) => { const p = atk(s, 'wisp', 'shoot').proj; p.pierce = 6; p.statuses = [{ kind: 'stun', duration: 0.3, boss: 0 }]; } },
      {
        name: 'Poltergeist',
        cost: 23000,
        desc: 'Five wisps, 14 damage each.',
        apply: (s) => {
          const a = atk(s, 'wisp', 'shoot');
          a.count = 5;
          a.spread = 70;
          a.proj.damage = 14;
        },
      },
    ],
    [
      { name: 'Sooty', cost: 200, desc: 'Smoke deals 2 damage per second.', apply: (s) => { atk(s, 'smoke', 'aura').dps = 2; } },
      { name: 'Choking Smoke', cost: 500, desc: 'Smoke deals 5 damage per second.', apply: (s) => { atk(s, 'smoke', 'aura').dps = 5; } },
      { name: 'Toxic Smog', cost: 2500, desc: 'Smoke poisons the stars inside.', apply: (s) => { const a = atk(s, 'smoke', 'aura'); a.dps = 8; a.statuses = [...(a.statuses ?? []), { kind: 'poison', dps: 4, duration: 2, boss: 1 }]; } },
      { name: 'Acid Cloud', cost: 6800, desc: 'Smoke deals 25 damage per second.', apply: (s) => { atk(s, 'smoke', 'aura').dps = 25; s.range += 15; } },
      {
        name: 'Doom Cloud',
        cost: 26000,
        desc: 'Smoke deals 80 damage per second, bosses included.',
        apply: (s) => {
          const a = atk(s, 'smoke', 'aura');
          a.dps = 80;
          a.ignoreImmune = true;
          s.range += 20;
        },
      },
    ],
  ],
};

// ---------------------------------------------------------------------------------------------
// MAGMA FIST: punches with fists of lava and leaves glowing lava puddles on the track
// ---------------------------------------------------------------------------------------------
export const magma: TowerDef = {
  id: 'magma',
  name: 'Magma Fist',
  species: 'Lava Raccoon',
  role: 'Military',
  desc: 'Pounds the ground with fists of molten rock and leaves lava puddles on the track that burn every star crossing them.',
  cost: 700,
  radius: 23,
  unlock: 13,
  color: '#ff5a1f',
  hotkey: 'm',
  base: () =>
    base({
      range: 110,
      attacks: [{ id: 'lava', kind: 'trap', rate: 2.6, max: 2, life: 10, radius: 30, damage: 1, dmgType: 'fire', pierce: 10, tick: 0.5, visual: 'lava', statuses: [{ kind: 'burn', dps: 2, duration: 2, boss: 1, dmgType: 'fire' }] }],
    }),
  pathNames: ['Lava', 'Fists', 'Volcano'],
  paths: [
    [
      { name: 'Wide Pools', cost: 300, desc: 'Bigger lava puddles.', apply: (s) => { atk(s, 'lava', 'trap').radius = 38; } },
      { name: 'Lava Flow', cost: 650, desc: 'Up to 4 puddles that last longer.', apply: (s) => { const a = atk(s, 'lava', 'trap'); a.max = 4; a.life = 16; } },
      { name: 'Molten Track', cost: 2600, desc: 'Puddles burn hotter: 4 damage per tick.', apply: (s) => { const a = atk(s, 'lava', 'trap'); a.damage = 4; a.pierce = 25; a.statuses = [{ kind: 'burn', dps: 6, duration: 2, boss: 1, dmgType: 'fire' }]; } },
      { name: 'Lava River', cost: 7000, desc: 'Up to 7 big puddles, 10 damage per tick.', apply: (s) => { const a = atk(s, 'lava', 'trap'); a.max = 7; a.damage = 10; a.radius = 46; a.rate *= 0.6; } },
      {
        name: 'Magma Core',
        cost: 30000,
        desc: 'Ability: a volcanic punch stuns every star and deals 350 damage.',
        apply: (s) => {
          const a = atk(s, 'lava', 'trap');
          a.damage = 25;
          a.pierce = 60;
          setAbility(s, { id: 'quake', name: 'Volcano Punch', icon: '🌋', desc: 'Every star is stunned and takes 350 damage.', cooldown: 50, params: { damage: 350, stun: 1.5, bossStun: 0.5 } });
        },
      },
    ],
    [
      { name: 'Hot Fists', cost: 250, desc: 'Also punches nearby stars.', apply: (s) => { s.attacks.push({ id: 'pound', kind: 'pulse', rate: 1.6, damage: 3, dmgType: 'fire', pierce: 8, visual: 'slam', statuses: [] }); } },
      { name: 'Rock Knuckles', cost: 600, desc: 'Punches deal 6 damage and crack Iron stars.', apply: (s) => { const a = atk(s, 'pound', 'pulse'); a.damage = 6; a.dmgType = 'normal'; } },
      { name: 'Eruption', cost: 2700, desc: 'Punches hit 20 stars and stun them.', apply: (s) => { const a = atk(s, 'pound', 'pulse'); a.pierce = 20; a.statuses = [{ kind: 'stun', duration: 0.4, boss: 0 }]; } },
      { name: 'Seismic Slam', cost: 6600, desc: 'Punches deal 18 damage, faster.', apply: (s) => { const a = atk(s, 'pound', 'pulse'); a.damage = 18; a.rate *= 0.7; } },
      {
        name: 'Titan Fists',
        cost: 27000,
        desc: 'Punches deal 60 damage and hit everything nearby.',
        apply: (s) => {
          const a = atk(s, 'pound', 'pulse');
          a.damage = 60;
          a.pierce = 80;
          s.range += 25;
        },
      },
    ],
    [
      { name: 'Glowing Eyes', cost: 200, desc: 'Sees Camo stars.', apply: (s) => { s.camo = true; } },
      { name: 'Hotter Lava', cost: 450, desc: 'Lava burns even fire-proof stars.', apply: (s) => { s.canHitAll = true; } },
      { name: 'Sticky Lava', cost: 2000, desc: 'Lava slows the stars crossing it.', apply: (s) => { const a = atk(s, 'lava', 'trap'); a.statuses = [...(a.statuses ?? []), { kind: 'slow', value: 0.6, duration: 0.6, boss: 0.6 }]; } },
      { name: 'Magma Armour', cost: 5800, desc: 'Lava weakens stars: +2 damage taken.', apply: (s) => { const a = atk(s, 'lava', 'trap'); a.statuses = [...(a.statuses ?? []), { kind: 'vuln', value: 2, duration: 1, boss: 1 }]; s.range += 30; } },
      {
        name: 'Living Volcano',
        cost: 24000,
        desc: 'Lava puddles everywhere in reach: up to 10, they never cool.',
        apply: (s) => {
          const a = atk(s, 'lava', 'trap');
          a.max = 10;
          a.life = 40;
          a.rate *= 0.5;
          s.range += 30;
        },
      },
    ],
  ],
};

// ---------------------------------------------------------------------------------------------
// SHADOW THIEF: steals the stars' tricks (shield, regrowth, camo, speed); never uses them itself
// ---------------------------------------------------------------------------------------------
export const thief: TowerDef = {
  id: 'thief',
  name: 'Shadow Thief',
  species: 'Shadow Raccoon',
  role: 'Support',
  desc: 'Slips through the shadows and steals what makes stars dangerous: shields, regrowth, camo and speed. It just takes them away.',
  cost: 650,
  radius: 21,
  unlock: 17,
  color: '#6a3bb8',
  hotkey: 'x',
  base: () =>
    base({
      range: 150,
      camo: true,
      attacks: [{ id: 'swipe', kind: 'shoot', rate: 1.2, count: 1, spread: 0, proj: { visual: 'spirit', damage: 1, pierce: 2, dmgType: 'normal', speed: 640, radius: 10, homing: 8, statuses: [{ kind: 'steal', value: 0, boss: 0 }] } }],
    }),
  pathNames: ['Pickpocket', 'Shadows', 'Heist'],
  paths: [
    [
      { name: 'Quick Fingers', cost: 250, desc: 'Steals 30% faster.', apply: (s) => { atk(s, 'swipe', 'shoot').rate *= 0.7; } },
      { name: 'Steal Speed', cost: 600, desc: 'Also steals 20% of a star\'s speed for good.', apply: (s) => { atk(s, 'swipe', 'shoot').proj.statuses = [{ kind: 'steal', value: 0.2, boss: 0 }]; } },
      { name: 'Grand Larceny', cost: 2600, desc: 'Steals 35% speed and can rob bosses too (a little).', apply: (s) => { atk(s, 'swipe', 'shoot').proj.statuses = [{ kind: 'steal', value: 0.35, boss: 0.3 }]; atk(s, 'swipe', 'shoot').proj.pierce = 4; } },
      { name: 'Master Thief', cost: 6500, desc: 'Robs 3 stars per throw.', apply: (s) => { const a = atk(s, 'swipe', 'shoot'); a.count = 3; a.spread = 30; } },
      {
        name: 'Phantom Heist',
        cost: 26000,
        desc: 'Ability: shadows rob every star on the map at once.',
        apply: (s) => {
          atk(s, 'swipe', 'shoot').proj.statuses = [{ kind: 'steal', value: 0.45, boss: 0.4 }];
          setAbility(s, { id: 'shadowVolley', name: 'Phantom Heist', icon: '🦹', desc: 'A rain of shadow daggers hits 40 random stars.', cooldown: 45, params: { count: 40, damage: 60, pierce: 8 } });
        },
      },
    ],
    [
      { name: 'Sharp Daggers', cost: 300, desc: '+2 damage.', apply: (s) => { atk(s, 'swipe', 'shoot').proj.damage += 2; } },
      { name: 'Backstab', cost: 700, desc: 'Every 3rd throw deals triple damage.', apply: (s) => { s.attacks.push({ id: 'stab', kind: 'hitscan', rate: 2.2, damage: 6, dmgType: 'sharp', critEvery: 3, critMul: 3 }); } },
      { name: 'Shadow Step', cost: 2500, desc: 'Backstabs deal 15 damage and strip Fortified armour.', apply: (s) => { const a = atk(s, 'stab', 'hitscan'); a.damage = 15; a.stripFortify = true; } },
      { name: 'Assassin', cost: 6800, desc: 'Backstabs twice as often, +20 vs bosses.', apply: (s) => { const a = atk(s, 'stab', 'hitscan'); a.rate *= 0.5; a.bossBonus = 20; } },
      {
        name: 'Night Blade',
        cost: 28000,
        desc: 'Backstabs deal 70 damage.',
        apply: (s) => {
          const a = atk(s, 'stab', 'hitscan');
          a.damage = 70;
          a.critMul = 4;
        },
      },
    ],
    [
      { name: 'Loot Bag', cost: 200, desc: 'Every round it brings home 60 coins.', apply: (s) => { s.income = { perDrop: 0, drops: 0, autoCollect: true, direct: true, bonusPerRound: 60 }; } },
      { name: 'Fence', cost: 550, desc: '150 coins per round.', apply: (s) => { s.income!.bonusPerRound = 150; } },
      { name: 'Smuggler', cost: 2400, desc: '450 coins per round.', apply: (s) => { s.income!.bonusPerRound = 450; } },
      { name: 'Crime Boss', cost: 6000, desc: '1,000 coins per round, nearby bandits cost 8% less.', apply: (s) => { s.income!.bonusPerRound = 1000; s.buffAura = { ...(s.buffAura ?? {}), discount: 0.08 }; } },
      {
        name: 'Treasure Vault',
        cost: 24000,
        desc: '2,500 coins per round.',
        apply: (s) => {
          s.income!.bonusPerRound = 2500;
        },
      },
    ],
  ],
};

// ---------------------------------------------------------------------------------------------
// GRAVITO: bends gravity; pulls stars together so they crash into each other
// ---------------------------------------------------------------------------------------------
export const gravity: TowerDef = {
  id: 'gravity',
  name: 'Gravito',
  species: 'Gravity Raccoon',
  role: 'Magic',
  desc: 'Bends gravity around it. Pulls the stars together into a clump, and they crash into each other.',
  cost: 750,
  radius: 22,
  unlock: 18,
  color: '#5b3bd8',
  hotkey: 'v',
  base: () =>
    base({
      range: 120,
      attacks: [{ id: 'well', kind: 'pulse', rate: 2.4, damage: 1, dmgType: 'normal', pierce: 20, visual: 'gravity', statuses: [], gather: { pull: 0.35, crash: 1 } }],
    }),
  pathNames: ['Pull', 'Crash', 'Orbit'],
  paths: [
    [
      { name: 'Heavy Field', cost: 300, desc: 'Pulls harder: stars clump closer.', apply: (s) => { atk(s, 'well', 'pulse').gather!.pull = 0.55; } },
      { name: 'Wide Field', cost: 600, desc: '+30 range, hits 30 stars.', apply: (s) => { s.range += 30; atk(s, 'well', 'pulse').pierce = 30; } },
      { name: 'Gravity Well', cost: 2600, desc: 'Pulled stars are held in place for a moment.', apply: (s) => { const a = atk(s, 'well', 'pulse'); a.gather!.pull = 0.75; a.statuses = [{ kind: 'stun', duration: 0.6, boss: 0.2 }]; } },
      { name: 'Event Horizon', cost: 7200, desc: 'Pulls twice as often, even bosses a little.', apply: (s) => { atk(s, 'well', 'pulse').rate *= 0.5; } },
      {
        name: 'Black Hole',
        cost: 32000,
        desc: 'Ability: a black hole crushes every star near Gravito: 3000 damage.',
        apply: (s) => {
          atk(s, 'well', 'pulse').gather!.pull = 0.9;
          setAbility(s, { id: 'supernova', name: 'Black Hole', icon: '🕳️', desc: 'Crushes every star within reach: 3000 damage and a long stun.', cooldown: 55, params: { radius: 320, damage: 3000 } });
        },
      },
    ],
    [
      { name: 'Hard Landing', cost: 250, desc: 'Crashes deal 2 damage per star nearby.', apply: (s) => { atk(s, 'well', 'pulse').gather!.crash = 2; } },
      { name: 'Pile-up', cost: 650, desc: 'Crashes deal 4 per star.', apply: (s) => { atk(s, 'well', 'pulse').gather!.crash = 4; } },
      { name: 'Collision Course', cost: 2800, desc: 'Crashes deal 8 per star and weaken them.', apply: (s) => { const a = atk(s, 'well', 'pulse'); a.gather!.crash = 8; a.statuses = [...a.statuses, { kind: 'vuln', value: 2, duration: 2, boss: 1 }]; } },
      { name: 'Meteor Shower', cost: 7000, desc: 'Crashes deal 18 per star.', apply: (s) => { atk(s, 'well', 'pulse').gather!.crash = 18; } },
      {
        name: 'Big Bang',
        cost: 30000,
        desc: 'Crashes deal 50 per star nearby.',
        apply: (s) => {
          atk(s, 'well', 'pulse').gather!.crash = 50;
          atk(s, 'well', 'pulse').damage = 10;
        },
      },
    ],
    [
      { name: 'Pebble Moon', cost: 200, desc: 'A rock orbits Gravito and hits stars.', apply: (s) => { s.attacks.push({ id: 'moons', kind: 'orbit', rate: 1, count: 1, orbitRadius: 48, angSpeed: 2.4, damage: 2, dmgType: 'normal', hitCooldown: 0.5, size: 1, visual: 'blade' }); } },
      { name: 'Twin Moons', cost: 500, desc: 'Two orbiting rocks.', apply: (s) => { atk(s, 'moons', 'orbit').count = 2; } },
      { name: 'Asteroid Belt', cost: 2300, desc: 'Four rocks, 5 damage each.', apply: (s) => { const a = atk(s, 'moons', 'orbit'); a.count = 4; a.damage = 5; a.orbitRadius = 62; } },
      { name: 'Planet Ring', cost: 6000, desc: 'Six rocks, faster.', apply: (s) => { const a = atk(s, 'moons', 'orbit'); a.count = 6; a.angSpeed = 3.6; a.damage = 10; } },
      {
        name: 'Solar System',
        cost: 23000,
        desc: 'Eight huge rocks, 30 damage each.',
        apply: (s) => {
          const a = atk(s, 'moons', 'orbit');
          a.count = 8;
          a.damage = 30;
          a.size = 1.6;
          a.orbitRadius = 74;
        },
      },
    ],
  ],
};

// ---------------------------------------------------------------------------------------------
// CRYSTAL GOLEM: raises crystal walls on the track; stars have to bite their way through
// ---------------------------------------------------------------------------------------------
export const golem: TowerDef = {
  id: 'golem',
  name: 'Crystal Golem',
  species: 'Crystal Raccoon',
  role: 'Primary',
  desc: 'Grows crystal walls right across the track. Stars stop and have to bite their way through.',
  cost: 750,
  radius: 24,
  unlock: 19,
  color: '#5fb8ff',
  hotkey: 'k',
  base: () =>
    base({
      range: 110,
      attacks: [{ id: 'wall', kind: 'trap', rate: 6, max: 1, life: 20, radius: 26, damage: 0, dmgType: 'normal', pierce: 0, tick: 1, visual: 'crystal', block: 40 }],
    }),
  pathNames: ['Fortress', 'Shards', 'Prism'],
  paths: [
    [
      { name: 'Thick Crystal', cost: 300, desc: 'Walls hold twice as long.', apply: (s) => { atk(s, 'wall', 'trap').block = 80; } },
      { name: 'Twin Walls', cost: 700, desc: 'Two walls at once.', apply: (s) => { const a = atk(s, 'wall', 'trap'); a.max = 2; a.rate *= 0.8; } },
      { name: 'Diamond Wall', cost: 3000, desc: 'Walls hold 300 bites.', apply: (s) => { atk(s, 'wall', 'trap').block = 300; atk(s, 'wall', 'trap').life = 30; } },
      { name: 'Crystal Maze', cost: 7600, desc: 'Three walls that hold 700 bites.', apply: (s) => { const a = atk(s, 'wall', 'trap'); a.max = 3; a.block = 700; a.rate *= 0.7; s.range += 20; } },
      {
        name: 'Crystal Citadel',
        cost: 32000,
        desc: 'Walls hold 2500 bites. Ability: crystals trap every star.',
        apply: (s) => {
          atk(s, 'wall', 'trap').block = 2500;
          setAbility(s, { id: 'worldTree', name: 'Crystal Prison', icon: '💎', desc: 'Every star is trapped in crystal for 3s and takes 300 damage.', cooldown: 55, params: { duration: 3, bossMul: 0.3, damage: 300 } });
        },
      },
    ],
    [
      { name: 'Crystal Shards', cost: 250, desc: 'Throws crystal shards at stars.', apply: (s) => { s.attacks.push({ id: 'shards', kind: 'shoot', rate: 1, count: 1, spread: 0, proj: { visual: 'shard', damage: 2, pierce: 3, dmgType: 'sharp', speed: 700, radius: 9 } }); } },
      { name: 'Shard Spray', cost: 600, desc: 'Three shards per throw.', apply: (s) => { const a = atk(s, 'shards', 'shoot'); a.count = 3; a.spread = 24; } },
      { name: 'Prism Blast', cost: 2500, desc: 'Shards explode into crystal splinters.', apply: (s) => { atk(s, 'shards', 'shoot').proj.split = { count: 4, proj: { visual: 'shard', damage: 2, pierce: 2, dmgType: 'sharp', speed: 500, radius: 7, life: 0.3 } }; } },
      { name: 'Geode Cannon', cost: 6500, desc: 'Shards deal 10 damage.', apply: (s) => { atk(s, 'shards', 'shoot').proj.damage = 10; atk(s, 'shards', 'shoot').rate *= 0.75; } },
      {
        name: 'Crystal Storm',
        cost: 26000,
        desc: 'Seven shards, 25 damage each.',
        apply: (s) => {
          const a = atk(s, 'shards', 'shoot');
          a.count = 7;
          a.spread = 60;
          a.proj.damage = 25;
          a.proj.pierce = 6;
        },
      },
    ],
    [
      { name: 'Clear Crystal', cost: 200, desc: 'Sees Camo stars.', apply: (s) => { s.camo = true; } },
      { name: 'Sharp Edges', cost: 500, desc: 'Walls hurt the stars biting them.', apply: (s) => { const a = atk(s, 'wall', 'trap'); a.damage = 2; a.pierce = 8; a.tick = 0.5; } },
      { name: 'Freezing Walls', cost: 2200, desc: 'Walls chill the stars around them.', apply: (s) => { const a = atk(s, 'wall', 'trap'); a.radius = 34; a.statuses = [{ kind: 'slow', value: 0.6, duration: 0.6, boss: 0.6 }]; } },
      { name: 'Spiked Crystal', cost: 6000, desc: 'Walls deal 10 damage per tick.', apply: (s) => { const a = atk(s, 'wall', 'trap'); a.damage = 10; a.pierce = 16; } },
      {
        name: 'Prism Fortress',
        cost: 24000,
        desc: 'Walls deal 40 damage per tick and weaken stars.',
        apply: (s) => {
          const a = atk(s, 'wall', 'trap');
          a.damage = 40;
          a.pierce = 30;
          a.statuses = [...(a.statuses ?? []), { kind: 'vuln', value: 3, duration: 1, boss: 1 }];
        },
      },
    ],
  ],
};

export const NEW_TOWERS = { wild, drake, stretch, ghost, magma, thief, gravity, golem };
