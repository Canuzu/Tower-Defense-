/**
 * Profile page: the player's card (avatar in its frame, name, title, level and a few numbers) and
 * three tabs to change the avatar, the frame and the title. Locked looks show what they need and
 * how far along the player is; shard frames are bought right here. See game/profileLook.ts.
 */
import { AVATARS, AVATAR_BY_ID, FRAMES, FRAME_BY_ID, TITLES, TITLE_BY_ID, buyFrame, lookOpen, lookProgress, type AvatarDef, type FrameDef, type LookCtx, type LookReq, type ProfileLook } from '../game/profileLook';
import type { GloopId } from '../game/gloops';
import type { HeroId } from '../game/heroes';
import { GLOOPS } from '../game/gloops';
import { saveProfile, type Profile } from '../save/storage';
import { audio } from '../audio/audio';
import { haptic } from './haptics';
import { h, clear } from './dom';
import { t } from '../i18n';
import { page, img, uiIcon, shardIcon, fmt, bar, bump, confetti, reducedMotion, towerPortraitUrl, heroPortraitUrl, starPortraitUrl } from './kit';

type Tab = 'avatar' | 'frame' | 'title';

/** Picture of an avatar id. */
export function avatarUrl(id: string): string {
  const a = AVATAR_BY_ID[id] ?? AVATARS[0];
  if (a.kind === 'tower') return towerPortraitUrl(a.ref);
  if (a.kind === 'hero') return heroPortraitUrl(a.ref as HeroId, 1);
  return starPortraitUrl(a.ref as GloopId);
}

/** Avatar in its frame (menu chip, profile card, frame cards). */
export function framedAvatar(avatar: string, frame: string, cls = ''): HTMLElement {
  const f = FRAME_BY_ID[frame] ?? FRAMES[0];
  const a = AVATAR_BY_ID[avatar];
  return h(
    'span',
    { class: `pf-ava fr-${f.id}` + (f.fx ? ` fx-${f.fx}` : '') + (a?.kind === 'star' ? ' star' : '') + (cls ? ' ' + cls : ''), style: `--f1:${f.c[0]};--f2:${f.c[1]};--f3:${f.c[2]}`, 'aria-hidden': 'true' },
    h('span', { class: 'pf-ava-in' }, img(avatarUrl(avatar), 'pf-ava-img', '')),
  );
}

/** Display name (empty: the default). */
export const playerName = (l: ProfileLook) => l.name.trim() || t('Bandit');

/** What a locked look needs, as text. */
function reqText(req: AvatarDef['req']): string {
  switch (req.kind) {
    case 'free':
      return '';
    case 'level':
      return t('Player level {n}', { n: req.n });
    case 'shards':
      return t('{n} star shards', { n: fmt(req.price) });
    case 'boss':
      return t('Meet {name}', { name: t(GLOOPS[req.boss].name) });
    case 'stat':
      return statText(req);
  }
}

function statText(req: Extract<LookReq, { kind: 'stat' }>): string {
  const n = fmt(req.n);
  switch (req.stat) {
    case 'wins':
      return t('Win {n} games', { n });
    case 'pops':
      return t('Shatter {n} stars', { n });
    case 'bosses':
      return t('Defeat {n} bosses', { n });
    case 'golden':
      return t('Catch {n} Lucky Stars', { n });
    case 'bestRound':
      return t('Reach round {n}', { n });
    case 'stars':
      return t('{n} campaign stars', { n });
    case 'achievements':
      return t('{n} achievements', { n });
    case 'looks':
      return t('Own {n} star loot looks', { n });
    case 'wonders':
      return t('Shatter a Wonder Star');
    case 'games':
      return t('Play {n} games', { n });
  }
}

export interface ProfileOpts {
  profile: Profile;
  ctx: () => LookCtx;
  onBack: () => void;
}

export function profilePage(o: ProfileOpts): HTMLElement {
  const p = o.profile;
  const look = p.look;
  let tab: Tab = 'avatar';

  const balNum = h('b', { class: 't-num' }, fmt(p.cosmetics.shards));
  const balance = h('div', { class: 'pill shard-pill', title: t('Star shards') }, shardIcon(), balNum);

  // --- the card -----------------------------------------------------------------------------
  const cardAva = h('div', { class: 'pf-card-ava' });
  const nameIn = h('input', { class: 'pf-name', type: 'text', maxlength: '16', placeholder: t('Bandit'), 'aria-label': t('Your name'), value: look.name }) as HTMLInputElement;
  nameIn.addEventListener('change', () => {
    look.name = nameIn.value.replace(/\s+/g, ' ').trim().slice(0, 16);
    nameIn.value = look.name;
    saveProfile(p);
    audio.play('click');
  });
  nameIn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') nameIn.blur();
  });
  const titleEl = h('div', { class: 'pf-title t-outline' });
  const numbers = h('div', { class: 'pf-numbers' });
  const card = h('div', { class: 'pf-card' }, cardAva, h('div', { class: 'pf-card-text' }, h('label', { class: 'pf-name-wrap' }, uiIcon('edit', '✏️'), nameIn), titleEl), numbers);

  const renderCard = () => {
    const ctx = o.ctx();
    clear(cardAva);
    cardAva.append(framedAvatar(look.avatar, look.frame, 'big'));
    titleEl.textContent = t(TITLE_BY_ID[look.title]?.name ?? TITLES[0].name);
    clear(numbers);
    const num = (icon: HTMLElement, v: number, label: string) => h('div', { class: 'pf-num' }, icon, h('b', { class: 't-num' }, fmt(v)), h('small', null, label));
    numbers.append(
      num(uiIcon('xp', '⭐'), ctx.level, t('Level')),
      num(uiIcon('trophy', '🏆'), ctx.stats.wins, t('Wins')),
      num(uiIcon('skull', '💥'), ctx.stats.bosses, t('Bosses')),
      num(uiIcon('globe', '🗺️'), ctx.stats.stars, t('Campaign stars')),
    );
  };

  // --- tabs and grid ---------------------------------------------------------------------------
  const tabs = h('div', { class: 'tabs pf-tabs', role: 'tablist' });
  const tabBtns = new Map<Tab, HTMLElement>();
  const TAB_NAME: Record<Tab, string> = { avatar: 'Avatar', frame: 'Frame', title: 'Title' };
  for (const k of ['avatar', 'frame', 'title'] as Tab[]) {
    const b = h('button', { class: 'tab', type: 'button', role: 'tab' }, t(TAB_NAME[k]));
    b.addEventListener('click', () => {
      if (tab === k) return;
      tab = k;
      audio.play('tab');
      renderGrid();
    });
    tabBtns.set(k, b);
    tabs.append(b);
  }
  const grid = h('div', { class: 'pf-grid' });
  const note = h('div', { class: 'pf-note', role: 'status' });
  let noteT = 0;
  const flash = (text: string) => {
    note.textContent = text;
    note.classList.add('on');
    clearTimeout(noteT);
    noteT = window.setTimeout(() => note.classList.remove('on'), 2200);
  };
  const shake = (el: HTMLElement) => {
    audio.play('error');
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  };

  const lockFoot = (req: AvatarDef['req'], ctx: LookCtx) => {
    const frac = lookProgress(req, ctx);
    return h('span', { class: 'pf-lock' }, uiIcon('lock', '🔒'), h('small', null, reqText(req)), frac > 0 ? bar(frac, 'gold', undefined, 6) : null);
  };

  const renderGrid = () => {
    const ctx = o.ctx();
    for (const [k, b] of tabBtns) {
      b.classList.toggle('on', k === tab);
      b.setAttribute('aria-selected', String(k === tab));
    }
    clear(grid);
    grid.className = 'pf-grid g-' + tab;
    if (tab === 'avatar') {
      for (const a of AVATARS) {
        const open = lookOpen(a.req, ctx, a.id);
        const on = look.avatar === a.id;
        const el = h(
          'button',
          { class: 'pf-item pf-ava-item' + (open ? '' : ' locked') + (on ? ' on' : ''), type: 'button', title: open ? t(a.kind === 'star' ? GLOOPS[a.ref as GloopId].name : a.name) : reqText(a.req) },
          framedAvatar(a.id, open ? look.frame : 'stone', open ? '' : 'dim'),
          open ? null : lockFoot(a.req, ctx),
          on ? uiIcon('check', '✔', 'pf-on') : null,
        );
        el.addEventListener('click', () => {
          if (!open) return shake(el);
          look.avatar = a.id;
          pick();
        });
        grid.append(el);
      }
    } else if (tab === 'frame') {
      for (const f of FRAMES) grid.append(frameCard(f, ctx));
    } else {
      for (const ti of TITLES) {
        const open = lookOpen(ti.req, ctx, ti.id);
        const on = look.title === ti.id;
        const el = h(
          'button',
          { class: 'pf-item pf-title-item' + (open ? '' : ' locked') + (on ? ' on' : ''), type: 'button' },
          h('b', { class: 't-outline' }, t(ti.name)),
          open ? (on ? h('span', { class: 'pf-state' }, uiIcon('check', '✔'), t('Chosen')) : null) : lockFoot(ti.req, ctx),
        );
        el.addEventListener('click', () => {
          if (!open) return shake(el);
          look.title = ti.id;
          pick();
        });
        grid.append(el);
      }
    }
  };

  const frameCard = (f: FrameDef, ctx: LookCtx) => {
    const open = lookOpen(f.req, ctx, f.id);
    const on = look.frame === f.id;
    const shardReq = f.req.kind === 'shards' ? f.req : null;
    const foot = open
      ? on
        ? h('span', { class: 'pf-state' }, uiIcon('check', '✔'), t('Chosen'))
        : h('span', { class: 'pf-state' }, t(f.name))
      : shardReq
        ? h('span', { class: 'loot-price' + (p.cosmetics.shards >= shardReq.price ? '' : ' short') }, shardIcon(), fmt(shardReq.price))
        : lockFoot(f.req, ctx);
    const el = h('button', { class: 'pf-item pf-frame-item' + (open ? '' : ' locked') + (on ? ' on' : ''), type: 'button', title: t(f.name) }, framedAvatar(look.avatar, f.id), foot);
    el.addEventListener('click', () => {
      if (!open && shardReq) {
        const left = buyFrame(look, f.id, p.cosmetics.shards);
        if (left === null) {
          shake(el);
          flash(t('{n} more shards needed', { n: fmt(shardReq.price - p.cosmetics.shards) }));
          return;
        }
        p.cosmetics.shards = left;
        balNum.textContent = fmt(left);
        bump(balance);
        audio.play('levelup', 0.8);
        haptic('heavy');
        if (!reducedMotion()) confetti(card, 40);
        flash(t('{name} unlocked!', { name: t(f.name) }));
      } else if (!open) return shake(el);
      look.frame = f.id;
      pick();
    });
    return el;
  };

  const pick = () => {
    audio.play('click');
    haptic('light');
    saveProfile(p);
    renderCard();
    renderGrid();
    cardAva.firstElementChild?.classList.add('anim-pop');
  };

  renderCard();
  renderGrid();
  const body = h('div', { class: 'pf' }, card, h('div', { class: 'pf-side' }, tabs, grid, note));
  return page({ title: t('Profile'), icon: uiIcon('mask', '🦝'), accent: '#7b8cff', cls: 'profile-page', onBack: o.onBack, right: [balance] }, [body]);
}
