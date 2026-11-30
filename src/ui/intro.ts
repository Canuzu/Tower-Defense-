/**
 * First-start intro (about 11 s, skippable, tap = next beat): a quiet night over Raccoon Valley,
 * grumpy stars rain from the sky, a huge one looms over the stash, the bandits pop up with their
 * gadgets and the logo slams in. Built from the painted sprites already in the game (key art,
 * stars, raccoons, logo), so it costs no extra download. Sound starts with the first tap (browsers
 * and iOS only allow audio after a gesture).
 */
import { h } from './dom';
import { img, twinkles, confetti, btn, uiIcon, towerPortraitUrl, heroPortraitUrl, starPortraitUrl, reducedMotion } from './kit';
import { uiIconUrl } from '../render/art';
import { audio } from '../audio/audio';
import { haptic } from './haptics';
import { t } from '../i18n';
import type { GloopId } from '../game/gloops';

/** start of each beat (ms); the last one waits for the button */
const BEATS = [0, 2600, 5600, 8200];
const RAIN: GloopId[] = ['red', 'blue', 'green', 'yellow', 'pink', 'purple', 'white', 'zebra', 'rainbow', 'ceramic', 'red', 'yellow', 'blue', 'pink'];
const CREW: { id: string; hero?: boolean }[] = [{ id: 'spike' }, { id: 'boomer' }, { id: 'nova', hero: true }, { id: 'frost' }, { id: 'hoot' }];

export function playIntro(root: HTMLElement, onDone: () => void): void {
  const art = uiIconUrl('keyart');
  const logoUrl = uiIconUrl('logo');
  const caption = h('p', { class: 'in-cap t-title' });
  const sky = h('div', { class: 'in-sky' }, art ? img(art, 'in-art') : null, h('div', { class: 'in-night' }));
  const rain = h('div', { class: 'in-rain', 'aria-hidden': 'true' });
  const giant = h('div', { class: 'in-giant', 'aria-hidden': 'true' }, img(starPortraitUrl('moab')));
  const crew = h('div', { class: 'in-crew', 'aria-hidden': 'true' });
  const logo = h('div', { class: 'in-logo' }, logoUrl ? img(logoUrl, '', 'Star Bandits') : h('div', { class: 'wordmark t-title' }, 'STAR BANDITS'));
  const flash = h('div', { class: 'in-flash', 'aria-hidden': 'true' });
  const dots = h('div', { class: 'in-dots', 'aria-hidden': 'true' }, ...BEATS.map(() => h('i')));
  const skip = h('button', { class: 'in-skip', type: 'button' }, t('Skip'), h('span', { class: 'in-skip-ico' }, '»'));
  const go = btn(t("Let's go!"), 'green', () => finish(), { size: 'big', cls: 'in-go glint', icon: uiIcon('play', '▶') });
  const el = h(
    'div',
    { class: 'intro beat-0', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Star Bandits' },
    sky,
    twinkles(30, 21, 14),
    rain,
    giant,
    crew,
    flash,
    h('div', { class: 'in-bottom' }, caption, h('div', { class: 'in-go-row' }, go)),
    logo,
    dots,
    skip,
  );

  for (let i = 0; i < RAIN.length; i++) {
    const s = img(starPortraitUrl(RAIN[i]), 'in-drop');
    // spread over the sky, staggered, a few big ones close to the camera
    const big = i % 5 === 2;
    s.style.cssText = `--x:${(i * 37) % 100}%;--d:${(i * 0.19).toFixed(2)}s;--s:${big ? 1.7 : 0.7 + ((i * 13) % 7) / 10};--t:${big ? 1.1 : 1.5 + ((i * 7) % 5) / 10}s`;
    rain.append(h('div', { class: 'in-trail', style: s.style.cssText }), s);
  }
  CREW.forEach((c, i) => {
    const url = c.hero ? heroPortraitUrl(c.id, 1) : towerPortraitUrl(c.id);
    crew.append(h('div', { class: 'in-mate' + (c.hero ? ' hero' : ''), style: `--d:${(i * 0.13).toFixed(2)}s` }, img(url)));
  });

  const lines = [t('A quiet night in Raccoon Valley…'), t('Then the stars fell from the sky. And they were GRUMPY.'), t('They are after the bandits’ treasure stash!'), t('Time for the STAR BANDITS!')];
  let beat = -1;
  let timer = 0;
  let done = false;

  const setBeat = (b: number) => {
    if (done || b === beat) return;
    beat = b;
    el.className = `intro beat-${b}`;
    dots.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i <= b));
    caption.textContent = lines[b];
    caption.classList.remove('in-cap-anim');
    void caption.offsetWidth;
    caption.classList.add('in-cap-anim');
    if (b === 1) {
      audio.play('boss', 0.5);
      haptic('medium');
    } else if (b === 2) {
      audio.play('bomb', 0.6);
      haptic('heavy');
    } else if (b === 3) {
      audio.play('levelup', 0.8);
      haptic('heavy');
      setTimeout(() => !done && confetti(el, 60), 650);
      requestAnimationFrame(() => go.focus({ preventScroll: true }));
    }
    clearTimeout(timer);
    if (b < BEATS.length - 1) timer = window.setTimeout(() => setBeat(b + 1), BEATS[b + 1] - BEATS[b]);
  };

  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    window.removeEventListener('keydown', onKey, true);
    audio.play('click');
    el.classList.add('out');
    setTimeout(() => el.remove(), reducedMotion() ? 0 : 450);
    onDone();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopImmediatePropagation();
      finish();
    } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
      if (beat < BEATS.length - 1) {
        e.preventDefault();
        setBeat(beat + 1);
      }
    }
  };

  // tap anywhere: next beat (the last beat waits for "Let's go!")
  el.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('.in-skip, .in-go')) return;
    if (beat < BEATS.length - 1) setBeat(beat + 1);
  });
  skip.addEventListener('click', finish);
  window.addEventListener('keydown', onKey, true);
  root.append(el);
  requestAnimationFrame(() => setBeat(0));
}
