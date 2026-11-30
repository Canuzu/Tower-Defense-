/**
 * Modes page: Boss Onslaught (pick an unlocked map) and the fixed challenges. Mirror maps are a
 * switch on the setup screen; the "Through the Looking Glass" challenge plays one.
 */
import { MAPS, MAP_BY_ID } from '../game/maps';
import { BOSS_RUSH, BOSS_RUSH_SHARDS, BOSS_RUSH_XP, CHALLENGES, ruleLines, type FixedChallenge } from '../game/modes';
import { DIFFICULTIES } from '../game/types';
import type { Profile } from '../save/storage';
import { h } from './dom';
import { t } from '../i18n';
import { uiIcon, img, btn, page, chip, stagger, mapImageSrc, starPortraitUrl, MAP_LEVEL, fmt } from './kit';
import { shardIcon } from './kit';

export interface ModesOpts {
  profile: Profile;
  level: number;
  dev: boolean;
  startBossRush: (mapId: string) => void;
  startChallenge: (c: FixedChallenge) => void;
  close: () => void;
}

let bossMap = 'meadow';

export function modesPage(o: ModesOpts): HTMLElement {
  const p = o.profile;
  const unlocked = (id: string) => o.dev || o.level >= (MAP_LEVEL[id] ?? 1);
  const rules = (lines: { key: string; n?: number }[]) => h('ul', { class: 'mode-rules' }, ...lines.map((l) => h('li', null, t(l.key, { n: l.n !== undefined ? fmt(l.n) : '' }))));
  const reward = (xp: number, shards: number, done: boolean) =>
    h('div', { class: 'mode-reward' + (done ? ' done' : '') }, done ? uiIcon('check', '✔') : uiIcon('xp', '⭐'), h('span', null, done ? t('Completed') : `+${xp} XP`), done ? null : h('span', { class: 'mode-shards' }, shardIcon(), `+${shards}`));

  // --- Boss Onslaught ---
  if (!unlocked(bossMap)) bossMap = 'meadow';
  const picker = h('div', { class: 'mode-maps' });
  const pick = () => {
    for (const el of picker.children) el.classList.toggle('on', (el as HTMLElement).dataset.map === bossMap);
  };
  for (const m of MAPS) {
    if (!unlocked(m.id)) continue;
    const b = h('button', { class: 'mode-map', type: 'button', 'data-map': m.id, title: t(m.name) }, img(mapImageSrc(m), '', t(m.name)), h('span', { class: 't-outline' }, t(m.name)));
    b.addEventListener('click', () => {
      bossMap = m.id;
      pick();
    });
    picker.append(b);
  }
  pick();
  const bossDone = !!p.modesDone[BOSS_RUSH.id];
  const boss = h(
    'section',
    { class: 'mode-card boss-card well anim-rise' },
    h('div', { class: 'mode-head' }, img(starPortraitUrl('bad'), 'mode-boss-art', ''), h('div', null, h('h2', { class: 't-outline' }, t(BOSS_RUSH.name)), h('p', null, t(BOSS_RUSH.desc)))),
    rules(ruleLines(BOSS_RUSH)),
    h('div', { class: 'mode-sub t-up' }, t('Map')),
    picker,
    h(
      'div',
      { class: 'mode-foot' },
      reward(BOSS_RUSH_XP, BOSS_RUSH_SHARDS, bossDone),
      p.bossRushBest > 0 ? chip(uiIcon('trophy', '🏆'), t('Best: round {n}', { n: p.bossRushBest }), 'dark') : null,
      btn(t('Start'), 'green', () => o.startBossRush(bossMap), { icon: uiIcon('play', '▶'), cls: 'glint' }),
    ),
  );

  // --- challenges ---
  const cards = CHALLENGES.map((c) => {
    const m = MAP_BY_ID[c.mapId];
    const open = unlocked(m.id);
    const done = !!p.modesDone[c.challenge.id];
    const lines = ruleLines(c.challenge);
    if (c.mirror) lines.unshift({ key: 'Mirror map' });
    return h(
      'section',
      { class: 'mode-card ch-card well' + (open ? '' : ' locked') + (done ? ' done' : '') },
      h(
        'div',
        { class: 'ch-map' + (c.mirror ? ' mirror' : '') },
        img(mapImageSrc(m), '', t(m.name)),
        h('div', { class: 'mc-shade' }),
        chip(null, `${t(m.name)} · ${t(DIFFICULTIES[c.difficulty].name)}`, 'dark ch-where'),
        done ? h('div', { class: 'ch-done' }, uiIcon('check', '✔')) : null,
      ),
      h('h2', { class: 't-outline' }, t(c.challenge.name)),
      h('p', null, t(c.challenge.desc)),
      rules(lines),
      h(
        'div',
        { class: 'mode-foot' },
        reward(c.xp, c.shards, done),
        open
          ? btn(done ? t('Play again') : t('Start'), 'green', () => o.startChallenge(c), { icon: uiIcon('play', '▶') })
          : chip(uiIcon('lock', '🔒'), t('Level {n}', { n: MAP_LEVEL[m.id] ?? 1 }), 'dark'),
      ),
    );
  });
  stagger(cards, 'anim-rise', 2);
  return page({ title: t('Modes'), icon: uiIcon('crown', '👑'), accent: '#ff7a45', cls: 'modes-page', onBack: o.close }, [
    h('div', { class: 'modes' }, boss, h('div', { class: 'mode-sub t-up' }, t('Challenges')), h('div', { class: 'ch-grid' }, ...cards)),
  ]);
}
