/**
 * Balance probe: a scripted "reasonable player" plays real games. Run with
 *   BALANCE=1 npx vitest run tests/balance.test.ts
 * It prints how far the bot gets so difficulty changes can be compared.
 */
import { describe, it } from 'vitest';
import { play, PLAN } from './bot';
import type { ProgressState } from '../src/game/progression';

describe.runIf(process.env.BALANCE)('balance with bandit progression (fresh profile)', () => {
  it('first games', () => {
    const prog: ProgressState = { towerXp: {}, towerXpTotal: {}, towerUnlocks: {} };
    for (const [map, diff] of [['meadow', 'easy'], ['meadow', 'easy'], ['meadow', 'medium'], ['caverns', 'easy']] as const) {
      const r = play(map, diff, prog);
      const xp = Object.entries(prog.towerXpTotal).map(([k, v]) => `${k}:${Math.round(v!)}`).join(' ');
      const un = Object.entries(prog.towerUnlocks).map(([k, v]) => `${k}:${v!.join('')}`).join(' ');
      console.log(`fresh ${map} ${diff} -> round ${r.round}${r.won ? ' WON' : ''} lives ${r.lives} | xp ${xp} | unlocks ${un}`);
    }
  }, 900000);
});

describe.runIf(process.env.BALANCE)('balance', () => {
  for (const map of ['meadow', 'caverns', 'forge', 'rivers']) {
    for (const diff of ['easy', 'medium', 'hard'] as const) {
      it(`${map} ${diff}`, () => {
        const r = play(map, diff);
        console.log(`${map.padEnd(8)} ${diff.padEnd(6)} -> reached round ${r.round}${r.won ? ' (WON)' : ''}, lives ${r.lives}, towers ${r.towers}, plan step ${r.step}/${PLAN.length}`);
      }, 600000);
    }
  }
});
