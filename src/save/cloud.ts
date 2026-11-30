/**
 * Cloud save: the profile is kept in the platform's cloud slot (iCloud on iOS, a Play Games saved
 * game on Android, see platform/gameServices.ts), so progress survives a new phone and follows the
 * player between devices.
 *
 * Two copies are never just overwritten: mergeProfiles keeps the best of both (highest XP and
 * records, every medal, achievement, campaign star and look either copy has). Spendable things
 * (shards, bandit XP, outfits, settings) come from the copy saved last.
 */
import type { Profile } from './storage';
import { sanitizeLook } from '../game/profileLook';
import { cloudLoad, cloudSave, servicesSupported } from '../platform/gameServices';

type Num = Record<string, number | undefined>;

const maxRec = <T extends Num>(a: T = {} as T, b: T = {} as T): T => {
  const out: Num = { ...a };
  for (const [k, v] of Object.entries(b)) if (v !== undefined) out[k] = Math.max(out[k] ?? -Infinity, v);
  return out as T;
};
const union = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])];
const orRec = (a: Record<string, boolean> = {}, b: Record<string, boolean> = {}) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = !!(out[k] || v);
  return out;
};

/** The best of two profiles (see the file comment). Pure: neither input is changed. */
export function mergeProfiles(local: Profile, remote: Profile): Profile {
  const newer = (remote.updatedAt ?? 0) > (local.updatedAt ?? 0) ? remote : local;
  const older = newer === local ? remote : local;
  const richer = remote.xp > local.xp ? remote : local;
  const medals: Profile['medals'] = {};
  for (const id of new Set([...Object.keys(local.medals), ...Object.keys(remote.medals)])) medals[id] = orRec(local.medals[id], remote.medals[id]);
  const bestRounds: Profile['bestRounds'] = {};
  for (const id of new Set([...Object.keys(local.bestRounds), ...Object.keys(remote.bestRounds)])) bestRounds[id] = maxRec(local.bestRounds[id] as Num, remote.bestRounds[id] as Num);
  const achievements: Record<string, number> = { ...remote.achievements };
  for (const [k, v] of Object.entries(local.achievements)) achievements[k] = achievements[k] ? Math.min(achievements[k], v) : v;
  const unlocks: Profile['towerUnlocks'] = {};
  for (const id of new Set([...Object.keys(local.towerUnlocks), ...Object.keys(remote.towerUnlocks)]) as Set<keyof Profile['towerUnlocks']>) {
    const a = local.towerUnlocks[id] ?? [0, 0, 0];
    const b = remote.towerUnlocks[id] ?? [0, 0, 0];
    unlocks[id] = a.map((x, i) => Math.max(x, b[i] ?? 0)) as typeof a;
  }
  const { tier5: t5a, ...sa } = local.stats;
  const { tier5: t5b, ...sb } = remote.stats;
  const weekly = local.weekly && remote.weekly && local.weekly.week === remote.weekly.week
    ? { ...newer.weekly!, eventWon: local.weekly.eventWon || remote.weekly.eventWon, claimed: [...new Set([...local.weekly.claimed, ...remote.weekly.claimed])] }
    : newer.weekly ?? older.weekly;
  return {
    ...newer,
    xp: Math.max(local.xp, remote.xp),
    medals,
    bestRounds,
    achievements,
    stats: { ...(maxRec(sa as Num, sb as Num) as Omit<Profile['stats'], 'tier5'>), tier5: union(t5a, t5b) },
    tutorialDone: local.tutorialDone || remote.tutorialDone,
    introSeen: local.introSeen || remote.introSeen,
    perks: [...richer.perks],
    dailyDone: orRec(local.dailyDone, remote.dailyDone),
    modesDone: orRec(local.modesDone, remote.modesDone),
    bossRushBest: Math.max(local.bossRushBest, remote.bossRushBest),
    campaign: maxRec(local.campaign, remote.campaign),
    story: union(local.story, remote.story),
    weekly,
    towerXpTotal: maxRec(local.towerXpTotal as Num, remote.towerXpTotal as Num),
    towerUnlocks: unlocks,
    seenBosses: union(local.seenBosses, remote.seenBosses),
    seen: union(local.seen, remote.seen),
    seenBase: Math.min(local.seenBase, remote.seenBase),
    revealed: Math.max(local.revealed, remote.revealed),
    cosmetics: { ...newer.cosmetics, owned: union(local.cosmetics.owned, remote.cosmetics.owned) },
    look: { ...newer.look, frames: union(local.look.frames, remote.look.frames), wonders: Math.max(local.look.wonders, remote.look.wonders) },
    // this device's settings stay this device's
    settings: local.settings,
    updatedAt: Math.max(local.updatedAt ?? 0, remote.updatedAt ?? 0),
  };
}

/** Parses a cloud copy; null when it is missing or not a profile. */
export function parseCloud(raw: string | null): Profile | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Profile;
    return p && p.v === 1 && typeof p.xp === 'number' ? p : null;
  } catch {
    return null;
  }
}

let timer: number | undefined;
let lastSent = '';

/**
 * Start of the app: merges the cloud copy into `local` (returns the merged profile, or null when
 * there was nothing to merge) and uploads the result.
 */
export async function syncFromCloud(local: Profile, defaults: () => Profile): Promise<Profile | null> {
  if (!servicesSupported()) return null;
  const remote = parseCloud(await cloudLoad());
  if (!remote) {
    pushNow(local);
    return null;
  }
  // older cloud copies miss newer fields: fill them like loadProfile does
  const merged = mergeProfiles(local, { ...defaults(), ...remote, stats: { ...defaults().stats, ...remote.stats }, cosmetics: { ...defaults().cosmetics, ...remote.cosmetics }, look: sanitizeLook(remote.look) });
  pushNow(merged);
  return merged;
}

/** Uploads soon (saves come in bursts: a round end, a claim); `now` flushes right away (app paused). */
export function pushProfile(p: Profile, now = false) {
  if (!servicesSupported()) return;
  clearTimeout(timer);
  if (now) pushNow(p);
  else timer = window.setTimeout(() => pushNow(p), 15000);
}

function pushNow(p: Profile) {
  const raw = JSON.stringify(p);
  if (raw === lastSent) return;
  lastSent = raw;
  void cloudSave(raw);
}
