/**
 * Star Loot page: spend star shards on looks for the bandits. Pick a bandit on the left, see it in
 * the live preview (coat, pedestal and a test shot with its trail), and buy or wear looks on the
 * right, one tab per slot. Bought looks can be worn by every bandit type.
 */
import { EVENT_BY_ID } from '../game/events';
import { COSMETICS, COSMETIC_BY_ID, RARITY_COLOR, SLOTS, buyCosmetic, equipCosmetic, type CosmeticDef, type CosmeticSlot } from '../game/cosmetics';
import { TOWERS, TOWER_ORDER } from '../game/towers';
import type { TowerId } from '../game/towerTypes';
import { saveProfile, type Profile } from '../save/storage';
import { audio } from '../audio/audio';
import { haptic } from './haptics';
import { h, clear } from './dom';
import { t } from '../i18n';
import { page, img, shardIcon, uiIcon, towerPortraitUrl, fmt, bump, confetti, reducedMotion, chip } from './kit';
import { Particles, PK } from '../render/particles';
import { ghostSprite } from '../render/towerView';
import { scaledSprite, SV, SKIN_VARIANT } from '../render/spriteCache';
import { drawPedestal, trailFx } from '../render/cosmeticView';

const SLOT_NAME: Record<CosmeticSlot, string> = { skin: 'Coats', pedestal: 'Pedestals', trail: 'Trails' };
const SLOT_ICON: Record<CosmeticSlot, string> = { skin: '🎨', pedestal: '⭕', trail: '✨' };
const RARITY_NAME = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' } as const;

export interface LootOpts {
  profile: Profile;
  unlocked: (id: TowerId) => boolean;
  onBack: () => void;
  /** outfits changed (the battlefield renderer reads them live) */
  onChange: () => void;
}

export function lootPage(o: LootOpts): HTMLElement {
  const p = o.profile;
  const cos = p.cosmetics;
  const order = TOWER_ORDER.filter((id) => o.unlocked(id));
  let sel: TowerId = order[0] ?? 'spike';
  let slot: CosmeticSlot = 'skin';

  const balNum = h('b', { class: 't-num' }, fmt(cos.shards));
  const balance = h('div', { class: 'pill shard-pill', title: t('Star shards') }, shardIcon(), balNum);

  // --- bandit picker -----------------------------------------------------------------------
  const picker = h('div', { class: 'loot-picker', role: 'listbox', 'aria-label': t('Bandits') });
  const pickBtns = new Map<TowerId, HTMLElement>();
  for (const id of TOWER_ORDER) {
    const open = o.unlocked(id);
    const b = h(
      'button',
      { class: 'loot-pick' + (open ? '' : ' locked'), type: 'button', role: 'option', title: t(TOWERS[id].name), 'aria-label': t(TOWERS[id].name), disabled: open ? undefined : 'true' },
      img(towerPortraitUrl(id), 'loot-pick-img'),
      open ? null : uiIcon('lock', '🔒', 'loot-lock'),
    );
    if (open)
      b.addEventListener('click', () => {
        if (sel === id) return;
        sel = id;
        audio.play('click');
        refresh();
      });
    pickBtns.set(id, b);
    picker.append(b);
  }

  // --- preview -----------------------------------------------------------------------------
  const canvas = h('canvas', { class: 'loot-canvas' }) as HTMLCanvasElement;
  const name = h('b', { class: 't-outline loot-name' });
  const worn = h('div', { class: 'loot-worn' });
  const preview = h('div', { class: 'loot-preview' }, canvas, h('div', { class: 'loot-caption' }, name, worn));

  // --- shop --------------------------------------------------------------------------------
  const tabs = h('div', { class: 'tabs loot-tabs', role: 'tablist' });
  const tabBtns = new Map<CosmeticSlot, HTMLElement>();
  for (const s of SLOTS) {
    const b = h('button', { class: 'tab', type: 'button', role: 'tab' }, h('span', { class: 'tab-ico', 'aria-hidden': 'true' }, SLOT_ICON[s]), t(SLOT_NAME[s]));
    b.addEventListener('click', () => {
      if (slot === s) return;
      slot = s;
      audio.play('tab');
      refresh();
    });
    tabBtns.set(s, b);
    tabs.append(b);
  }
  const grid = h('div', { class: 'loot-grid' });
  const shop = h('div', { class: 'loot-shop' }, tabs, grid);

  const body = h('div', { class: 'loot' }, picker, preview, shop);

  const swatch = (c: CosmeticDef) => h('span', { class: `loot-swatch sw-${c.slot}`, style: `--c1:${c.color};--c2:${c.color2}`, 'aria-hidden': 'true' });

  const itemCard = (c: CosmeticDef) => {
    const owned = cos.owned.includes(c.id);
    const wearing = cos.outfits[sel]?.[c.slot] === c.id;
    const afford = cos.shards >= c.price;
    const foot = wearing
      ? h('span', { class: 'loot-state on' }, uiIcon('check', '✓'), t('Worn'))
      : owned
        ? h('span', { class: 'loot-state' }, t('Wear'))
        : c.event
          ? h('span', { class: 'loot-price event' }, uiIcon('calendar', '📅'), t('Event'))
          : h('span', { class: 'loot-price' + (afford ? '' : ' short') }, shardIcon(), fmt(c.price));
    const el = h(
      'button',
      { class: `loot-item r-${c.rarity}` + (owned ? ' owned' : '') + (wearing ? ' wearing' : ''), type: 'button', style: `--rc:${RARITY_COLOR[c.rarity]}`, title: t(c.desc) },
      swatch(c),
      h('span', { class: 'loot-item-text' }, h('b', null, t(c.name)), h('small', { class: 'loot-rarity' }, t(RARITY_NAME[c.rarity]))),
      foot,
    );
    el.addEventListener('click', () => tapItem(c, el));
    return el;
  };

  const tapItem = (c: CosmeticDef, el: HTMLElement) => {
    const owned = cos.owned.includes(c.id);
    if (!owned && c.event) {
      audio.play('error');
      el.classList.remove('shake');
      void el.offsetWidth;
      el.classList.add('shake');
      flash(t('Only from the weekly event “{name}”', { name: t(EVENT_BY_ID[c.event]?.name ?? '') }));
      return;
    }
    if (!owned) {
      if (!buyCosmetic(cos, c.id)) {
        audio.play('error');
        el.classList.remove('shake');
        void el.offsetWidth;
        el.classList.add('shake');
        flash(t('{n} more shards needed', { n: fmt(c.price - cos.shards) }));
        return;
      }
      // bought: put it on right away and celebrate
      equipCosmetic(cos, sel, c.slot, c.id);
      audio.play('levelup', 0.8);
      haptic('heavy');
      bump(balance);
      if (!reducedMotion()) confetti(preview, c.rarity === 'legendary' ? 70 : 40);
      burst = 1;
      flash(t('{name} unlocked!', { name: t(c.name) }));
    } else {
      const wearing = cos.outfits[sel]?.[c.slot] === c.id;
      equipCosmetic(cos, sel, c.slot, wearing ? null : c.id);
      audio.play(wearing ? 'click' : 'upgrade');
      haptic('light');
      if (!wearing) burst = 1;
    }
    saveProfile(p);
    o.onChange();
    refresh();
  };

  const toast = h('div', { class: 'loot-toast', role: 'status' });
  let toastT = 0;
  const flash = (text: string) => {
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(toastT);
    toastT = window.setTimeout(() => toast.classList.remove('show'), 1800);
  };
  preview.append(toast);

  const refresh = () => {
    for (const [id, b] of pickBtns) {
      b.classList.toggle('on', id === sel);
      b.setAttribute('aria-selected', String(id === sel));
      b.classList.toggle('dressed', !!Object.keys(cos.outfits[id] ?? {}).length);
    }
    for (const [s, b] of tabBtns) {
      b.classList.toggle('on', s === slot);
      b.setAttribute('aria-selected', String(s === slot));
    }
    balNum.textContent = fmt(cos.shards);
    name.textContent = t(TOWERS[sel].name);
    clear(worn);
    const outfit = cos.outfits[sel] ?? {};
    for (const s of SLOTS) {
      const id = outfit[s];
      if (id) worn.append(chip(null, t(COSMETIC_BY_ID[id].name), 'dark loot-chip'));
    }
    if (!worn.childElementCount) worn.append(h('small', null, t('Plain look')));
    clear(grid);
    for (const c of COSMETICS) if (c.slot === slot) grid.append(itemCard(c));
  };

  // --- preview loop ------------------------------------------------------------------------
  const P = new Particles();
  let burst = 0;
  let shotT = 0;
  let last = performance.now();
  let time = 0;
  const shot = { x: 0, y: 0, on: false, vx: 0 };
  const frame = (now: number) => {
    if (!canvas.isConnected && time > 0.5) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (!cw || !ch) return;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    }
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const outfit = cos.outfits[sel] ?? {};
    const still = reducedMotion();
    // bandit stands left of centre so its test shot has room to fly
    const bx = cw * 0.36;
    const by = ch * 0.76;
    const size = Math.min(ch * 0.62, cw * 0.5);
    // ground
    ctx.fillStyle = 'rgba(10, 5, 30, 0.35)';
    ctx.beginPath();
    ctx.ellipse(bx, by, size * 0.42, size * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    if (outfit.pedestal) drawPedestal(ctx, P, bx, by, size * 0.34, outfit.pedestal, time, still, !still);
    P.update(dt);
    P.drawGround(ctx);
    // the bandit, gently bobbing
    const spr = ghostSprite('tower', sel);
    if (spr) {
      const H = size;
      const W = (H * spr.w) / spr.h;
      const v = outfit.skin ? SKIN_VARIANT[outfit.skin] ?? SV.Normal : SV.Normal;
      const im = scaledSprite(spr, W * dpr, v);
      const bob = still ? 0 : Math.sin(time * 2.2) * 2;
      const sq = 1 + burst * 0.12;
      ctx.drawImage(im, bx - spr.ax * W * sq, by - spr.ay * H * (2 - sq) + bob, W * sq, H * (2 - sq));
      if (burst > 0 && !still) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = burst * 0.6;
        ctx.drawImage(scaledSprite(spr, W * dpr, SV.White), bx - spr.ax * W, by - spr.ay * H + bob, W, H);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
    }
    if (burst > 0) {
      if (burst === 1 && !still) for (let i = 0; i < 14; i++) P.spawn(PK.Star, bx + (Math.random() - 0.5) * size * 0.5, by - Math.random() * size * 0.8, { vy: -60 - Math.random() * 60, life: 0.8, size: 5 + Math.random() * 4, color: i % 2 ? '#ffe27a' : '#ffffff', vr: 4 });
      burst = Math.max(0, burst - dt * 2.5);
    }
    // test shot with the trail
    shotT -= dt;
    if (shotT <= 0 && outfit.trail && !still) {
      shotT = 1.4;
      shot.on = true;
      shot.x = bx + size * 0.12;
      shot.y = by - size * 0.45;
      shot.vx = cw * 0.55;
    }
    if (shot.on) {
      shot.x += shot.vx * dt;
      if (outfit.trail) trailFx(P, shot.x, shot.y, outfit.trail);
      ctx.fillStyle = '#fff6d6';
      ctx.strokeStyle = '#1b0f3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (shot.x > cw + 10) shot.on = false;
    }
    P.draw(ctx, 1, dpr, 0, 0);
  };

  const el = page({ title: t('Star Loot'), icon: shardIcon(), accent: '#b48cff', cls: 'loot-page', onBack: o.onBack, right: [balance] }, [body]);
  refresh();
  requestAnimationFrame(frame);
  return el;
}
