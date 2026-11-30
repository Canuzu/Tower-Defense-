/**
 * Campaign page ("Star Journey"): a world map of six chapter islands, each with four level nodes on
 * a dotted trail, and a panel for the chosen level (rules, stars, reward, play). Plus the story
 * scenes: the gang (and the Star Emperor) talk in speech bubbles between chapters.
 */
import { CHAPTERS, MAX_STARS, SPEAKERS, chapterDone, levelOpen, levelReward, nextLevel, totalStars, type CampaignLevel, type Chapter, type StoryLine, campaignCash } from '../game/campaign';
import { MAP_BY_ID } from '../game/maps';
import { DIFFICULTIES } from '../game/types';
import type { Profile } from '../save/storage';
import { h } from './dom';
import { t } from '../i18n';
import { btn, chip, fmt, heroPortraitUrl, img, mapImageSrc, page, shardIcon, starPortraitUrl, towerPortraitUrl, twinkles, uiIcon, stagger, reducedMotion } from './kit';
import { audio } from '../audio/audio';
import type { GloopId } from '../game/gloops';

export interface CampaignOpts {
  profile: Profile;
  close: () => void;
  play: (level: CampaignLevel) => void;
  /** chapter intro not seen yet: show it (then `then`) */
  story: (lines: StoryLine[], key: string, then: () => void) => void;
}

/** node positions on an island (percent of its width / height) */
const NODES = [
  [17, 70],
  [39, 34],
  [62, 66],
  [84, 30],
];

const starRow = (n: number, cls = '') =>
  h('span', { class: ('lv-stars ' + cls).trim(), 'aria-label': t('{n} of 3 stars', { n }) }, ...[0, 1, 2].map((i) => uiIcon('star', '★', i < n ? 'on' : 'off')));

let lastSelected: string | null = null;

export function campaignPage(o: CampaignOpts): HTMLElement {
  const prog = o.profile.campaign;
  const next = nextLevel(prog);
  let selected = lastSelected && levelOpen(prog, lastSelected) ? lastSelected : (next ?? CHAPTERS[CHAPTERS.length - 1].levels[3]).id;

  const panel = h('div', { class: 'lv-panel well' });
  const nodes = new Map<string, HTMLElement>();

  const select = (lv: CampaignLevel, scroll = false) => {
    selected = lv.id;
    lastSelected = lv.id;
    for (const [id, n] of nodes) n.classList.toggle('sel', id === lv.id);
    renderPanel(lv);
    if (scroll) nodes.get(lv.id)?.closest('.island')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  };

  const renderPanel = (lv: CampaignLevel) => {
    const ch = CHAPTERS.find((c) => c.levels.includes(lv))!;
    const m = MAP_BY_ID[lv.mapId];
    const stars = prog[lv.id] ?? 0;
    const rw = levelReward(lv);
    const n = ch.levels.indexOf(lv) + 1;
    const rules: string[] = [t('Rounds {a}–{b}', { a: lv.startRound, b: lv.lastRound })];
    if (lv.startRound > 1) rules.push(t('Starting cash {n}', { n: fmt(campaignCash(lv)) }));
    if (lv.rules?.lives !== undefined) rules.push(t('{n} lives', { n: lv.rules.lives }));
    if (lv.rules?.maxTowers !== undefined) rules.push(t('At most {n} bandits', { n: lv.rules.maxTowers }));
    if (lv.rules?.maxTier !== undefined) rules.push(t('Upgrades up to tier {n}', { n: lv.rules.maxTier }));
    if (lv.rules?.noHero) rules.push(t('No hero'));
    const play = btn(stars ? t('Play again') : t('Play'), 'green', () => o.play(lv), { size: 'big', icon: uiIcon('play', '▶'), cls: stars ? '' : 'glint' });
    play.classList.add('lv-play');
    panel.replaceChildren(
      h('div', { class: 'lv-thumb' }, img(mapImageSrc(m), '', t(m.name)), lv.boss ? h('div', { class: 'lv-boss' }, img(starPortraitUrl(lv.boss as GloopId), '', '')) : null),
      h(
        'div',
        { class: 'lv-info' },
        h('div', { class: 'lv-kicker t-up' }, `${t(ch.name)} · ${t('Level {n}', { n })}`),
        h('h2', { class: 't-outline' }, t(lv.name)),
        h('div', { class: 'lv-where' }, `${t(m.name)} · `, h('b', { style: `color:${DIFFICULTIES[lv.difficulty].color}` }, t(DIFFICULTIES[lv.difficulty].name))),
        h('ul', { class: 'mode-rules' }, ...rules.map((r) => h('li', null, r)), lv.boss ? h('li', { class: 'boss' }, t('Boss in the last round')) : null),
        lv.tip ? h('p', { class: 'lv-tip' }, t(lv.tip)) : null,
      ),
      h(
        'div',
        { class: 'lv-side' },
        starRow(stars, 'big'),
        stars
          ? h('div', { class: 'mode-reward done' }, uiIcon('check', '✔'), h('span', null, stars < 3 ? t('Win with fewer lives lost for more stars') : t('Perfect!')))
          : h('div', { class: 'mode-reward' }, uiIcon('xp', '⭐'), h('span', null, `+${rw.xp} XP`), h('span', { class: 'mode-shards' }, shardIcon(), `+${rw.shards}`)),
        play,
      ),
    );
  };

  // --- the world map: one island per chapter ---
  const world = h('div', { class: 'world' });
  CHAPTERS.forEach((ch, ci) => {
    const open = levelOpen(prog, ch.levels[0].id);
    const done = chapterDone(prog, ch);
    const stars = ch.levels.reduce((s, l) => s + (prog[l.id] ?? 0), 0);
    const pts = NODES.map(([x, y]) => `${x},${y}`).join(' ');
    const trail = h('div', {
      class: 'isl-trail',
      'aria-hidden': 'true',
      html: `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="rgba(18,10,43,.55)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><polyline points="${pts}" fill="none" stroke="#fff6d8" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke-width:5px"/></svg>`,
    });
    const isl = h(
      'section',
      { class: 'island' + (open ? '' : ' locked') + (done ? ' done' : ''), style: `--ci:${ci}` },
      h('div', { class: 'isl-art' }, img(mapImageSrc(MAP_BY_ID[ch.mapId]), '', t(ch.name)), h('div', { class: 'isl-shade' })),
      trail,
      h('div', { class: 'isl-head' }, h('span', { class: 'isl-num' }, String(ci + 1)), h('b', { class: 't-outline' }, t(ch.name)), h('span', { class: 'isl-count' }, uiIcon('star', '★'), `${stars}/12`)),
      open ? null : h('div', { class: 'isl-lock' }, uiIcon('lock', '🔒'), h('span', null, t('Finish chapter {n}', { n: ci }))),
    );
    ch.levels.forEach((lv, li) => {
      const lvOpen = levelOpen(prog, lv.id);
      const s = prog[lv.id] ?? 0;
      const [x, y] = NODES[li];
      const node = h(
        'button',
        {
          class: 'lv-node' + (lvOpen ? '' : ' locked') + (s ? ' won' : '') + (lv.boss ? ' boss' : '') + (next?.id === lv.id ? ' next' : ''),
          type: 'button',
          style: `left:${x}%;top:${y}%`,
          'data-level': lv.id,
          title: t(lv.name),
          'aria-label': `${t(lv.name)}${lvOpen ? '' : ' (' + t('locked') + ')'}`,
        },
        h('span', { class: 'lv-disc' }, lv.boss ? img(starPortraitUrl(lv.boss as GloopId), 'lv-boss-ico', '') : h('b', null, String(li + 1)), lvOpen ? null : uiIcon('lock', '🔒', 'lv-lock')),
        lvOpen ? starRow(s) : null,
      );
      if (lvOpen)
        node.addEventListener('click', () => {
          audio.play('click');
          select(lv);
          // a chapter's story plays the first time one of its levels is picked
          const key = ch.id + ':intro';
          if (!o.profile.story.includes(key)) o.story(ch.intro, key, () => {});
        });
      nodes.set(lv.id, node);
      isl.append(node);
    });
    world.append(isl);
  });
  stagger([...world.children] as HTMLElement[], 'anim-rise', 1);

  const total = totalStars(prog);
  const head = chip(uiIcon('star', '★'), `${total} / ${MAX_STARS}`, 'dark camp-total');
  const el = page({ title: t('Campaign'), icon: uiIcon('globe', '🗺️'), accent: '#ffd166', cls: 'campaign-page', onBack: o.close, right: [head] }, [
    h('div', { class: 'camp' }, h('div', { class: 'world-wrap' }, twinkles(24, 5, 12), world), panel),
  ]);
  const first = CHAPTERS.flatMap((c) => c.levels).find((l) => l.id === selected)!;
  select(first);
  requestAnimationFrame(() => nodes.get(selected)?.closest('.island')?.scrollIntoView({ inline: 'center', block: 'nearest' }));
  return el;
}

/** The chapter whose intro should play when the campaign opens (the next level's chapter), if unseen. */
export function pendingIntro(p: Profile): Chapter | null {
  const lv = nextLevel(p.campaign) ?? null;
  if (!lv) return null;
  const ch = CHAPTERS.find((c) => c.levels.includes(lv))!;
  return p.story.includes(ch.id + ':intro') ? null : ch;
}

/**
 * A story scene: speakers slide in with a speech bubble, tap (or Space / Enter) for the next line,
 * Skip ends it. Appended to `root`; `onDone` runs when it closes.
 */
export function storyScene(root: HTMLElement, lines: StoryLine[], onDone: () => void): HTMLElement {
  let i = -1;
  const portrait = h('div', { class: 'st-who' });
  const name = h('div', { class: 'st-name t-outline' });
  const text = h('p', { class: 'st-text' });
  const bubble = h('div', { class: 'st-bubble' }, name, text, h('div', { class: 'st-more' }, '▼'));
  const dots = h('div', { class: 'st-dots' }, ...lines.map(() => h('i')));
  const skip = h('button', { class: 'in-skip st-skip', type: 'button' }, t('Skip'), h('span', { class: 'in-skip-ico' }, '»'));
  const el = h('div', { class: 'story', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Story') }, twinkles(18, 11, 12), h('div', { class: 'st-stage' }, portrait, bubble), dots, skip);
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', key, true);
    el.classList.add('out');
    setTimeout(() => el.remove(), 260);
    onDone();
  };
  const show = () => {
    i++;
    if (i >= lines.length) return finish();
    const ln = lines[i];
    const sp = SPEAKERS[ln.who];
    const url = sp.kind === 'hero' ? heroPortraitUrl(sp.id, 1) : sp.kind === 'star' ? starPortraitUrl(sp.id as GloopId) : towerPortraitUrl(sp.id);
    const same = i > 0 && lines[i - 1].who === ln.who;
    if (!same) {
      portrait.replaceChildren(img(url, 'st-art', ''));
      portrait.className = 'st-who ' + (sp.kind === 'star' ? 'villain' : 'gang');
      // re-trigger the slide-in
      void portrait.offsetWidth;
      portrait.classList.add('in');
    }
    el.classList.toggle('villain', sp.kind === 'star');
    name.textContent = t(sp.name);
    text.textContent = t(ln.text);
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
    [...dots.children].forEach((d, k) => d.classList.toggle('on', k <= i));
    audio.play(sp.kind === 'star' && !same ? 'boss' : 'click', sp.kind === 'star' ? 0.5 : 1);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      finish();
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      show();
    }
  };
  el.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('.st-skip')) return;
    show();
  });
  skip.addEventListener('click', (e) => {
    e.stopPropagation();
    finish();
  });
  window.addEventListener('keydown', key, true);
  root.append(el);
  show();
  return el;
}
