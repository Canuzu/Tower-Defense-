/**
 * Weekly event page: this week's event game (map + twist), the three week goals with progress and
 * claim buttons, and a live preview of the exclusive look all three goals earn.
 */
import { COSMETIC_BY_ID, grantCosmetic } from '../game/cosmetics';
import { claimable, goalDone, goalLabel, goalProgress, msLeft, type EventCounters, type EventState, type WeeklyEvent } from '../game/events';
import { MAP_BY_ID } from '../game/maps';
import { DIFFICULTIES } from '../game/types';
import { saveProfile, type Profile } from '../save/storage';
import { audio } from '../audio/audio';
import { haptic } from './haptics';
import { h } from './dom';
import { t } from '../i18n';
import { bar, btn, chip, confetti, fmt, img, mapImageSrc, page, reducedMotion, shardIcon, uiIcon, stagger } from './kit';
import { Particles } from '../render/particles';
import { ghostSprite } from '../render/towerView';
import { scaledSprite, SV } from '../render/spriteCache';
import { drawAura, trailFx } from '../render/cosmeticView';

export interface EventOpts {
  profile: Profile;
  event: WeeklyEvent;
  state: EventState;
  counters: EventCounters;
  play: () => void;
  close: () => void;
  /** profile changed (shards, a new look) */
  onChange: () => void;
}

/** "3 d 4 h" / "5 h 12 min" until the event ends. */
export function timeLeftLabel(ms: number): string {
  const min = Math.max(0, Math.floor(ms / 60000));
  const d = Math.floor(min / 1440);
  const hr = Math.floor((min % 1440) / 60);
  if (d > 0) return t('{d} d {h} h', { d, h: hr });
  return t('{h} h {m} min', { h: hr, m: min % 60 });
}

/** Mods as short lines for the UI. */
export function modLines(ev: WeeklyEvent): string[] {
  const m = ev.mods;
  const out: string[] = [];
  const pct = (x: number) => (x > 1 ? '+' : '−') + Math.round(Math.abs(x - 1) * 100) + '%';
  if (m.golden) out.push(t('Lucky Stars in almost every round'));
  if (m.comets) out.push(t('Extra comet every 5th round'));
  if (m.speed) out.push(t('Star speed {p}', { p: pct(m.speed) }));
  if (m.cash) out.push(t('Cash {p}', { p: pct(m.cash) }));
  if (m.shards) out.push(t('Shards ×{n}', { n: m.shards }));
  if (m.bossHp) out.push(t('Boss health {p}', { p: pct(m.bossHp) }));
  return out;
}

export function eventPage(o: EventOpts): HTMLElement {
  const { event: ev, state: s, counters: now, profile: p } = o;
  const m = MAP_BY_ID[ev.mapId];
  const look = COSMETIC_BY_ID[ev.reward];
  const owned = () => p.cosmetics.owned.includes(look.id);

  const goals = h('div', { class: 'ev-goals' });
  const rewardBox = h('div', { class: 'ev-reward well' });
  const canvas = h('canvas', { class: 'ev-canvas' }) as HTMLCanvasElement;

  const renderGoals = () => {
    goals.replaceChildren(
      ...ev.goals.map((g, i) => {
        const prog = Math.min(g.n, goalProgress(g, s, now));
        const done = goalDone(g, s, now);
        const got = s.claimed.includes(i);
        const action = got
          ? h('span', { class: 'ev-got' }, uiIcon('check', '✔'))
          : done
            ? btn(h('span', null, shardIcon(), `+${g.shards}`), 'gold', () => claim(i), { cls: 'ev-claim glint' })
            : h('span', { class: 'ev-pay' }, shardIcon(), `+${g.shards}`);
        return h(
          'div',
          { class: 'ev-goal well' + (got ? ' got' : done ? ' ready' : '') },
          h('div', { class: 'ev-goal-text' }, h('b', null, t(goalLabel(g), { n: fmt(g.n) })), g.kind === 'event' ? null : bar(prog / g.n, done ? 'green' : 'gold', `${fmt(prog)} / ${fmt(g.n)}`)),
          action,
        );
      }),
    );
    const all = ev.goals.length - s.claimed.length;
    rewardBox.replaceChildren(
      canvas,
      h(
        'div',
        { class: 'ev-reward-text' },
        h('small', { class: 't-up' }, owned() ? t('Yours!') : t('All 3 goals: exclusive look')),
        h('b', { class: 't-outline' }, t(look.name)),
        h('span', null, t(look.desc)),
        owned() ? chip(uiIcon('check', '✔'), t('Wear it in the Star Loot'), 'green') : chip(null, t('{n} goals to go', { n: all }), 'dark'),
      ),
    );
  };

  const claim = (i: number) => {
    if (!claimable(ev, s, now).includes(i)) return;
    s.claimed.push(i);
    p.cosmetics.shards += ev.goals[i].shards;
    audio.play('reward');
    haptic('medium');
    if (s.claimed.length === ev.goals.length && grantCosmetic(p.cosmetics, look.id)) {
      audio.play('levelup');
      haptic('heavy');
      if (!reducedMotion()) confetti(rewardBox, 80);
      rewardBox.classList.add('won');
    }
    saveProfile(p);
    o.onChange();
    renderGoals();
  };

  const won = s.eventWon;
  const diff = DIFFICULTIES[ev.difficulty];
  const card = h(
    'div',
    { class: 'ev-card' },
    h('div', { class: 'ev-map' }, img(mapImageSrc(m), '', t(m.name)), h('div', { class: 'mc-shade' }), chip(null, `${t(m.name)} · ${t(diff.name)}`, 'dark ev-where'), won ? h('div', { class: 'ch-done' }, uiIcon('check', '✔')) : null),
    h('h2', { class: 't-outline' }, t(ev.name)),
    h('p', null, t(ev.desc)),
    h('ul', { class: 'mode-rules' }, h('li', null, t('Survive to round {n}', { n: ev.lastRound })), ...modLines(ev).map((l) => h('li', { class: 'mod' }, l))),
    btn(won ? t('Play again') : t('Play'), 'green', o.play, { size: 'big', icon: uiIcon('play', '▶'), cls: 'ev-play' + (won ? '' : ' glint') }),
  );
  renderGoals();
  stagger([card, goals, rewardBox], 'anim-rise', 1);
  const left = chip(uiIcon('calendar', '📅'), t('Ends in {time}', { time: timeLeftLabel(msLeft()) }), 'dark ev-time');
  const el = page({ title: t('Weekly Event'), icon: uiIcon('target', '🎯'), accent: ev.color, cls: 'event-page', onBack: o.close, right: [left] }, [
    h('div', { class: 'event', style: `--ev:${ev.color}` }, card, h('div', { class: 'ev-side' }, h('div', { class: 'mode-sub t-up' }, t('Goals this week')), goals, rewardBox)),
  ]);

  // --- live preview of the exclusive look: the Slinger with the aura / a test shot with the trail ---
  const P = new Particles();
  let last = performance.now();
  let time = 0;
  let shotX = -1;
  const frame = (nowT: number) => {
    if (!canvas.isConnected && time > 0.5) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (nowT - last) / 1000);
    last = nowT;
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
    const still = reducedMotion();
    const bx = look.slot === 'trail' ? cw * 0.28 : cw * 0.5;
    const by = ch * 0.82;
    const size = Math.min(ch * 0.86, cw * 0.7);
    P.update(dt);
    P.drawGround(ctx);
    const spr = ghostSprite('tower', 'spike');
    if (spr) {
      const H = size;
      const W = (H * spr.w) / spr.h;
      if (look.slot === 'aura') drawAura(ctx, P, bx, by - spr.ay * H * 0.5, size * 0.32, look.id, time, still, !still);
      const bob = still ? 0 : Math.sin(time * 2.2) * 2;
      ctx.drawImage(scaledSprite(spr, W * dpr, SV.Normal), bx - spr.ax * W, by - spr.ay * H + bob, W, H);
    }
    if (look.slot === 'trail' && !still) {
      if (shotX < 0 || shotX > cw + 10) shotX = bx + size * 0.12;
      shotX += cw * 0.5 * dt;
      const sy = by - size * 0.45;
      trailFx(P, shotX, sy, look.id);
      ctx.fillStyle = '#fff6d6';
      ctx.strokeStyle = '#1b0f3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(shotX, sy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    P.draw(ctx, 1, dpr, 0, 0);
  };
  requestAnimationFrame(frame);
  return el;
}
