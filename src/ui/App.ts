import './screens.css';
import { Capacitor } from '@capacitor/core';
import { addTowerXp, limitsFor, nextUnlockCost, roundXp, unlockNext, xpOf } from '../game/progression';
import type { Tower } from '../game/Tower';
import type { TowerId } from '../game/towerTypes';
import { Game, type SaveState, type ChallengeDef } from '../game/Game';
import { MAPS, type MapDef } from '../game/maps';
import { DIFFICULTIES, type Difficulty } from '../game/types';
import { HEROES, HERO_ORDER, type HeroId } from '../game/heroes';
import { TOWERS, TOWER_ORDER } from '../game/towers';
import { GLOOP_ORDER, GLOOPS } from '../game/gloops';
import { Renderer } from '../render/Renderer';
import { makePresentation } from '../render/presentation';
import { uiIconUrl, mapExtArt } from '../render/art';
import { audio } from '../audio/audio';
import { Hud } from './hud';
import { h, clear } from './dom';
import { setHaptics, haptic } from './haptics';
import { playIntro } from './intro';
import { MAP_EVENTS } from '../game/mapEvents';
import { defaultProfile, onProfileSaved, loadProfile, saveProfile, loadGame, saveGame, clearGame, latestSave, levelFromXp, wisdomPoints, isNew, markSeen, xpForLevel, type Profile, type SeenKind } from '../save/storage';
import { PERKS } from '../game/perks';
import { perksPage, achievementsPage, dailyPage, achievementIcon } from './meta';
import { banditsPage, banditXpStrip, unlockableTypes, type BanditsOpts } from './bandits';
import { TOWERS_BY_ROLE, roleGroups, roleCls, roleIcon, roleChip, roleName, towerRoleCls } from './roles';
import { newlyUnlocked, bondCount, type AchievementDef } from '../game/achievements';
import { dailyFor, todayKey } from '../game/daily';
import { SYNERGIES } from '../game/synergy';
import { WIN_SHARDS, COSMETICS, grantWonderLook } from '../game/cosmetics';
import { lootPage } from './loot';
import { profilePage, framedAvatar, playerName } from './profile';
import { TITLE_BY_ID, type LookCtx } from '../game/profileLook';
import { modesPage } from './modes';
import { eventPage, timeLeftLabel } from './events';
import { initGameServices, reportAchievement, reportAllAchievements, reportScore, servicesSupported, showAchievements, showLeaderboards } from '../platform/gameServices';
import { pushProfile, syncFromCloud } from '../save/cloud';
import { claimable, currentEventState, eventChallenge, eventFor, msLeft, type EventCounters } from '../game/events';
import { campaignPage, pendingIntro, storyScene } from './campaign';
import { LEVEL_BY_ID, LEVELS, MAX_STARS, SHARDS_PER_STAR, chapterDone, chapterOf, levelChallenge, levelReward, starsFor, totalStars, type CampaignLevel, type StoryLine } from '../game/campaign';
import { BOSS_RUSH, BOSS_RUSH_SHARDS, BOSS_RUSH_XP, CHALLENGE_BY_ID, type FixedChallenge } from '../game/modes';
import { t, setLang, type LangSetting } from '../i18n';
import { softHyphens } from '../i18n/hyphen';
import {
  uiIcon,
  img,
  btn,
  roundBtn,
  backBtn,
  modal,
  bar,
  chip,
  socket,
  twinkles,
  stagger,
  countUp,
  shardIcon,
  confetti,
  restartIcon,
  fmt,
  mapImageSrc,
  prepareMapThumbs,
  towerPortraitUrl,
  heroPortraitUrl,
  starPortraitUrl,
  MEDAL,
  MEDAL_EMOJI,
  fitText,
  dec,
  bump,
  reducedMotion,
  leavePage,
  page,
  PAGE_STAGGER,
  MAP_LEVEL,
  newPill,
  levelRewards,
  rewardName,
  rewardArt,
  rewardCards,
  rewardReveal,
  dismissTopOverlay,
  type LevelReward,
} from './kit';

type Scene = 'menu' | 'maps' | 'setup' | 'game';
type AtlasTab = 'bandits' | 'heroes' | 'stars' | 'bonds';

const TIER_COLOR: Record<string, string> = { Beginner: '#43c45a', Intermediate: '#f5b81f', Advanced: '#f27a2c', Expert: '#e8344e' };
const MEDAL_DIFFS: Difficulty[] = ['easy', 'medium', 'hard', 'champion'];

/**
 * Entrance animations (rise / pop) briefly push content past a scroller's edge; re-check its
 * "more below" fade once they end so a screen that fits is not left half faded.
 */
function settleMasks(el: HTMLElement) {
  el.addEventListener('animationend', (e) => {
    const sc = (e.target as HTMLElement).closest?.('.modal-body');
    if (sc) sc.dispatchEvent(new Event('scroll'));
  });
}

export class App {
  private renderer: Renderer;
  private profile: Profile;
  private game: Game | null = null;
  private hud: Hud | null = null;
  private scene: Scene = 'menu';
  private screen: HTMLElement;
  private backdrop: HTMLElement;
  private last = performance.now();
  private devUnlock = new URLSearchParams(location.search).has('dev') || location.hash === '#dev';
  private setupDiff: Difficulty = 'easy';
  /** mirror map switch on the setup screen */
  private setupMirror = false;
  private xpGainedThisGame = 0;
  /** star shards banked this game (pops, bosses, the win bonus) */
  private shardsThisGame = 0;
  private victoryShown = new WeakSet<Game>();
  /** the campaign level just won: stars now and before (for the result screen) */
  private campaignResult: { level: CampaignLevel; stars: number; before: number } | null = null;
  /** pops of each tower at the previous round end (for per-round bandit XP) */
  private popsAtRound = new WeakMap<Tower, number>();
  /** bandit XP earned per raccoon type in the current game (shown on the result screens) */
  towerXpThisGame: Partial<Record<TowerId, number>> = {};
  /** achievements unlocked during the current game (listed on the result screens) */
  private achThisGame: AchievementDef[] = [];
  /** player level when the current game started (level-up chip on the result screens) */
  private levelAtStart = 1;
  /** the HUD tutorial is running (kept across a language switch) */
  private tutorialActive = false;
  private menuTop: HTMLElement | null = null;
  /** Escape / Android back for the page or modal open over the menu */
  private menuDismiss: (() => void) | null = null;
  private menuDock: HTMLElement | null = null;
  private rotateEl: HTMLElement;

  constructor(private root: HTMLElement) {
    this.profile = loadProfile();
    setLang(this.profile.settings.lang ?? 'auto');
    const canvas = h('canvas', { id: 'game' });
    root.append(canvas);
    this.renderer = new Renderer(canvas);
    this.renderer.outfits = this.profile.cosmetics.outfits;
    this.backdrop = this.buildBackdrop();
    root.append(this.backdrop);
    this.screen = h('div', { class: 'layer' });
    root.append(this.screen);
    this.rotateEl = this.buildRotate();
    root.append(this.rotateEl);
    this.applySettings();
    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.game && this.hud && !this.game.over && !this.hud.isModalOpen) this.hud.openPause();
      if (document.hidden) audio.ctx?.suspend();
      else audio.ctx?.resume();
    });
    const unlock = () => {
      audio.unlock();
      audio.applyVolumes();
      if (audio.music && !audio.music.playing) audio.music.start(this.scene === 'game' ? 'game' : 'menu');
    };
    // a touch only counts as a user gesture (audio may start) from its pointerup / touchend / click;
    // capture phase, so the tap's own sound already finds the context (and stopPropagation can't hide it)
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, true);
    // Escape walks back through menus (the HUD handles it in game)
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.scene !== 'game') this.back();
    });
    this.resize();
    this.showMenu();
    // the very first start opens with the intro (?intro=1 replays it)
    if (!this.profile.introSeen || new URLSearchParams(location.search).has('intro')) this.playIntro();
    prepareMapThumbs(MAPS);
    requestAnimationFrame(this.frame);
    void this.connectServices();
  }

  /**
   * Game Center / Play Games (native only): sign in, merge the cloud save into this profile, then
   * send achievements and records. Every profile save afterwards is uploaded (debounced).
   */
  private async connectServices() {
    if (!servicesSupported()) return;
    onProfileSaved((p) => pushProfile(p));
    await initGameServices();
    const merged = await syncFromCloud(this.profile, defaultProfile);
    if (merged) {
      Object.assign(this.profile, merged);
      this.renderer.outfits = this.profile.cosmetics.outfits;
      saveProfile(this.profile);
      this.refreshMenu();
    }
    reportAllAchievements(this.profile.achievements);
    this.reportScores();
  }

  /** Leaderboard records (only sent when they beat what this start already sent). */
  private reportScores() {
    const p = this.profile;
    reportScore('campaign_stars', totalStars(p.campaign));
    reportScore('boss_rush', p.bossRushBest);
    reportScore('best_round', p.stats.bestRound);
    reportScore('stars_shattered', p.stats.pops);
  }

  get level() {
    return levelFromXp(this.profile.xp).level;
  }

  /** "Rotate your device" overlay for portrait phones (rebuilt when the language changes). */
  private buildRotate(): HTMLElement {
    const phone =
      '<svg viewBox="0 0 64 100" width="100%" height="100%" aria-hidden="true"><rect x="7" y="5" width="50" height="90" rx="11" fill="#2c2163" stroke="#120a2b" stroke-width="7"/><rect x="7" y="5" width="50" height="90" rx="11" fill="none" stroke="#fff6e0" stroke-width="3"/><rect x="14" y="15" width="36" height="64" rx="4" fill="#5fd3ff"/><path d="M18 70 30 50l7 9 5-6 6 17z" fill="#8f7bff"/><circle cx="40" cy="27" r="5" fill="#ffcf3f"/><circle cx="32" cy="87" r="3" fill="#fff6e0"/></svg>';
    return h('div', { class: 'rotate' }, h('div', null, h('div', { class: 'phone', html: phone }), h('p', null, t('Rotate your device to landscape to play'))));
  }

  /** Android back button / Escape-like navigation. */
  back() {
    // a level-up reveal or a confirm dialog closes first
    if (dismissTopOverlay()) return;
    const modalEl = this.root.querySelector('.modal-wrap');
    if (this.scene === 'game' && this.hud) {
      if (this.hud.isModalOpen) this.hud.dismissModal();
      else this.hud.openPause();
      return;
    }
    if (modalEl) {
      // pages and modals opened from the menu close through their own handler (a page may
      // return to the page it was opened from)
      const dismiss = this.menuDismiss;
      if (dismiss && !modalEl.classList.contains('leaving')) {
        audio.play('click');
        dismiss();
        return;
      }
      modalEl.remove();
      this.menuDismiss = null;
      this.coverMenu(false);
      if (this.scene === 'menu') this.refreshMenu();
      return;
    }
    if (this.scene === 'setup') this.showMaps();
    else if (this.scene === 'maps') this.showMenu();
  }

  /** App moved to the background: pause and persist progress. */
  onBackground() {
    if (this.game && this.hud && !this.game.over && !this.hud.isModalOpen) this.hud.openPause();
    if (this.game) this.trackStats(this.game);
    saveProfile(this.profile);
    pushProfile(this.profile, true);
    this.reportScores();
  }

  private applySettings() {
    const s = this.profile.settings;
    setLang(s.lang ?? 'auto');
    audio.sfxVolume = s.sfx;
    audio.musicVolume = s.music;
    audio.lowPower = s.reducedEffects;
    audio.applyVolumes();
    setHaptics(s.haptics);
    this.renderer.reducedEffects = s.reducedEffects;
    this.renderer.particles.reduced = s.reducedEffects;
    document.documentElement.classList.toggle('reduce-fx', s.reducedEffects);
    if (this.hud) this.hud.showFps = s.showFps;
  }

  private resize() {
    const w = window.innerWidth;
    const hgt = window.innerHeight;
    this.renderer.insetRight = this.scene === 'game' && this.hud ? this.hud.sidebarWidth : 0;
    this.renderer.resize(w, hgt, window.devicePixelRatio || 1);
  }

  private slowFrames = 0;
  private statTimer = 0;
  private frame = (now: number) => {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    // adaptive quality if the device struggles for a few seconds: a 3x phone first renders at 2x
    // (silently, 2.25x fewer pixels), then effects are reduced
    if (!this.renderer.reducedEffects && this.scene === 'game') {
      this.slowFrames = dt > 1 / 38 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2);
      if (this.slowFrames > 180) {
        this.slowFrames = 0;
        if (this.renderer.dpr > 2 && this.renderer.dprCap === null) {
          this.renderer.maxDpr = 2;
          this.resize();
        } else {
          this.renderer.reducedEffects = true;
          this.renderer.particles.reduced = true;
          audio.lowPower = true;
          this.hud?.toast(t('Effects reduced to keep the game smooth'), 2200);
        }
      }
    }
    if (this.scene === 'game' && this.game) {
      // boss moments run the game in slow motion for a beat (the renderer's cinematic camera)
      this.game.update(dt * this.renderer.timeScale);
      this.hud?.update(dt);
      this.statTimer -= dt;
      if (this.statTimer <= 0) {
        this.statTimer = 1.5;
        this.trackStats(this.game);
        if (!this.game.sandbox) this.claimAchievements(this.game);
      }
      if (audio.music) {
        audio.music.intensity = this.game.roundActive ? (this.game.enemies.some((e) => e.def.boss) ? 2 : 1) : 0;
      }
      this.renderer.render(this.game.paused ? 0 : dt);
    }
    // menus sit on the painted key art; the canvas is idle there (saves battery)
    requestAnimationFrame(this.frame);
  };

  // -------------------------------------------------------------------------------------------
  // Backdrop (painted key art behind every menu screen)
  // -------------------------------------------------------------------------------------------

  private buildBackdrop(): HTMLElement {
    const url = uiIconUrl('keyart');
    return h('div', { class: 'backdrop', 'aria-hidden': 'true' }, url ? img(url, 'bd-img') : null, h('div', { class: 'bd-dim' }), twinkles(24, 5, 18));
  }

  private setBackdrop(mode: 'menu' | 'dim' | 'off') {
    this.backdrop.classList.toggle('hidden', mode === 'off');
    this.backdrop.classList.toggle('dim', mode === 'dim');
  }

  // -------------------------------------------------------------------------------------------
  // Scenes
  // -------------------------------------------------------------------------------------------

  private setScreen(el: HTMLElement) {
    clear(this.screen);
    // a page or modal open over the old screen is gone with it
    this.menuDismiss = null;
    this.coverMenu(false);
    this.screen.append(el);
  }

  private endGame() {
    this.hud?.destroy();
    this.hud = null;
    this.game = null;
    this.renderer.setGame(null);
  }

  /** The first-start intro over the menu; the menu plays its entrance again when it ends. */
  playIntro() {
    playIntro(this.root, () => {
      if (!this.profile.introSeen) {
        this.profile.introSeen = true;
        saveProfile(this.profile);
      }
      if (this.scene === 'menu') this.showMenu();
    });
  }

  private tap(fn: () => void) {
    return () => {
      audio.play('click');
      fn();
    };
  }

  showMenu() {
    this.endGame();
    this.scene = 'menu';
    this.setBackdrop('menu');
    this.resize();
    audio.music?.start('menu');
    const save = latestSave();
    const logoUrl = uiIconUrl('logo');
    const logo = h(
      'div',
      { class: 'menu-logo' },
      h(
        'div',
        { class: 'logo-in' },
        logoUrl ? img(logoUrl, '', 'Star Bandits') : h('div', { class: 'wordmark t-title' }, 'STAR', h('br'), 'BANDITS'),
        logoUrl ? h('div', { class: 'sheen', style: `-webkit-mask-image:url("${logoUrl}");mask-image:url("${logoUrl}")` }) : null,
      ),
    );
    const cta = h('div', { class: 'menu-cta' });
    if (save) {
      const m = MAPS.find((x) => x.id === save.mapId);
      if (m) {
        const resume = btn(t('Continue'), 'blue', this.tap(() => this.resume(save)), { cls: 'resume', icon: img(mapImageSrc(m), 'thumb'), sub: `${t(m.name)} · ${t('Round {n}', { n: save.round })}` });
        cta.append(resume);
      }
    }
    const play = btn(t('PLAY'), 'green', () => this.showMaps(), { size: 'big', cls: 'cta-play glint', icon: uiIcon('play', '▶') });
    const stars = totalStars(this.profile.campaign);
    const camp = btn(t('Campaign'), 'gold', this.tap(() => this.openCampaign()), { cls: 'cta-camp', icon: uiIcon('globe', '🗺️'), sub: `★ ${stars} / ${MAX_STARS}` });
    cta.append(camp, h('div', { style: 'position:relative;display:flex' }, h('div', { class: 'cta-halo' }), play));
    stagger([...cta.children] as HTMLElement[], 'anim-rise', 3);
    this.menuTop = this.buildMenuTop(true);
    this.menuDock = this.buildMenuDock(true);
    this.setScreen(h('div', { class: 'screen menu' }, logo, this.menuTop, this.menuDock, cta));
    // level-ups not celebrated yet (a game left before its result screen) wait for the menu entrance
    this.queueReveal(900);
  }

  /** Rebuilds the badges/level after a modal changed them, without replaying entrance animations. */
  private refreshMenu() {
    if (this.scene !== 'menu' || !this.menuTop || !this.menuDock) return;
    const top = this.buildMenuTop(false);
    const dock = this.buildMenuDock(false);
    this.menuTop.replaceWith(top);
    this.menuDock.replaceWith(dock);
    this.menuTop = top;
    this.menuDock = dock;
    // after claiming achievements (their XP can bring a level) or a page that changed the profile
    this.queueReveal();
  }

  private buildMenuTop(animate: boolean): HTMLElement {
    const badge = this.levelBadge();
    // the gear speaks for itself: no label under it (the button keeps its accessible name)
    const gear = roundBtn(uiIcon('gear', '⚙️'), t('Settings'), this.tap(() => this.openSettings()), null, 'gear-btn no-label');
    // this week's event: a pill with its name and the time left
    const wk = this.weekly();
    const ev = eventFor(wk.week);
    const evBadge = this.eventBadge();
    const evBtn = h(
      'button',
      { class: 'event-btn', type: 'button', style: `--ev:${ev.color}`, title: t('Weekly Event') + ': ' + t(ev.name) },
      uiIcon('target', '🎯'),
      h('span', { class: 'evb-text' }, h('small', null, t('Weekly Event')), h('b', { class: 't-outline' }, t(ev.name)), h('span', { class: 'evb-time' }, timeLeftLabel(msLeft()))),
      typeof evBadge === 'string' ? h('span', { class: 'badge' }, evBadge) : evBadge,
    );
    evBtn.addEventListener('click', this.tap(() => this.openEvent()));
    const look = this.profile.look;
    const me = h(
      'button',
      { class: 'profile-chip', type: 'button', title: t('Profile'), 'aria-label': `${t('Profile')}: ${playerName(look)}` },
      framedAvatar(look.avatar, look.frame),
      h('span', { class: 'pc-text' }, h('b', { class: 't-outline' }, playerName(look)), h('small', null, t(TITLE_BY_ID[look.title]?.name ?? 'Rookie Bandit'))),
    );
    me.addEventListener('click', this.tap(() => this.openProfile()));
    const top = h('div', { class: 'menu-top' }, me, evBtn, badge, gear);
    if (animate) stagger([me, evBtn, badge, gear], 'anim-drop', 1);
    return top;
  }

  /** Menu: player level star with an XP ring and the icon of the next reward (tap: level info). */
  private levelBadge(): HTMLElement {
    const lv = levelFromXp(this.profile.xp);
    const next = levelRewards(lv.level, lv.level + 1);
    const pick = next.find((r) => r.kind !== 'wisdom') ?? next[0] ?? null;
    const label = `${t('Player level {n}', { n: lv.level })}: ${fmt(lv.into)} / ${fmt(lv.need)} XP` + (pick ? ` · ${t('Next: {name}', { name: rewardName(pick) })}` : '');
    const b = h(
      'button',
      { class: 'lvl-badge', type: 'button', style: `--xp:${((lv.into / lv.need) * 100).toFixed(1)}%`, title: label, 'aria-label': label },
      h('span', { class: 'lvl-ring', 'aria-hidden': 'true' }),
      h('span', { class: 'lvl-badge-star' }, uiIcon('xp', '⭐'), h('b', { class: 't-num' }, String(lv.level))),
      pick ? h('span', { class: 'lvl-next', 'aria-hidden': 'true' }, rewardArt(pick)) : null,
    );
    b.addEventListener('click', this.tap(() => this.openLevelInfo()));
    return b;
  }

  /** Level info (from the menu badge): XP to the next level and what it brings. */
  private openLevelInfo() {
    const host = this.modalHost();
    const lv = levelFromXp(this.profile.xp);
    const next = { level: lv.level + 1, list: levelRewards(lv.level, lv.level + 1) };
    const toNext = xpForLevel(next.level) - this.profile.xp;
    const cards = rewardCards(next.list, { pill: 'level' });
    stagger(cards, 'anim-pop', 2);
    const close = () => {
      host.close();
      this.refreshMenu();
    };
    const m = modal(
      { title: t('Player level {n}', { n: lv.level }), color: 'purple', icon: uiIcon('xp', '⭐'), size: 'narrow', cls: 'lvl-info', onClose: this.tap(close) },
      [
        h(
          'div',
          { class: 'lvl-info-xp' },
          h('span', { class: 'lvl-info-star' }, uiIcon('xp', '⭐'), h('b', { class: 't-num' }, String(lv.level))),
          h('div', { class: 'lvl-info-bar' }, bar(lv.into / lv.need, '', `${fmt(lv.into)} / ${fmt(lv.need)} XP`, 20), h('small', null, t('{xp} XP to level {n}', { xp: fmt(toNext), n: next.level }))),
        ),
        cards.length ? h('div', { class: 'lvl-info-next' }, h('span', { class: 't-up' }, t('Level {n} brings', { n: next.level })), h('div', { class: 'rv-cards' }, ...cards)) : null,
        h('p', { class: 'page-note' }, uiIcon('info', 'ℹ️'), h('span', null, t('Earn XP by finishing rounds, winning medals, daily challenges and achievements.'))),
      ],
      [btn(t('Great!'), 'green', this.tap(close))],
    );
    host.open(m, close);
  }

  /**
   * Level-ups the player has not seen celebrated yet (claimed achievements, a game left before its
   * result screen): one reveal on the menu, once no page covers it.
   */
  private revealTimer = 0;
  private queueReveal(delay = 450) {
    clearTimeout(this.revealTimer);
    this.revealTimer = window.setTimeout(() => {
      if (this.scene !== 'menu' || this.screen.querySelector('.modal-wrap') || this.root.querySelector('.reveal-wrap')) return;
      this.revealLevels(() => this.refreshMenu());
    }, delay);
  }

  /** Shows the level-up reveal for the levels since the last one (if they bring anything). */
  private revealLevels(onClose?: () => void, onBandits?: (r: LevelReward) => void): boolean {
    const lv = this.level;
    const from = this.profile.revealed;
    if (lv <= from) return false;
    this.profile.revealed = lv;
    saveProfile(this.profile);
    const el = rewardReveal(this.root, from, lv, {
      onClose,
      onBandits: onBandits ?? ((r) => this.openBandits(r.kind === 'hero' ? { heroId: r.id as HeroId } : { towerId: r.id as TowerId })),
    });
    return !!el;
  }

  /** NEW for a bandit / hero / map unlocked by player level and not looked at yet (never in dev mode's extra unlocks). */
  isNew(kind: SeenKind, id: string): boolean {
    const lv = kind === 'tower' ? TOWERS[id as TowerId].unlock : kind === 'hero' ? HEROES[id as HeroId].unlock : MAP_LEVEL[id] ?? 1;
    return isNew(this.profile, kind, id, lv);
  }

  markSeen(kind: SeenKind, id: string): boolean {
    return markSeen(this.profile, kind, id);
  }

  /** Daily badge: a dot while today's challenge is open, a countdown to the next one once it is done. */
  private dailyBadge(): HTMLElement {
    if (!this.profile.dailyDone[todayKey()]) return h('span', { class: 'badge-dot', title: t('New daily challenge') });
    const el = h('span', { class: 'badge-timer' });
    const paint = () => {
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
      const min = Math.max(1, Math.ceil((next - now.getTime()) / 60000));
      el.textContent = min >= 60 ? t('{n} h', { n: Math.floor(min / 60) }) : t('{n} min', { n: min });
      el.title = t('Next daily challenge in {t}', { t: el.textContent });
    };
    paint();
    const id = window.setInterval(() => (el.isConnected ? paint() : clearInterval(id)), 30000);
    return el;
  }

  private buildMenuDock(animate: boolean): HTMLElement {
    const p = this.profile;
    // badge rule: red counts only for something to claim or spend, NEW for content, a dot / countdown for the daily
    const pts = p.perks.length < PERKS.length ? wisdomPoints(p) : 0;
    const unseen = newlyUnlocked(p, null).length;
    const unlockable = unlockableTypes(p).length;
    const newBandit = TOWER_ORDER.some((id) => this.isNew('tower', id)) || HERO_ORDER.some((id) => this.isNew('hero', id));
    const bandits = roundBtn(uiIcon('mask', '🦝'), t('Bandits'), this.tap(() => this.openBandits()), unlockable > 0 ? String(unlockable) : newBandit ? newPill('badge-new') : null, 'bandits-btn');
    const items = [
      bandits,
      roundBtn(uiIcon('calendar', '📅'), t('Daily'), this.tap(() => this.openDaily()), this.dailyBadge()),
      roundBtn(uiIcon('crown', '👑'), t('Modes'), this.tap(() => this.openModes()), null, 'modes-btn'),
      roundBtn(uiIcon('lantern', '🧠'), t('Wisdom'), this.tap(() => this.openPerks()), pts > 0 ? String(pts) : null),
      roundBtn(uiIcon('trophy', '🏅'), t('Achievements'), this.tap(() => this.openAchievements()), unseen > 0 ? String(unseen) : null),
      roundBtn(uiIcon('book', '📖'), t('Star Atlas'), this.tap(() => this.openCodex())),
      roundBtn(shardIcon(), t('Star Loot'), this.tap(() => this.openLoot()), this.lootBadge(), 'loot-btn'),
    ];
    if (animate) stagger(items, 'anim-rise', 4);
    return h('div', { class: 'menu-dock' }, ...items);
  }

  private mapUnlocked(m: MapDef) {
    return this.devUnlock || this.level >= (MAP_LEVEL[m.id] ?? 1);
  }

  private topbar(title: string, onBack: () => void, ...right: (HTMLElement | null)[]) {
    return h('div', { class: 'topbar' }, backBtn(this.tap(onBack)), h('h1', { class: 't-title anim-fade' }, title), h('div', { class: 'spacer' }), ...right);
  }

  private medalIcon(d: Difficulty, cls = '') {
    return d === 'sandbox' ? uiIcon('sack', MEDAL_EMOJI.sandbox, cls) : uiIcon(MEDAL[d], MEDAL_EMOJI[d], cls);
  }

  /** Newest saved game on a map (any difficulty but sandbox). */
  private mapSave(m: MapDef): SaveState | null {
    let best: SaveState | null = null;
    for (const d of MEDAL_DIFFS) {
      const s = loadGame(m.id, d);
      if (s && (!best || s.savedAt > best.savedAt)) best = s;
    }
    return best;
  }

  showMaps() {
    this.scene = 'maps';
    audio.play('transition');
    this.setBackdrop('dim');
    const grid = h('div', { class: 'map-grid' });
    let medalCount = 0;
    const maps = [...MAPS].sort((a, b) => (MAP_LEVEL[a.id] ?? 9) - (MAP_LEVEL[b.id] ?? 9));
    const cards: HTMLElement[] = [];
    const level = this.level;
    for (const m of maps) {
      const need = MAP_LEVEL[m.id] ?? 1;
      const unlocked = this.mapUnlocked(m);
      const medals = h('div', { class: 'mc-medals' });
      for (const d of MEDAL_DIFFS) {
        const got = !!this.profile.medals[m.id]?.[d];
        if (got) medalCount++;
        const ic = this.medalIcon(d, got ? 'got' : 'off');
        ic.setAttribute('title', t(DIFFICULTIES[d].name));
        medals.append(ic);
      }
      // corner chips: NEW, a game to continue, or the record towards the next medal
      const save = unlocked ? this.mapSave(m) : null;
      const chips = h('div', { class: 'mc-chips' });
      if (save) chips.append(chip(uiIcon('play', '▶'), h('span', null, h('span', { class: 'mc-cont' }, t('Resume') + ' · '), t('Round {n}', { n: save.round })), 'blue mc-chip'));
      else if (unlocked && this.isNew('map', m.id)) chips.append(newPill());
      else if (unlocked) {
        const d = MEDAL_DIFFS.find((x) => !this.profile.medals[m.id]?.[x]);
        const best = d ? this.profile.bestRounds[m.id]?.[d] ?? 0 : 0;
        if (d && best > 0) chips.append(chip(uiIcon(MEDAL[d], MEDAL_EMOJI[d]), t('Record {a}/{b}', { a: best, b: DIFFICULTIES[d].endRound }), 'dark mc-chip'));
      }
      let lock: HTMLElement | null = null;
      if (!unlocked) {
        const left = need - level;
        const frac = this.profile.xp / Math.max(1, xpForLevel(need));
        lock = h(
          'div',
          { class: 'mc-lock' },
          uiIcon('lock', '🔒'),
          h('div', { class: 'mc-need' }, h('b', null, left === 1 ? t('1 more level') : t('{n} more levels', { n: left })), bar(frac, 'gold', undefined, 9)),
        );
      }
      const card = h(
        'button',
        { class: 'mapcard' + (unlocked ? '' : ' locked'), type: 'button', 'aria-label': unlocked ? t(m.name) : `${t(m.name)} · ${t('Unlocks at level {n}', { n: need })}` },
        img(mapImageSrc(m), 'mc-img', t(m.name)),
        h('div', { class: 'mc-shade' }),
        h('div', { class: 'mc-tier', style: `--tc:${TIER_COLOR[m.tier]}` }, t(m.tier)),
        chips.childElementCount ? chips : null,
        lock,
        h('div', { class: 'mc-foot' }, h('div', { class: 'mc-name t-outline' }, t(m.name)), medals),
      );
      card.addEventListener('click', () => {
        if (!unlocked) {
          audio.play('locked');
          card.classList.remove('shake');
          void card.offsetWidth;
          card.classList.add('shake');
          return;
        }
        this.markSeen('map', m.id);
        // a game in progress: the setup opens on its difficulty (with "Continue" as the big button)
        if (save) this.setupDiff = save.difficulty;
        this.showSetup(m);
      });
      cards.push(card);
      grid.append(card);
    }
    stagger(cards, 'anim-rise', 1);
    const total = h('div', { class: 'pill medal-total anim-fade', title: t('Medals') }, uiIcon('medal3', '🥇'), h('span', null, `${medalCount}/${MAPS.length * MEDAL_DIFFS.length}`));
    this.setScreen(h('div', { class: 'screen maps' }, this.topbar(t('Choose a map'), () => this.showMenu(), total), grid));
  }

  private lastSetupMap: MapDef = MAPS[0];
  showSetup(m: MapDef) {
    this.scene = 'setup';
    this.lastSetupMap = m;
    // screens taller than 16:9 (tablets) show terrain above / below the world: fetch the map's
    // extended painting now, so it is ready when the game starts
    if (window.innerHeight > window.innerWidth * 0.6) mapExtArt(m.id);
    audio.play('transition');
    this.setBackdrop('dim');
    const level = this.level;

    // left: painted map, description, bandit roster (the ones still to come share one chip)
    const roster = h('div', { class: 'roster-icons' });
    let unlockedCount = 0;
    const lockedLv: number[] = [];
    for (const id of TOWERS_BY_ROLE) {
      const def = TOWERS[id];
      const open = this.devUnlock || level >= def.unlock;
      if (!open) {
        lockedLv.push(def.unlock);
        continue;
      }
      unlockedCount++;
      const label = `${t(def.name)} · ${roleName(def.role)}`;
      roster.append(h('div', { class: `roster-icon role-disc ${roleCls(def.role)}`, title: label, role: 'img', 'aria-label': label }, img(towerPortraitUrl(id), '', ''), this.isNew('tower', id) ? newPill('sm') : null));
    }
    if (lockedLv.length) {
      const a = Math.min(...lockedLv);
      const b = Math.max(...lockedLv);
      const lv = a === b ? t('from Lv {a}', { a }) : t('from Lv {a}–{b}', { a, b });
      const label = `+${lockedLv.length} ${lv}`;
      roster.append(h('div', { class: 'roster-more', style: `grid-column:span ${Math.min(lockedLv.length, 9)}`, title: label, role: 'img', 'aria-label': label }, uiIcon('lock', '🔒'), h('b', null, `+${lockedLv.length}`), h('span', { class: 'rm-lv' }, lv)));
    }
    const left = h(
      'div',
      { class: 'setup-col' },
      h('div', { class: 'setup-map anim-rise', style: '--i:1' }, img(mapImageSrc(m), '', t(m.name)), h('div', { class: 'mc-tier', style: `--tc:${TIER_COLOR[m.tier]}` }, t(m.tier))),
      h(
        'p',
        { class: 'setup-desc anim-rise', style: '--i:2' },
        t(m.desc),
        MAP_EVENTS[m.id] ? h('span', { class: 'setup-event' }, ' ', t('Every 5th round: {name}', { name: t(MAP_EVENTS[m.id].name) })) : null,
        m.shift ? h('span', { class: 'setup-event' }, ' ', t('Moving paths: the route switches every {n} rounds.', { n: m.shift.every })) : null,
      ),
      h('div', { class: 'roster well anim-rise', style: '--i:3' }, h('div', { class: 'roster-head' }, h('span', { class: 't-up' }, t('Bandits')), chip(null, `${unlockedCount}/${TOWER_ORDER.length}`)), roster),
    );

    // right: difficulty, hero, start
    const diffs = h('div', { class: 'diff-row' });
    const diffDesc = h('div', { class: 'diff-desc well' });
    const heroes = h('div', { class: 'hero-row' });
    const actions = h('div', { class: 'setup-actions' });
    const render = (first: boolean) => {
      clear(diffs);
      const order: Difficulty[] = ['easy', 'medium', 'hard', 'champion', 'sandbox'];
      const tiles = order.map((d) => {
        const def = DIFFICULTIES[d];
        const got = d === 'sandbox' || !!this.profile.medals[m.id]?.[d];
        const tile = h(
          'button',
          { class: 'tile diff-tile ' + d + (this.setupDiff === d ? ' sel' : '') + (got ? ' got' : ''), type: 'button', style: `--dc:${def.color}`, 'aria-pressed': String(this.setupDiff === d) },
          this.medalIcon(d, 'medal'),
          fitText(h('span', { class: 'dname t-outline' }, t(def.name)), 0.8, false),
          got && d !== 'sandbox' ? uiIcon('check', '✔', 'got-mark') : null,
        );
        tile.addEventListener('click', () => {
          if (this.setupDiff === d) return;
          this.setupDiff = d;
          audio.play('tab');
          render(false);
        });
        return tile;
      });
      diffs.append(...tiles);
      const sel = DIFFICULTIES[this.setupDiff];
      clear(diffDesc);
      diffDesc.style.setProperty('--dc', sel.color);
      diffDesc.append(h('span', { class: 'dot' }), h('span', null, t(sel.desc)));

      clear(heroes);
      const heroTiles = HERO_ORDER.map((id) => {
        const def = HEROES[id];
        const locked = !this.devUnlock && level < def.unlock;
        const sel = this.profile.heroId === id;
        const fresh = !locked && this.isNew('hero', id);
        // name + title on the tile (two lines); the description sits behind the info button
        const c = h(
          'button',
          { class: 'tile hero-tile role-tint role-hero' + (sel ? ' sel' : '') + (locked ? ' locked' : ''), type: 'button', 'aria-pressed': String(sel) },
          h('div', { class: 'portrait role-disc' }, img(heroPortraitUrl(id, 1), '', t(def.name))),
          h('div', { class: 'hero-text' }, h('b', { class: 't-outline' }, t(def.name)), locked ? chip(uiIcon('lock', '🔒'), t('Level {n}', { n: def.unlock }), 'dark') : h('small', null, t(def.title))),
          sel ? uiIcon('check', '✔', 'sel-mark') : null,
          fresh ? newPill('sm') : null,
        );
        c.addEventListener('click', () => {
          if (locked) {
            audio.play('locked');
            return;
          }
          this.markSeen('hero', id);
          if (sel) {
            if (fresh) render(false);
            return;
          }
          this.profile.heroId = id;
          saveProfile(this.profile);
          audio.play('tab');
          render(false);
        });
        const info = h('button', { class: 'hero-info', type: 'button', title: t('About {name}', { name: t(def.name) }), 'aria-label': t('About {name}', { name: t(def.name) }) }, uiIcon('info', 'ℹ️'));
        info.addEventListener('click', this.tap(() => this.heroInfo(id, locked, () => render(false))));
        return h('div', { class: 'hero-cell' }, c, info);
      });
      heroes.append(...heroTiles);

      clear(actions);
      const existing = this.setupDiff !== 'sandbox' ? loadGame(m.id, this.setupDiff) : null;
      const heroId = this.profile.heroId;
      const face = h('span', { class: 'start-face role-disc role-hero', 'aria-hidden': 'true' }, img(heroPortraitUrl(heroId, 1), '', ''));
      const start = () => this.startGame(m.id, this.setupDiff, this.profile.heroId, undefined, this.setupMirror);
      const mirror = btn(t('Mirror map'), this.setupMirror ? 'purple' : 'dark', () => {
        audio.play('tab');
        this.setupMirror = !this.setupMirror;
        bg.classList.toggle('mirror', this.setupMirror);
        render(false);
      }, { cls: 'mirror-btn' + (this.setupMirror ? ' on' : ''), icon: h('span', { class: 'mirror-ico', 'aria-hidden': 'true' }, '⇄') });
      mirror.title = t('Play the map flipped left to right: the stars come from the other side.');
      actions.append(mirror);
      if (existing) {
        actions.append(
          btn(t('New game'), 'dark', start, { cls: 'new-game' }),
          btn(t('Continue'), 'green', this.tap(() => this.resume(existing)), { size: 'big', cls: 'start glint', icon: face, sub: t('Round {n}', { n: existing.round }) }),
        );
      } else actions.append(btn(t("Let's go!"), 'green', start, { size: 'big', cls: 'start glint', icon: face }));
      if (first) {
        stagger(tiles, 'anim-pop', 2);
        stagger(heroTiles, 'anim-rise', 6);
        stagger([...actions.children] as HTMLElement[], 'anim-rise', 8);
      }
    };
    render(true);
    const right = h(
      'div',
      { class: 'setup-col' },
      h('div', { class: 'sec-title' }, h('span', { class: 't-up' }, t('Difficulty'))),
      diffs,
      diffDesc,
      h('div', { class: 'sec-title' }, h('span', { class: 't-up' }, t('Hero'))),
      heroes,
      actions,
    );
    // the chosen map, blurred, behind everything
    const bg = h('div', { class: 'setup-bg' + (this.setupMirror ? ' mirror' : ''), 'aria-hidden': 'true' }, img(mapImageSrc(m), '', ''));
    this.setScreen(h('div', { class: 'screen setup-screen' }, bg, this.topbar(t(m.name), () => this.showMaps()), h('div', { class: 'setup' }, left, right)));
  }

  /** A hero's description (setup info button), with "Choose" when it can be picked. */
  private heroInfo(id: HeroId, locked: boolean, changed: () => void) {
    const host = this.modalHost();
    const def = HEROES[id];
    const close = () => host.close();
    const choose =
      !locked && this.profile.heroId !== id
        ? btn(t('Choose'), 'green', () => {
            audio.play('click');
            this.profile.heroId = id;
            this.markSeen('hero', id);
            saveProfile(this.profile);
            close();
            changed();
          }, { icon: uiIcon('check', '✔') })
        : null;
    const m = modal(
      { title: t(def.name), color: 'gold', size: 'narrow', cls: 'hero-info-modal', onClose: this.tap(close) },
      [
        h(
          'div',
          { class: 'hero-info-body' },
          h('div', { class: 'portrait role-disc role-hero' }, img(heroPortraitUrl(id, 1), '', t(def.name))),
          h('div', { class: 'hero-info-text' }, h('b', { class: 't-outline' }, t(def.title)), h('p', null, softHyphens(t(def.desc))), locked ? chip(uiIcon('lock', '🔒'), t('Unlocks at level {n}', { n: def.unlock }), 'dark') : null),
        ),
      ],
      [btn(t('Close'), 'dark', this.tap(close)), choose],
    );
    host.open(m, close);
  }

  // -------------------------------------------------------------------------------------------
  // Game
  // -------------------------------------------------------------------------------------------

  startGame(mapId: string, diff: Difficulty, heroId: HeroId | null, challenge?: ChallengeDef, mirror = false) {
    if (!challenge) clearGame(mapId, diff);
    // daily challenges are the same for everyone, so permanent perks are switched off there
    // (campaign levels are the player's own journey: perks and upgrade unlocks apply there)
    const fixed = !!challenge && !challenge.campaign;
    const perks = diff === 'sandbox' || fixed ? [] : [...this.profile.perks];
    // bandit progression: only unlocked upgrade tiers can be bought (everything is open in sandbox, dev mode and dailies)
    const upgradeLimits = limitsFor(this.profile, this.devUnlock || diff === 'sandbox' || fixed);
    const g = new Game({ mapId, difficulty: diff, heroId: challenge?.noHero ? null : heroId, perks, challenge, upgradeLimits, mirror });
    this.enterGame(g);
  }

  private startDaily() {
    const d = dailyFor(todayKey());
    this.startGame(d.mapId, d.difficulty, this.profile.heroId, d.challenge);
  }

  // -------------------------------------------------------------------------------------------
  // Full-screen pages (Bandits, Daily, Wisdom, Achievements, Star Atlas)
  // -------------------------------------------------------------------------------------------

  /**
   * Opens a full-screen page. Back (button, Escape, Android back) runs `back` when the page was
   * opened from somewhere else (Star Atlas, a result screen), otherwise the page slides away to
   * the menu.
   */
  private openPage(build: (close: () => void) => HTMLElement, back?: () => void) {
    const host = this.modalHost();
    let el: HTMLElement | null = null;
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      if (back) {
        back();
        // `back` normally replaces the page (another page, the result screen); if not, close it
        if (el?.isConnected) host.close();
      } else host.leave(() => this.refreshMenu());
    };
    el = build(this.tap(close));
    host.open(el, close);
    return el;
  }

  /** Player level (star + bar) for page headers. */
  private levelPill(): HTMLElement {
    const lv = levelFromXp(this.profile.xp);
    const label = `${t('Player level {n}', { n: lv.level })}: ${fmt(lv.into)} / ${fmt(lv.need)} XP`;
    return h(
      'div',
      { class: 'pill lvl-pill', title: label, role: 'img', 'aria-label': label },
      h('span', { class: 'lvl-pill-star' }, uiIcon('xp', '⭐'), h('b', null, String(lv.level))),
      h('span', { class: 'pill-meter' }, h('small', null, `${fmt(lv.into)} / ${fmt(lv.need)} XP`), bar(lv.into / lv.need)),
    );
  }

  private openPerks() {
    this.openPage((close) => perksPage(this.profile, close, () => {}));
  }

  /** Red count on Star Loot: looks the player can afford and does not own yet. */
  private lootBadge(): string | null {
    const c = this.profile.cosmetics;
    const n = COSMETICS.filter((x) => !x.event && !c.owned.includes(x.id) && x.price <= c.shards).length;
    return n > 0 ? String(n) : null;
  }

  private openModes() {
    const host = this.modalHost();
    this.openPage((close) =>
      modesPage({
        profile: this.profile,
        level: this.level,
        dev: this.devUnlock,
        close,
        startBossRush: (mapId: string) => {
          audio.play('click');
          host.close();
          this.startGame(mapId, 'medium', this.profile.heroId, BOSS_RUSH);
        },
        startChallenge: (c: FixedChallenge) => {
          audio.play('click');
          host.close();
          this.startGame(c.mapId, c.difficulty, this.profile.heroId, c.challenge, c.mirror);
        },
      }),
    );
  }

  /** Lifetime counters the weekly goals are measured against. */
  private eventCounters(): EventCounters {
    const st = this.profile.stats;
    return { pops: st.pops, bosses: st.bossesPopped, golden: st.golden ?? 0, wins: st.wins };
  }

  /** This week's event progress (a new week starts fresh from the current counters). */
  private weekly() {
    const s = currentEventState(this.profile.weekly, this.eventCounters());
    if (s !== this.profile.weekly) {
      this.profile.weekly = s;
      saveProfile(this.profile);
    }
    return s;
  }

  /** Event button badge: goals to claim (count), or a dot while the event game is not won. */
  private eventBadge(): string | HTMLElement | null {
    const s = this.weekly();
    const n = claimable(eventFor(s.week), s, this.eventCounters()).length;
    if (n) return String(n);
    return s.eventWon ? null : h('span', { class: 'badge-dot' });
  }

  private openEvent() {
    const host = this.modalHost();
    const s = this.weekly();
    const ev = eventFor(s.week);
    this.openPage((close) =>
      eventPage({
        profile: this.profile,
        event: ev,
        state: s,
        counters: this.eventCounters(),
        close,
        onChange: () => (this.renderer.outfits = this.profile.cosmetics.outfits),
        play: this.tap(() => {
          host.close();
          this.startGame(ev.mapId, ev.difficulty, this.profile.heroId, eventChallenge(ev, s.week));
        }),
      }),
    );
  }

  /** Campaign world map; the chapter intro of the next level plays the first time. */
  openCampaign() {
    const host = this.modalHost();
    this.openPage((close) =>
      campaignPage({
        profile: this.profile,
        close,
        play: (lv) => {
          audio.play('click');
          host.close();
          this.startCampaign(lv);
        },
        story: (lines, key, then) => this.playStory(lines, key, then),
      }),
    );
    const ch = pendingIntro(this.profile);
    if (ch) this.playStory(ch.intro, ch.id + ':intro', () => {});
  }

  /** A story scene on top of everything; `key` marks it seen. */
  private playStory(lines: StoryLine[], key: string, then: () => void) {
    if (!this.profile.story.includes(key)) {
      this.profile.story.push(key);
      saveProfile(this.profile);
    }
    storyScene(this.root, lines, then);
  }

  startCampaign(lv: CampaignLevel) {
    this.startGame(lv.mapId, lv.difficulty, this.profile.heroId, levelChallenge(lv));
  }

  private openLoot() {
    this.openPage((close) =>
      lootPage({
        profile: this.profile,
        unlocked: (id) => this.devUnlock || this.level >= TOWERS[id].unlock,
        onBack: close,
        onChange: () => (this.renderer.outfits = this.profile.cosmetics.outfits),
      }),
    );
  }

  /** What the profile looks (avatar, frame, title) are unlocked by. */
  private lookCtx(): LookCtx {
    const p = this.profile;
    const st = p.stats;
    return {
      level: this.devUnlock ? 999 : this.level,
      seenBosses: p.seenBosses,
      framesOwned: p.look.frames,
      stats: {
        wins: st.wins,
        pops: st.pops,
        bosses: st.bossesPopped,
        golden: st.golden ?? 0,
        bestRound: st.bestRound,
        stars: totalStars(p.campaign),
        achievements: Object.keys(p.achievements).length,
        looks: p.cosmetics.owned.length,
        wonders: p.look.wonders,
        games: st.games,
      },
    };
  }

  private openProfile() {
    this.openPage((close) => profilePage({ profile: this.profile, ctx: () => this.lookCtx(), onBack: close }));
  }

  private openAchievements() {
    this.claimAchievements(null);
    this.openPage((close) => achievementsPage(this.profile, this.game, close));
  }

  private openDaily() {
    const host = this.modalHost();
    this.openPage((close) =>
      dailyPage(
        this.profile,
        this.tap(() => {
          host.close();
          this.startDaily();
        }),
        close,
      ),
    );
  }

  /**
   * Bandit menu (raccoon XP, upgrade tier unlocks, heroes). `back` runs instead of returning to the
   * main menu when it closes (Star Atlas, result screens).
   */
  openBandits(opts: BanditsOpts & { back?: () => void } = {}) {
    this.openPage(
      (close) =>
        banditsPage(
          {
            profile: this.profile,
            playerLevel: this.level,
            devUnlock: this.devUnlock,
            onUnlock: (id, path, tier) => this.raiseLiveLimit(id, path, tier),
            close,
            headRight: [this.levelPill()],
          },
          opts,
        ),
      opts.back,
    );
  }

  /** A tier unlocked from a menu during a game (result screen, freeplay) can be bought right away. */
  private raiseLiveLimit(id: TowerId, path: number, tier: number) {
    const lim = this.game?.config.upgradeLimits?.[id];
    if (lim) lim[path] = Math.max(lim[path], tier);
  }

  /**
   * Records unlocked achievements and grants their XP. Several at once share one toast (a new toast
   * replaces the previous one); `announce` is off when the result screen lists them instead.
   */
  private claimAchievements(g: Game | null, announce = true) {
    const fresh = newlyUnlocked(this.profile, g);
    if (!fresh.length) return;
    let xp = 0;
    for (const a of fresh) {
      this.profile.achievements[a.id] = Date.now();
      reportAchievement(a.id);
      this.addXp(a.xp, announce);
      xp += a.xp;
      if (g) this.achThisGame.push(a);
    }
    if (announce && this.hud) {
      const msg =
        fresh.length === 1
          ? t('Achievement unlocked: {name} (+{xp} XP)', { name: t(fresh[0].name), xp })
          : t('{n} achievements unlocked: {list} (+{xp} XP)', { n: fresh.length, list: fresh.map((a) => t(a.name)).join(', '), xp });
      this.hud.toast(msg, 3600);
    }
    audio.play('reward');
    saveProfile(this.profile);
  }

  /** Copies live game stats into the profile (deltas since the last call). */
  private recorded = { pops: 0, bosses: 0, golden: 0 };
  private trackStats(g: Game) {
    if (g.sandbox) return;
    const st = this.profile.stats;
    st.pops += g.stats.pops - this.recorded.pops;
    st.bossesPopped += g.stats.bossesPopped - this.recorded.bosses;
    st.golden = (st.golden ?? 0) + g.stats.goldenPopped - this.recorded.golden;
    this.recorded = { pops: g.stats.pops, bosses: g.stats.bossesPopped, golden: g.stats.goldenPopped };
    st.bestCombo = Math.max(st.bestCombo ?? 0, g.stats.bestCombo, g.combo);
    st.maxBonds = Math.max(st.maxBonds ?? 0, bondCount(g));
    st.maxCash = Math.max(st.maxCash ?? 0, Math.floor(g.cash));
    const hero = g.hero;
    if (hero) st.heroMax = Math.max(st.heroMax ?? 1, hero.heroLevel);
    const t5 = new Set(st.tier5 ?? []);
    for (const tw of g.towers) if (tw.def && tw.tiers.includes(5)) t5.add(tw.def.id);
    st.tier5 = [...t5];
  }

  /** `carry` (retrying a round of the game that just ended) keeps this game's XP tallies for the result screen. */
  resume(s: SaveState, carry = false) {
    let g: Game;
    try {
      g = Game.restore(s, limitsFor(this.profile, this.devUnlock || s.difficulty === 'sandbox' || !!s.challenge));
    } catch {
      clearGame(s.mapId, s.difficulty);
      this.showMenu();
      return;
    }
    this.enterGame(g, carry);
  }

  private enterGame(g: Game, carry = false) {
    audio.unlock();
    audio.play('start');
    this.endGame();
    this.game = g;
    // restored towers carry their lifetime `pops`: only stars shattered from here on earn bandit XP
    for (const tw of g.towers) this.popsAtRound.set(tw, tw.pops);
    if (!carry) {
      this.xpGainedThisGame = 0;
      this.shardsThisGame = 0;
      this.towerXpThisGame = {};
      this.achThisGame = [];
      this.levelAtStart = this.level;
    }
    this.recorded = { pops: g.stats.pops, bosses: g.stats.bossesPopped, golden: g.stats.goldenPopped };
    this.statTimer = 0;
    g.events.on('roundStart', () => {
      if (!g.sandbox && g.roundSnapshot && !g.config.challenge) saveGame(g.roundSnapshot);
    });
    g.events.on('wonderPopped', () => {
      this.profile.look.wonders++;
      const look = grantWonderLook(this.profile.cosmetics);
      saveProfile(this.profile);
      this.hud?.wonderReward(look ? t(look.name) : null);
    });
    g.fx = makePresentation(this.renderer);
    g.autoStart = this.profile.settings.autoStart;
    this.scene = 'game';
    this.setBackdrop('off');
    clear(this.screen);
    this.renderer.setGame(g);
    this.profile.stats.games++;
    saveProfile(this.profile);
    const tutorial = !this.profile.tutorialDone && g.config.difficulty !== 'sandbox' && !g.config.challenge && g.round === g.diff.startRound && g.towers.length === 0;
    this.makeHud(g, tutorial);
    audio.music?.start('game');
  }

  /** Builds the in-game HUD (again after a language switch, so every label is re-translated). */
  private makeHud(g: Game, tutorial: boolean) {
    this.tutorialActive = tutorial;
    this.hud = new Hud(
      g,
      this.renderer,
      {
        playerLevel: this.level,
        devUnlock: this.devUnlock,
        tutorial,
        heroId: g.config.heroId,
        onQuit: () => this.showMenu(),
        onRestart: () => this.startGame(g.config.mapId, g.config.difficulty, g.config.heroId, g.config.challenge, g.config.mirror),
        onRetryRound: () => {
          if (g.roundSnapshot) this.resume(g.roundSnapshot, true);
        },
        onSettings: (fromPause) => this.openSettings(fromPause ? () => this.hud?.openPause() : undefined),
        onRoundEnd: (round) => this.onRoundEnd(g, round),
        onVictory: () => this.onVictory(g),
        onDefeat: () => this.onDefeat(g),
        onTutorialDone: () => {
          this.tutorialActive = false;
          this.profile.tutorialDone = true;
          saveProfile(this.profile);
        },
        progress: {
          xp: (id) => xpOf(this.profile, id),
          nextCost: (id, path) => nextUnlockCost(this.profile, id, path),
          unlock: (id, path) => {
            const tier = unlockNext(this.profile, id, path);
            if (tier === null) return false;
            const lim = g.config.upgradeLimits?.[id];
            if (lim) lim[path] = Math.max(lim[path], tier);
            saveProfile(this.profile);
            audio.play('unlock');
            return true;
          },
        },
        openBandits: (sel, done) => {
          // the round pauses while the skill tree is open (HUD modal); unlocking raises the live limits
          this.openBandits({
            ...sel,
            back: () => {
              this.hud?.closeModal();
              done();
            },
          });
        },
        firstBoss: (type) => {
          if (this.profile.seenBosses.includes(type)) return false;
          this.profile.seenBosses.push(type);
          saveProfile(this.profile);
          return true;
        },
        // NEW / gold ring on shop cards unlocked by player level and not looked at yet (profile.seen)
        isNew: (kind, id) => this.isNew(kind, id),
        markSeen: (kind, id) => void this.markSeen(kind, id),
      },
      this.root,
    );
    this.hud.showFps = this.profile.settings.showFps;
    this.resize();
    // after the sidebar has laid out
    requestAnimationFrame(() => this.resize());
  }

  private onRoundEnd(g: Game, round: number) {
    if (g.sandbox) return;
    // bandit progression: each raccoon on the field earns XP for its type (more for the stars it shattered)
    for (const tw of g.towers) {
      if (!tw.def) continue;
      const before = this.popsAtRound.get(tw) ?? 0;
      this.popsAtRound.set(tw, tw.pops);
      const gained = roundXp(round, Math.max(0, tw.pops - before), g.diff.xpMul);
      addTowerXp(this.profile, tw.def.id, gained);
      this.towerXpThisGame[tw.def.id] = (this.towerXpThisGame[tw.def.id] ?? 0) + gained;
    }
    const xp = Math.round((20 + round * 2) * g.diff.xpMul);
    this.addXp(xp);
    this.bankShards(g);
    this.profile.stats.bestRound = Math.max(this.profile.stats.bestRound, round);
    if (!g.config.challenge) {
      const best = (this.profile.bestRounds[g.map.id] ??= {});
      best[g.config.difficulty] = Math.max(best[g.config.difficulty] ?? 0, round);
    }
    if ((!g.won || g.freeplay) && !g.config.challenge) saveGame(g.serialize());
    this.trackStats(g);
    saveProfile(this.profile);
  }

  /**
   * `banner` is off while the result screen opens (it shows the level-up itself). In a game a
   * level-up is only the HUD's banner (with the rewards; the new shop cards get their ring through
   * setPlayerLevel); the full reveal follows on the result screen or the menu.
   */
  private addXp(xp: number, banner = true) {
    const before = this.level;
    this.profile.xp += xp;
    this.xpGainedThisGame += xp;
    const after = this.level;
    if (after > before && this.hud) this.hud.setPlayerLevel(after);
    if (after > before && this.hud && banner) {
      this.hud.levelUp({ from: before, to: after, rewards: levelRewards(before, after) });
      audio.play('levelup');
    }
  }

  /** Moves the shards dropped since the last bank into the profile (saved with it by the caller). */
  private bankShards(g: Game, bonus = 0) {
    if (g.sandbox) return;
    const s = g.stats;
    const fresh = Math.max(0, (s.shards ?? 0) - (s.shardsBanked ?? 0)) + bonus;
    s.shardsBanked = s.shards ?? 0;
    this.profile.cosmetics.shards += fresh;
    this.shardsThisGame += fresh;
  }

  private onVictory(g: Game) {
    // Play after a victory re-emits it; stats and rewards are only counted once per game
    if (this.victoryShown.has(g)) return;
    this.victoryShown.add(g);
    const p = this.profile;
    this.trackStats(g);
    let first = false;
    let modeShards = 0;
    if (g.config.challenge) {
      const key = todayKey();
      const ch = g.config.challenge;
      const fixed = CHALLENGE_BY_ID[ch.id];
      const lv = ch.campaign ? LEVEL_BY_ID[ch.id.replace(/^camp-/, '')] : undefined;
      if (lv) {
        const before = p.campaign[lv.id] ?? 0;
        const stars = starsFor(g.lives, g.startLives);
        this.campaignResult = { level: lv, stars, before };
        if (!before) {
          const rw = levelReward(lv);
          this.addXp(rw.xp, false);
          modeShards += rw.shards;
          first = true;
        }
        modeShards += Math.max(0, stars - before) * SHARDS_PER_STAR;
        p.campaign[lv.id] = Math.max(before, stars);
      } else if (ch.id.startsWith('event-')) {
        const s = this.weekly();
        if (ch.id === eventChallenge(eventFor(s.week), s.week).id && !s.eventWon) {
          s.eventWon = true;
          this.addXp(300, false);
          first = true;
        }
      } else if (!p.dailyDone[key] && ch.id === 'daily-' + key) {
        p.dailyDone[key] = true;
        p.stats.dailies = (p.stats.dailies ?? 0) + 1;
        this.addXp(500, false);
        first = true;
      } else if ((fixed || ch.id === BOSS_RUSH.id) && !p.modesDone[ch.id]) {
        p.modesDone[ch.id] = true;
        this.addXp(fixed ? fixed.xp : BOSS_RUSH_XP, false);
        modeShards = fixed ? fixed.shards : BOSS_RUSH_SHARDS;
        first = true;
      }
      if (ch.bossRush) p.bossRushBest = Math.max(p.bossRushBest, g.lastRound);
    } else {
      if (!p.medals[g.map.id]) p.medals[g.map.id] = {};
      first = !p.medals[g.map.id][g.config.difficulty];
      p.medals[g.map.id][g.config.difficulty] = true;
      if (first) this.addXp(Math.round(300 * g.diff.xpMul), false);
    }
    // star loot for the win: more on harder difficulties, double for a new medal or the daily
    this.bankShards(g, Math.round(WIN_SHARDS * g.diff.xpMul * (first ? 2 : 1)) + modeShards);
    if (!g.config.challenge?.campaign) this.campaignResult = null;
    p.stats.wins++;
    if (g.stats.leaked === 0) p.stats.flawless = (p.stats.flawless ?? 0) + 1;
    this.claimAchievements(g, false);
    saveProfile(p);
    this.reportScores();
    // daily runs are never saved; don't wipe the player's normal game on the same map/difficulty
    if (!g.config.challenge) clearGame(g.map.id, g.config.difficulty);
    // the final blow first: slow motion on the last shattered star, then the result screen
    const r = this.renderer;
    const wait = r.cinematic(r.lastPop.x, r.lastPop.y, { zoom: 1.28, inT: 0.3, hold: 0.75, outT: 0.6, slow: 0.18, bars: true, force: true }) ? 1150 : 0;
    if (wait) {
      haptic('heavy');
      setTimeout(() => this.game === g && this.hud && this.showVictory(g, first), wait);
    } else this.showVictory(g, first);
  }

  private showVictory(g: Game, first: boolean) {
    const hud = this.hud!;
    const d = g.config.difficulty;
    const ch = g.config.challenge;
    const camp = ch?.campaign ? this.campaignResult : null;
    const medal = !ch && MEDAL[d] ? uiIcon(MEDAL[d], MEDAL_EMOJI[d], 'medal-pop') : null;
    const fixed = ch ? CHALLENGE_BY_ID[ch.id] : undefined;
    const firstXp = camp ? levelReward(camp.level).xp : ch?.bossRush ? BOSS_RUSH_XP : fixed ? fixed.xp : ch?.id.startsWith('event-') ? 300 : 500;
    const title = !ch
      ? t('{map} on {diff}', { map: t(g.map.name), diff: t(g.diff.name) })
      : ch.id.startsWith('daily-')
        ? t('Daily challenge complete!')
        : t('{name} complete!', { name: t(ch.name) });
    const stars = camp
      ? h(
          'div',
          { class: 'result-stars' },
          ...[0, 1, 2].map((i) => {
            const on = i < camp.stars;
            const el = uiIcon('star', '★', on ? 'on' : 'off');
            if (on) el.style.setProperty('--d', `${0.55 + i * 0.28}s`);
            return el;
          }),
        )
      : null;
    const msg = h(
      'p',
      { class: 'result-msg' },
      title,
      first ? h('br') : null,
      first ? chip(ch ? uiIcon(camp ? 'globe' : ch.id.startsWith('daily-') ? 'calendar' : 'crown', '⭐') : this.medalIcon(d), ch ? `+${firstXp} XP` : t('New medal!'), 'gold anim-pop') : null,
    );
    const hero = h('div', { class: 'result-hero' }, h('div', { class: 'result-art' }, h('div', { class: 'rays' }), uiIcon('trophy', '🏆'), medal), stars, msg, this.resultAchievements());
    let m: HTMLElement;
    const reopen = () => hud.openModal(m, true, { locked: true });
    const strip = this.banditStrip(reopen);
    let foot: (HTMLElement | null)[];
    if (camp) {
      const chap = chapterOf(camp.level.id);
      const i = LEVELS.indexOf(camp.level);
      const next = LEVELS[i + 1] ?? null;
      // a finished chapter tells its ending first (once)
      const outro = (then: () => void) => {
        const key = chap.id + ':outro';
        if (chapterDone(this.profile.campaign, chap) && !this.profile.story.includes(key)) this.playStory(chap.outro, key, then);
        else then();
      };
      foot = [
        next
          ? btn(
              t('Next level'),
              'green',
              this.tap(() => outro(() => {
                const nch = chapterOf(next.id);
                const go = () => this.startCampaign(next);
                const key = nch.id + ':intro';
                if (nch !== chap && !this.profile.story.includes(key)) this.playStory(nch.intro, key, go);
                else go();
              })),
              { icon: uiIcon('play', '▶'), cls: 'glint' },
            )
          : null,
        btn(t('World map'), 'gold', this.tap(() => outro(() => { this.showMenu(); this.openCampaign(); })), { icon: uiIcon('globe', '🗺️') }),
        btn(t('Home'), 'dark', this.tap(() => outro(() => this.showMenu())), { icon: uiIcon('home', '🏠') }),
      ];
    } else
      foot = [
        btn(
          t('Freeplay'),
          'gold',
          () => {
            g.continueFreeplay();
            hud.closeModal();
            hud.toast(t('Freeplay! Rounds keep getting harder…'), 3000);
          },
          { icon: uiIcon('fast', '∞') },
        ),
        btn(
          t('Maps'),
          'green',
          this.tap(() => {
            this.endGame();
            this.showMaps();
          }),
          { icon: uiIcon('play', '▶') },
        ),
        btn(t('Home'), 'dark', this.tap(() => this.showMenu()), { icon: uiIcon('home', '🏠') }),
      ];
    m = modal(
      { title: t('VICTORY!'), color: 'gold', size: 'wide', cls: 'win' + (camp ? ' camp-win' : '') },
      [h('div', { class: 'result' }, hero, h('div', { class: 'result-side' }, this.resultStats(g, true), this.xpReward(reopen), this.shardReward(), strip))],
      foot,
    );
    settleMasks(m);
    const wrap = hud.openModal(m, true, { locked: true });
    confetti(wrap, 90);
    this.renderer.confetti(800, 300, 120);
    // the medal pops in at 0.75 s
    if (medal) setTimeout(() => this.hud === hud && audio.play('medal'), 800);
    if (camp) for (let i = 0; i < camp.stars; i++) setTimeout(() => this.hud === hud && audio.play('medal', 0.7, 1 + i * 0.12), 600 + i * 280);
  }

  private onDefeat(g: Game) {
    const p = this.profile;
    this.trackStats(g);
    if (g.config.challenge?.bossRush) p.bossRushBest = Math.max(p.bossRushBest, g.round - 1);
    this.bankShards(g);
    saveProfile(p);
    this.reportScores();
    if (!g.config.challenge) clearGame(g.map.id, g.config.difficulty);
    const hud = this.hud!;
    setTimeout(() => {
      if (this.hud !== hud) return;
      const crack =
        '<svg class="crack" viewBox="0 0 100 100" aria-hidden="true"><path d="M52 18 L44 38 L58 50 L42 66 L54 86" fill="none" stroke="#120a2b" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/><path d="M52 18 L44 38 L58 50 L42 66 L54 86" fill="none" stroke="#2a1840" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg>';
      const art = h('div', { class: 'result-art' }, uiIcon('heart', '💔'), h('div', { class: 'crack-wrap', html: uiIconUrl('heart') ? crack : '' }));
      const hero = h('div', { class: 'result-hero' }, art, h('p', { class: 'result-msg' }, t('The stars broke through on round {n}.', { n: g.round })), this.resultAchievements());
      const snap = g.roundSnapshot;
      let m: HTMLElement;
      const reopen = () => hud.openModal(m, true, { locked: true });
      const strip = this.banditStrip(reopen);
      m = modal(
        { title: t('GAME OVER'), color: 'red', size: 'wide', cls: 'lose' },
        [h('div', { class: 'result lose' }, hero, h('div', { class: 'result-side' }, this.resultStats(g, false), this.xpReward(reopen), this.shardReward(), strip))],
        [
          snap ? btn(t('Retry round {n}', { n: snap.round }), 'gold', this.tap(() => this.resume(snap, true)), { icon: restartIcon() }) : null,
          btn(t('Restart'), 'green', this.tap(() => this.startGame(g.config.mapId, g.config.difficulty, g.config.heroId, g.config.challenge, g.config.mirror)), { icon: uiIcon('play', '▶') }),
          btn(t('Home'), 'dark', this.tap(() => this.showMenu()), { icon: uiIcon('home', '🏠') }),
        ],
      );
      settleMasks(m);
      hud.openModal(m, true, { locked: true });
    }, 900);
  }

  private resultStats(g: Game, won: boolean) {
    const s = g.stats;
    const star = (id: Parameters<typeof starPortraitUrl>[0]) => img(starPortraitUrl(id), 'ico');
    // [icon, label, value, format, counts up]
    const items: [HTMLElement, string, number, (n: number) => string, boolean][] = [
      [star('red'), t('Stars shattered'), s.pops, fmt, true],
      [star('moab'), t('Bosses defeated'), s.bossesPopped, fmt, true],
      [uiIcon('coin', '🪙'), t('Cash earned'), Math.floor(s.cashEarned), fmt, true],
      // the combo still running when the game ends has not been folded into bestCombo yet
      [uiIcon('target', '🎯'), t('Best combo'), Math.max(s.bestCombo, g.combo), (n) => fmt(n) + 'x', true],
      [star('golden'), t('Lucky Stars'), s.goldenPopped ?? 0, fmt, true],
      won ? [uiIcon('heart', '❤️'), t('Lives left'), Math.max(0, g.lives), fmt, false] : [uiIcon('sack', '💰'), t('Round reached'), g.round, fmt, false],
    ];
    const tiles = items.map(([icon, label, value, format, counts], i) => {
      // small numbers and the round/lives are shown as they are; the rest counts up while its tile rises in
      const val = h('b', { class: 't-num' }, format(counts && value > 12 ? 0 : value));
      if (counts && value > 12) countUp(val, value, { delay: 160 + i * 50, format, tick: label === t('Cash earned') ? 'coin' : undefined });
      return h('div', { class: 'stat well' }, icon, h('div', { class: 'stat-text' }, h('small', null, label), val));
    });
    stagger(tiles, 'anim-rise', 2);
    return h('div', { class: 'stat-grid' }, ...tiles);
  }

  /**
   * XP row of the result screens: the level star, a bar that fills from where this game started
   * (wrapping at every level-up) and the XP earned. Once it is full, a level-up gets its reveal;
   * the "Level 3!" chip shows it again. `reopen` brings the result screen back from the Bandit menu.
   */
  /** Star-loot row of the result screens: the shards this game earned, counted up. */
  private shardReward(): HTMLElement | null {
    const n = this.shardsThisGame;
    if (n <= 0) return null;
    const val = h('b', { class: 't-num' }, '+0');
    const el = h('div', { class: 'reward shard-row anim-pop', style: '--d:1100ms' }, shardIcon('ico'), h('div', { class: 'shard-mid' }, val, h('small', null, t('Star shards'))), h('small', { class: 'shard-total' }, t('{n} total', { n: fmt(this.profile.cosmetics.shards) })));
    countUp(val, n, { delay: 1200, dur: 900, format: (x) => '+' + fmt(x) });
    return el;
  }

  private xpReward(reopen: () => void) {
    const gained = this.xpGainedThisGame;
    const endXp = this.profile.xp;
    const startXp = Math.max(0, endXp - gained);
    const fromLv = this.levelAtStart;
    const num = h('b', { class: 't-num' }, '');
    const star = h('span', { class: 'xp-star' }, uiIcon('xp', '⭐'), num);
    const meter = bar(0, '', ' ', 18);
    meter.classList.add('xp-meter');
    const fill = meter.firstElementChild as HTMLElement;
    const label = meter.lastElementChild as HTMLElement;
    const val = h('b', { class: 't-num xp-gain' }, '+0');
    const slot = h('span', { class: 'xp-up' });
    const el = h('div', { class: 'reward xp-row anim-pop', style: '--d:900ms' }, star, h('div', { class: 'xp-mid' }, meter, h('small', null, t('XP earned'))), val, slot);
    let shown = 0;
    const paint = (xp: number) => {
      const lv = levelFromXp(xp);
      if (lv.level !== shown) {
        if (shown) bump(star);
        shown = lv.level;
        num.textContent = String(lv.level);
      }
      meter.classList.toggle('zero', lv.into <= 0);
      fill.style.setProperty('--p', `${((lv.into / lv.need) * 100).toFixed(1)}%`);
      label.textContent = `${fmt(lv.into)} / ${fmt(lv.need)} XP`;
    };
    const toBandits = (r: LevelReward) => this.openBandits({ ...(r.kind === 'hero' ? { heroId: r.id as HeroId } : { towerId: r.id as TowerId }), back: reopen });
    const finish = () => {
      paint(endXp);
      const lv = this.level;
      if (lv <= fromLv) return;
      const up = h('button', { class: 'chip gold lvl-up anim-pop', type: 'button', title: t('Show rewards') }, uiIcon('xp', '⭐'), t('Level {n}!', { n: lv }));
      up.addEventListener('click', this.tap(() => rewardReveal(this.root, fromLv, lv, { onBandits: toBandits })));
      slot.append(up);
      haptic('medium');
      // the reveal waits a moment for the bar to settle (unless the screen is already gone)
      setTimeout(() => el.isConnected && this.revealLevels(undefined, toBandits), reducedMotion() ? 200 : 450);
    };
    paint(startXp);
    countUp(val, gained, { delay: 1000, dur: 1300, format: (n) => '+' + fmt(n) });
    if (reducedMotion() || gained <= 0) {
      finish();
      return el;
    }
    const begin = performance.now() + 1000;
    const dur = 1300;
    let tickAt = 0;
    const step = (now: number) => {
      if (!el.isConnected && now > begin + 50) return finish();
      const k = Math.min(1, Math.max(0, (now - begin) / dur));
      paint(startXp + gained * (1 - Math.pow(1 - k, 3)));
      // the bar ticks while it fills, a little higher as it goes
      if (k > 0 && k < 1 && now - tickAt > 85) {
        tickAt = now;
        audio.play('xpTick', 0.8, 1 + k * 0.45);
      }
      if (k < 1) requestAnimationFrame(step);
      else finish();
    };
    requestAnimationFrame(step);
    return el;
  }

  /** Achievements unlocked during this game (their toasts would hide behind the result modal). */
  private resultAchievements(): HTMLElement | null {
    if (!this.achThisGame.length) return null;
    const chips = this.achThisGame.map((a, i) => {
      const c = chip(achievementIcon(a), t(a.name), 'gold anim-pop');
      c.style.setProperty('--d', `${1200 + i * 120}ms`);
      c.title = `${t(a.desc)} (+${fmt(a.xp)} XP)`;
      return c;
    });
    return h('div', { class: 'result-ach' }, h('span', { class: 't-up' }, t('Achievements')), h('div', { class: 'result-ach-row' }, ...chips));
  }

  /**
   * Bandit XP earned per raccoon + a way into the Bandit menu when a tier can be unlocked. Coming
   * back from the menu rebuilds the row (after unlocking, the hint may be gone) and reopens the screen.
   */
  private banditStrip(reopen: () => void): HTMLElement | null {
    let el: HTMLElement | null = null;
    const build = (): HTMLElement | null =>
      banditXpStrip(this.profile, this.towerXpThisGame, () =>
        this.openBandits({
          back: () => {
            const next = build();
            if (el && next) el.replaceWith(next);
            else el?.remove();
            el = next;
            reopen();
          },
        }),
      );
    el = build();
    return el;
  }

  // -------------------------------------------------------------------------------------------
  // Settings & codex
  // -------------------------------------------------------------------------------------------

  /**
   * Where modals and pages open: the HUD's modal layer in a game, otherwise over the menu. Pages
   * (`.page`) get a full-screen `.page-wrap`; one page replacing another skips the fade (`.swap`).
   * `leave` plays a page's exit before removing it.
   */
  private modalHost(): { open: (el: HTMLElement, onDismiss?: () => void) => void; close: () => void; leave: (then?: () => void) => void } {
    if (this.hud) {
      const hud = this.hud;
      return {
        open: (el, onDismiss) => hud.openModal(el, true, { onDismiss }),
        close: () => hud.closeModal(),
        leave: (then) => {
          hud.closeModal();
          then?.();
        },
      };
    }
    const close = () => {
      if (this.screen.querySelector('.modal-wrap')) audio.play('close');
      this.screen.querySelectorAll('.modal-wrap').forEach((w) => w.remove());
      this.menuDismiss = null;
      this.coverMenu(false);
    };
    return {
      open: (el, onDismiss) => {
        const isPage = el.classList.contains('page');
        const prev = [...this.screen.querySelectorAll('.modal-wrap')];
        const swap = isPage && prev.some((w) => w.classList.contains('page-wrap') && !w.classList.contains('leaving'));
        prev.forEach((w) => w.remove());
        const wrap = h('div', { class: 'modal-wrap' + (isPage ? ' page-wrap' : '') + (swap ? ' swap' : '') }, el);
        if (!isPage)
          wrap.addEventListener('pointerdown', (e) => {
            if (e.target !== wrap) return;
            audio.play('click');
            if (onDismiss) onDismiss();
            else {
              close();
              this.refreshMenu();
            }
          });
        this.menuDismiss = onDismiss ?? null;
        audio.play(swap ? 'transition' : 'open');
        this.screen.append(wrap);
        this.coverMenu(isPage);
      },
      close,
      leave: (then) => {
        const wrap = this.screen.querySelector('.modal-wrap');
        this.menuDismiss = null;
        this.coverMenu(false);
        if (!wrap) return then?.();
        audio.play('close');
        leavePage(wrap, () => {
          wrap.remove();
          then?.();
        });
      },
    };
  }

  /** While a page covers the menu, the menu and its painted backdrop stop animating (battery). */
  private coverTimer = 0;
  private coverMenu(on: boolean) {
    clearTimeout(this.coverTimer);
    const apply = (v: boolean) => {
      this.backdrop.classList.toggle('covered', v);
      this.screen.querySelector(':scope > .screen')?.classList.toggle('covered', v);
    };
    if (on) this.coverTimer = window.setTimeout(() => apply(true), 450);
    else apply(false);
  }

  /** `back` runs after the modal closes (in game: return to the pause menu). */
  openSettings(back?: () => void) {
    const host = this.modalHost();
    const s = this.profile.settings;
    const save = () => {
      saveProfile(this.profile);
      this.applySettings();
    };
    const label = (icon: string | HTMLElement, text: string) => h('span', { class: 'lbl' }, socket(icon, 36), h('span', null, text));
    const slider = (icon: string | HTMLElement, text: string, v: number, on: (x: number) => void) => {
      const inp = h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(v), 'aria-label': text }) as HTMLInputElement;
      const paint = () => inp.style.setProperty('--v', `${Math.round(+inp.value * 100)}%`);
      paint();
      inp.addEventListener('input', () => {
        paint();
        on(+inp.value);
        save();
      });
      inp.addEventListener('change', () => audio.play('pop', 0.8));
      return h('div', { class: 'setting' }, label(icon, text), inp);
    };
    const sw = (icon: string | HTMLElement, text: string, v: boolean, on: (x: boolean) => void) => {
      const tg = h('span', { class: 'toggle' + (v ? ' on' : '') });
      const b = h('button', { class: 'setting', type: 'button', role: 'switch', 'aria-checked': String(v) }, label(icon, text), tg);
      b.addEventListener('click', () => {
        const nv = !tg.classList.contains('on');
        tg.classList.toggle('on', nv);
        b.setAttribute('aria-checked', String(nv));
        on(nv);
        save();
        audio.play('tab');
      });
      return b;
    };
    const seg = h('div', { class: 'seg' });
    for (const [code, name] of [
      ['auto', t('Auto')],
      ['en', 'English'],
      ['de', 'Deutsch'],
    ] as [LangSetting, string][]) {
      const b = h('button', { class: (s.lang ?? 'auto') === code ? 'on' : '', type: 'button' }, name);
      b.addEventListener('click', () => {
        if ((s.lang ?? 'auto') === code) return;
        s.lang = code;
        save();
        audio.play('click');
        host.close();
        const rot = this.buildRotate();
        this.rotateEl.replaceWith(rot);
        this.rotateEl = rot;
        if (this.scene === 'menu') this.showMenu();
        else if (this.scene === 'maps') this.showMaps();
        else if (this.scene === 'setup') this.showSetup(this.lastSetupMap);
        else if (this.scene === 'game' && this.game) {
          const g = this.game;
          this.hud?.destroy();
          this.renderer.selected = null;
          this.renderer.ghost = null;
          // the tutorial can only start over from its first step (nothing placed yet); later on it is
          // finished for good so it does not pop up again in the next game
          const restartTutorial = this.tutorialActive && g.towers.length === 0 && !g.roundActive;
          if (this.tutorialActive && !restartTutorial) {
            this.profile.tutorialDone = true;
            saveProfile(this.profile);
          }
          this.makeHud(g, restartTutorial);
        }
        this.openSettings(back);
      });
      seg.append(b);
    }
    const done = () => {
      host.close();
      back?.();
    };
    const m = modal(
      { title: t('Settings'), color: 'blue', icon: uiIcon('gear', '⚙️'), cls: 'settings', onClose: this.tap(done) },
      [
        h(
          'div',
          { class: 'settings-list' },
          slider(uiIcon('sound', '🔊'), t('Sound effects'), s.sfx, (x) => (s.sfx = x)),
          slider(uiIcon('music', '🎵'), t('Music'), s.music, (x) => (s.music = x)),
          sw(uiIcon('haptics', '📳'), t('Haptics'), s.haptics, (x) => (s.haptics = x)),
          sw(uiIcon('battery', '✨'), t('Reduced effects (better battery)'), s.reducedEffects, (x) => (s.reducedEffects = x)),
          sw(uiIcon('fast', '⏩'), t('Auto-start rounds by default'), s.autoStart, (x) => (s.autoStart = x)),
          sw(uiIcon('chart', '📈'), t('Show FPS'), s.showFps, (x) => (s.showFps = x)),
          h('div', { class: 'setting full' }, label(uiIcon('globe', '🌐'), t('Language')), seg),
          servicesSupported()
            ? h(
                'div',
                { class: 'setting full services' },
                label(uiIcon('trophy', '🏆'), Capacitor.getPlatform() === 'ios' ? 'Game Center' : 'Google Play Games'),
                h(
                  'div',
                  { class: 'services-btns' },
                  btn(t('Achievements'), 'blue', this.tap(() => void showAchievements()), { size: 'small' }),
                  btn(t('Leaderboards'), 'blue', this.tap(() => void showLeaderboards()), { size: 'small' }),
                ),
              )
            : null,
          this.scene === 'menu'
            ? btn(
                t('Watch the intro'),
                'blue',
                this.tap(() => {
                  host.close();
                  this.playIntro();
                }),
                { size: 'small', cls: 'setting-intro', icon: uiIcon('play', '▶') },
              )
            : null,
        ),
        h('p', { class: 'settings-foot-note' }, t('Star Bandits v0.1 · Made with ❤️')),
      ],
      [btn(t('Done'), 'green', this.tap(done), { icon: uiIcon('check', '✔') })],
    );
    host.open(m, done);
  }

  /** `scroll` restores the list position when coming back from the Bandit menu. */
  openCodex(tab: AtlasTab = 'bandits', scroll = 0) {
    const level = this.level;
    const grid = h('div', { class: 'atlas-grid' });
    const tabs: [AtlasTab, string, number][] = [
      ['bandits', t('Bandits'), TOWER_ORDER.length],
      ['heroes', t('Heroes'), HERO_ORDER.length],
      ['stars', t('Stars'), GLOOP_ORDER.length],
      ['bonds', t('Bonds'), SYNERGIES.length],
    ];
    const tabEls = tabs.map(([id, name, n]) => {
      const b = h('button', { class: 'tab', type: 'button', role: 'tab' }, name, h('span', { class: 'tab-n' }, String(n)));
      b.addEventListener('click', () => {
        if (b.classList.contains('on')) return;
        audio.play('tab');
        select(id);
      });
      return b;
    });
    const lockedChip = (lvl: number) => chip(uiIcon('lock', '🔒'), t('Unlocks at level {n}', { n: lvl }), 'dark');
    let pageEl: HTMLElement | null = null;
    const select = (id: AtlasTab, restore = 0) => {
      tabEls.forEach((b, i) => {
        b.classList.toggle('on', tabs[i][0] === id);
        b.setAttribute('aria-selected', String(tabs[i][0] === id));
      });
      clear(grid);
      grid.dataset.tab = id;
      const cards: HTMLElement[] = [];
      // bandit and hero cards open the Bandit menu (skills, XP unlocks); its back button comes back
      // here, to the same tab and scroll position
      const toBandits = (o: BanditsOpts) => () => {
        audio.play('click');
        const at = pageEl?.querySelector<HTMLElement>('.page-body')?.scrollTop ?? 0;
        this.openBandits({ ...o, back: () => this.openCodex(id, at) });
      };
      const cta = (text: string, o: BanditsOpts) => {
        const b = btn(t('Bandits'), 'green', toBandits(o), { size: 'small', icon: uiIcon('mask', '🦝'), cls: 'glint' });
        return h('div', { class: 'atlas-cta well' }, uiIcon('mask', '🦝', 'cta-ico'), h('p', null, text), b);
      };
      if (id === 'bandits') {
        grid.append(cta(t('Every raccoon earns its own XP. Open the Bandit menu to see all upgrade tiers and unlock new ones.'), {}));
        // grouped by role, each group under its coloured header (one column per role on wide screens)
        for (const grp of roleGroups()) {
          const group = h('div', { class: `atlas-group ${roleCls(grp.role)}` }, h('div', { class: `atlas-sec role-head ${roleCls(grp.role)}` }, roleIcon(grp.role), h('span', null, roleName(grp.role)), h('span', { class: 'n' }, String(grp.ids.length))));
          grid.append(group);
          for (const tid of grp.ids) {
            const d = TOWERS[tid];
            const locked = !this.devUnlock && level < d.unlock;
            const card = h(
              'button',
              { class: `tile atlas-card role-tint ${roleCls(d.role)}` + (locked ? ' locked' : ''), type: 'button', onclick: toBandits({ towerId: tid }), 'aria-label': `${t(d.name)} · ${roleName(d.role)}` },
              h('div', { class: 'portrait role-disc' }, img(towerPortraitUrl(tid), '', t(d.name))),
              h(
                'div',
                { class: 'atlas-text' },
                h('div', { class: 'atlas-name' }, h('b', { class: 't-outline' }, t(d.name)), roleChip(d.role)),
                h('small', null, t(d.species)),
                h('p', null, softHyphens(t(d.desc))),
                locked ? h('div', { class: 'atlas-lock' }, lockedChip(d.unlock)) : null,
              ),
            );
            cards.push(card);
            group.append(card);
          }
        }
      } else if (id === 'heroes') {
        grid.append(cta(t('Heroes level up during a game. See every skill they learn, level by level.'), { heroId: HERO_ORDER[0] }));
        for (const hid of HERO_ORDER) {
          const d = HEROES[hid];
          const locked = !this.devUnlock && level < d.unlock;
          const looks = h('div', { class: 'hero-looks' }, ...[1, 7, 14].map((lv) => h('div', { class: 'look', title: t('Level {n}', { n: lv }) }, img(heroPortraitUrl(hid, lv)), h('span', null, t('Lv {n}', { n: lv })))));
          cards.push(
            h(
              'button',
              { class: 'tile atlas-card hero-tile role-tint role-hero' + (locked ? ' locked' : ''), type: 'button', onclick: toBandits({ heroId: hid }), 'aria-label': t(d.name) },
              h('div', { class: 'portrait role-disc' }, img(heroPortraitUrl(hid, 1), '', t(d.name))),
              h(
                'div',
                { class: 'atlas-text' },
                h('div', { class: 'atlas-name' }, h('b', { class: 't-outline' }, t(d.name)), roleChip('Hero')),
                h('small', null, t(d.title)),
                h('p', null, softHyphens(t(d.desc))),
                locked ? h('div', null, lockedChip(d.unlock)) : looks,
              ),
            ),
          );
        }
      } else if (id === 'stars') {
        for (const gid of GLOOP_ORDER) {
          const d = GLOOPS[gid];
          const chips = h('div', { class: 'atlas-chips' }, chip(uiIcon('fast', '💨'), `×${dec(d.speed, 0, 2)}`, 'dark'));
          if (d.hp > 1) chips.append(chip(uiIcon('heart', '❤️'), fmt(d.hp), 'dark'));
          if (d.boss) chips.append(chip(uiIcon('crown', '👑'), t('Boss'), 'red'));
          if (d.camo) chips.append(chip(uiIcon('camo', '👁'), t('Camo'), 'blue'));
          cards.push(h('div', { class: 'tile atlas-card' }, h('div', { class: 'portrait' }, img(starPortraitUrl(gid), '', t(d.name))), h('div', { class: 'atlas-text' }, h('div', { class: 'atlas-name' }, h('b', { class: 't-outline' }, t(d.name)), chips), h('p', null, softHyphens(t(d.desc))))));
        }
      } else {
        grid.append(h('div', { class: 'atlas-cta well' }, uiIcon('bond', '⚡', 'cta-ico'), h('p', null, t('Bonds: place these pairs close together and both get stronger'))));
        for (const syn of SYNERGIES) {
          cards.push(
            h(
              'div',
              { class: 'tile atlas-card', style: `--bc:${syn.color}` },
              h('div', { class: 'bond-pair' }, h('span', { class: `role-disc ${towerRoleCls(syn.a)}` }, img(towerPortraitUrl(syn.a))), h('span', { class: `role-disc ${towerRoleCls(syn.b)}` }, img(towerPortraitUrl(syn.b))), h('span', { class: 'zap' }, uiIcon('bond', '⚡'))),
              h(
                'div',
                { class: 'atlas-text' },
                fitText(h('b', { class: 't-outline', style: `color:${syn.color}` }, softHyphens(t(syn.name)))),
                h('div', { class: 'bond-line' }, h('b', null, t(TOWERS[syn.a].name) + ': '), softHyphens(t(syn.descA))),
                h('div', { class: 'bond-line' }, h('b', null, t(TOWERS[syn.b].name) + ': '), softHyphens(t(syn.descB))),
              ),
            ),
          );
        }
      }
      if (!cards[0]?.parentElement) grid.append(...cards);
      // coming back to a list the player was already reading: no card entrance, same position
      if (!restore) stagger(cards.slice(0, 16), 'anim-rise', 0, PAGE_STAGGER);
      const body = pageEl?.querySelector<HTMLElement>('.page-body');
      if (body) body.scrollTop = restore;
    };
    pageEl = this.openPage((close) => page({ title: t('Star Atlas'), icon: uiIcon('book', '📖'), accent: '#3fb2ff', cls: 'atlas', onBack: close, tabs: h('div', { class: 'tabs atlas-tabs', role: 'tablist' }, ...tabEls) }, [grid]));
    select(tab, scroll);
  }

}
