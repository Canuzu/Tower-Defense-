/**
 * Game Center (iOS) and Google Play Games (Android): sign-in, achievements, leaderboards and the
 * cloud save slot. The native side is a small app-local Capacitor plugin "StarBanditsGames"
 * (ios/App/App/StarBanditsGamesPlugin.swift, android/.../StarBanditsGamesPlugin.java). On the web,
 * or when the plugin / the platform is not set up, every call quietly does nothing, so the game never
 * depends on it.
 *
 * IDs: Game Center uses the ids we choose (`ios` below, created in App Store Connect with exactly
 * these names). Google Play generates its own ids when an achievement / leaderboard is created in the
 * Play Console: paste them into `ANDROID_IDS` (empty = skipped). See docs/GAME-SERVICES.md.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { ACHIEVEMENTS } from '../game/achievements';

export interface GameServicesPlugin {
  /** silent sign-in where possible (Game Center shows its own banner / login sheet) */
  signIn(): Promise<{ signedIn: boolean; name?: string }>;
  unlockAchievement(o: { id: string }): Promise<void>;
  submitScore(o: { leaderboard: string; score: number }): Promise<void>;
  showAchievements(): Promise<void>;
  showLeaderboards(o: { leaderboard?: string }): Promise<void>;
  /** cloud save slot (iCloud key-value store / Play Games saved game) */
  cloudLoad(): Promise<{ data: string | null }>;
  cloudSave(o: { data: string }): Promise<void>;
}

const Native = registerPlugin<GameServicesPlugin>('StarBanditsGames');

export type LeaderboardId = 'campaign_stars' | 'boss_rush' | 'best_round' | 'stars_shattered';
export const LEADERBOARDS: LeaderboardId[] = ['campaign_stars', 'boss_rush', 'best_round', 'stars_shattered'];

/** Game Center ids (App Store Connect): prefix + our id. */
const IOS_PREFIX = 'starbandits.';
export const iosAchievementId = (id: string) => `${IOS_PREFIX}ach.${id}`;
export const iosLeaderboardId = (id: LeaderboardId) => `${IOS_PREFIX}lb.${id}`;

/** Google Play Games ids, filled in after creating them in the Play Console (see docs). */
export const ANDROID_IDS: { achievements: Record<string, string>; leaderboards: Partial<Record<LeaderboardId, string>> } = {
  achievements: {},
  leaderboards: {},
};

const platform = (): 'ios' | 'android' | 'web' => Capacitor.getPlatform() as 'ios' | 'android' | 'web';

/** The store id of one of our achievements / leaderboards on this platform, or null (not set up). */
export function platformId(kind: 'achievement' | 'leaderboard', id: string): string | null {
  const p = platform();
  if (p === 'ios') return kind === 'achievement' ? iosAchievementId(id) : iosLeaderboardId(id as LeaderboardId);
  if (p === 'android') return (kind === 'achievement' ? ANDROID_IDS.achievements[id] : ANDROID_IDS.leaderboards[id as LeaderboardId]) || null;
  return null;
}

let state: 'off' | 'pending' | 'on' = 'off';
let available = false;

/** True once the player is signed in to Game Center / Play Games. */
export const servicesReady = () => state === 'on';
/** True on iOS / Android (the settings show the buttons there). */
export const servicesSupported = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('StarBanditsGames');

const safe = async <T>(fn: () => Promise<T>): Promise<T | null> => {
  try {
    return await fn();
  } catch {
    return null;
  }
};

/** Signs in (once per start). `onReady` runs after a successful sign-in (sync achievements and scores). */
export async function initGameServices(onReady?: () => void): Promise<boolean> {
  if (!servicesSupported() || state !== 'off') return state === 'on';
  state = 'pending';
  const r = await safe(() => Native.signIn());
  available = !!r?.signedIn;
  state = available ? 'on' : 'off';
  if (available) onReady?.();
  return available;
}

const sent = new Set<string>();

/** Reports an unlocked achievement (each once per start; the stores ignore repeats anyway). */
export function reportAchievement(id: string) {
  if (state !== 'on' || sent.has(id)) return;
  const pid = platformId('achievement', id);
  if (!pid) return;
  sent.add(id);
  void safe(() => Native.unlockAchievement({ id: pid }));
}

/** Reports every achievement the profile already has (after sign-in, or a cloud merge). */
export function reportAllAchievements(unlocked: Record<string, number>) {
  for (const a of ACHIEVEMENTS) if (unlocked[a.id]) reportAchievement(a.id);
}

const best = new Map<LeaderboardId, number>();

/** Submits a score (only when it beats what this start already sent). */
export function reportScore(lb: LeaderboardId, score: number) {
  if (state !== 'on' || !(score > 0) || (best.get(lb) ?? -1) >= score) return;
  const pid = platformId('leaderboard', lb);
  if (!pid) return;
  best.set(lb, score);
  void safe(() => Native.submitScore({ leaderboard: pid, score: Math.floor(score) }));
}

export async function showAchievements() {
  if (!(await initGameServices())) return false;
  return (await safe(() => Native.showAchievements())) !== null;
}

export async function showLeaderboards(lb?: LeaderboardId) {
  if (!(await initGameServices())) return false;
  const pid = lb ? platformId('leaderboard', lb) ?? undefined : undefined;
  return (await safe(() => Native.showLeaderboards({ leaderboard: pid }))) !== null;
}

/** Cloud slot: the saved text, or null (not signed in / nothing saved / not supported). */
export async function cloudLoad(): Promise<string | null> {
  if (!servicesSupported()) return null;
  const r = await safe(() => Native.cloudLoad());
  return r?.data ?? null;
}

export async function cloudSave(data: string): Promise<boolean> {
  if (!servicesSupported()) return false;
  return (await safe(() => Native.cloudSave({ data }))) !== null;
}
