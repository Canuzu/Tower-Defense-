// End-to-end click tests in headless Chromium against a real dev server, with assertions.
// Usage: npm run e2e   (exits 1 on the first failed check; screenshots of failures in screens/e2e-*.png)
// Chromium: PW_CHROMIUM=/path/to/chrome, otherwise /opt/pw-browsers/chromium, otherwise Playwright's own.
import { existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const exe = process.env.PW_CHROMIUM || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
mkdirSync('screens', { recursive: true });

const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

let failed = 0;
let passed = 0;
function check(name, ok, detail = '') {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ok ' : 'FAIL '} ${name}${detail ? '  ' + detail : ''}`);
}

/** Runs one scenario in a fresh context; page errors fail it. */
async function scenario(name, ctxOpts, fn) {
  console.log(name);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...ctxOpts });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  try {
    await fn(page, ctx);
  } catch (e) {
    check('scenario ran to the end', false, String(e.message).split('\n')[0]);
    await page.screenshot({ path: `screens/e2e-${name.replace(/\W+/g, '-')}.png` }).catch(() => {});
  }
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

const game = (page) => page.evaluate(() => {
  const g = window.__app.game;
  return g && { towers: g.towers.length, cash: Math.floor(g.cash), round: g.round, lives: g.lives, active: g.roundActive, over: g.over, won: g.won };
});

/** A fresh profile starts with the intro: skip it. */
async function skipIntro(page) {
  await page.locator('.in-skip').click();
  await page.locator('.intro').waitFor({ state: 'detached' });
}

/** Fresh profile, menu -> first map -> difficulty -> game. */
async function startFirstMap(page, diff = 1, query = '') {
  await page.goto(base + query);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await skipIntro(page);
  await page.locator('.btn.big').click();
  await page.locator('.mapcard').first().click();
  await page.locator('.diff-tile').nth(diff).click();
  await page.locator('.setup-actions .btn.green').click();
  await page.waitForFunction(() => window.__app?.game && window.__app.renderer);
  await page.waitForTimeout(300);
}

await scenario('First start: the intro plays, taps advance it, and it only plays once', {}, async (page) => {
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('.intro').waitFor();
  check('intro opens on the first start', true);
  for (let i = 0; i < 3; i++) await page.locator('.intro').click({ position: { x: 300, y: 300 } });
  await page.locator('.in-go').waitFor({ state: 'visible' });
  check('taps reach the last beat', await page.locator('.intro.beat-3').count() === 1);
  await page.waitForTimeout(1600);
  await page.locator('.in-go').click();
  await page.locator('.intro').waitFor({ state: 'detached' });
  check('"Let\'s go" closes it and marks it seen', await page.evaluate(() => window.__app.profile.introSeen));
  await page.reload();
  await page.locator('.menu-dock').waitFor();
  await page.waitForTimeout(500);
  check('no intro on the next start', (await page.locator('.intro').count()) === 0);
});

await scenario('Desktop: tutorial, placing, round, upgrade, game over, retry, victory', {}, async (page) => {
  await startFirstMap(page);
  check('tutorial toast shows', (await page.locator('.toast').count()) > 0);
  const card = page.locator('.card[data-id="spike"]');
  const box = await card.boundingBox();
  const target = await page.evaluate(() => window.__app.renderer.worldToScreen(560, 225));
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(700, 300, { steps: 6 });
  await page.mouse.move(target.x, target.y, { steps: 8 });
  await page.mouse.up();
  let s = await game(page);
  check('drag & drop places a bandit and charges for it', s.towers === 1 && s.cash < 650, JSON.stringify(s));
  // tap the card, then the map
  await card.click();
  const t2 = await page.evaluate(() => window.__app.renderer.worldToScreen(330, 470));
  await page.mouse.move(t2.x, t2.y, { steps: 4 });
  await page.mouse.click(t2.x, t2.y);
  s = await game(page);
  check('tap card + tap map places a second bandit', s.towers === 2, JSON.stringify(s));
  // placing on the track is refused
  const before = s.cash;
  const onTrack = await page.evaluate(() => { const p = window.__app.game.paths[0]; const i = Math.floor(p.count * 0.3); return window.__app.renderer.worldToScreen(p.xs[i], p.ys[i]); });
  await card.click();
  await page.mouse.move(onTrack.x, onTrack.y, { steps: 4 });
  await page.mouse.click(onTrack.x, onTrack.y);
  s = await game(page);
  check('placing on the track is refused', s.towers === 2 && s.cash === before, JSON.stringify(s));
  // a click where it can't stand puts the bandit back (Can's change list, point 2)
  check('and puts the bandit back', await page.evaluate(() => !window.__app.hud.placing));
  // play, then speed up twice
  await page.locator('.play').click({ force: true });
  await page.waitForTimeout(200);
  const lives0 = (await game(page)).lives;
  check('play starts the round', (await game(page)).active);
  await page.locator('.play').click({ force: true });
  await page.locator('.play').click({ force: true });
  check('play button cycles to 3x', (await page.evaluate(() => window.__app.game.speed)) === 3);
  await page.waitForFunction(() => !window.__app.game.roundActive, null, { timeout: 60000 });
  s = await game(page);
  check('round 1 is cleared without leaks', s.round === 2 && s.lives === lives0, JSON.stringify(s));
  // select a bandit and buy an upgrade through the panel
  const tpos = await page.evaluate(() => { const t = window.__app.game.towers[0]; return window.__app.renderer.worldToScreen(t.x, t.y - 15); });
  await page.waitForTimeout(400);
  await page.mouse.click(tpos.x, tpos.y);
  await page.locator('.upanel .buy').first().click({ force: true });
  await page.waitForTimeout(200);
  const tiers = await page.evaluate(() => window.__app.game.towers[0].tiers);
  check('upgrade panel buys tier 1', tiers.reduce((a, b) => a + b, 0) === 1, JSON.stringify(tiers));
  check('tutorial is finished after the upgrade', await page.evaluate(() => window.__app.profile.tutorialDone));
  // Escape closes the panel, then opens the pause menu
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  check('Escape opens the pause menu', (await page.locator('.modal').count()) > 0 && (await page.evaluate(() => window.__app.game.paused)));
  await page.keyboard.press('Escape');
  check('Escape closes the pause menu', !(await page.evaluate(() => window.__app.game.paused)));
  // the game is saved between rounds
  check('progress is saved between rounds', await page.evaluate(() => Object.keys(localStorage).some((k) => k.includes('save') || k.includes('game'))));
  // force a game over, then retry the round
  await page.evaluate(() => { const g = window.__app.game; g.lives = 1; g.round = 30; g.startRound(); g.speed = 3; });
  await page.waitForFunction(() => window.__app.game.over, null, { timeout: 90000 });
  await page.locator('.modal .btn.gold').waitFor({ timeout: 5000 });
  await page.locator('.modal .btn.gold').click({ force: true });
  await page.waitForTimeout(400);
  s = await game(page);
  check('retry restores the round with the bandits', !s.over && s.round === 30 && s.towers === 2, JSON.stringify(s));
  // victory
  await page.evaluate(() => { const g = window.__app.game; g.round = 60; g.cash = 1e6; g.startRound(); for (const e of g.enemies) e.alive = false; g.spawnQueue = []; });
  await page.waitForFunction(() => window.__app.game.won, null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  check('victory awards the medal', await page.evaluate(() => !!window.__app.profile.medals.meadow?.medium));
  check('victory screen shows', (await page.locator('.modal, .page').count()) > 0);
});

await scenario('Phone (touch, 844x390): drag and tap placement', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, async (page, ctx) => {
  await page.goto(base + '?dev=1');
  await skipIntro(page);
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const tap = async (x, y) => { await touch('touchStart', x, y); await touch('touchEnd', x, y); await page.waitForTimeout(150); };
  const center = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  await page.locator('.btn.big').waitFor();
  // the loading screen covers the menu until it has faded out
  await page.locator('.loader').waitFor({ state: 'detached' });
  await tap(...(await center('.btn.big')));
  await page.waitForTimeout(300);
  await tap(...(await center('.mapcard')));
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('.setup-actions .btn.green').scrollIntoView());
  await tap(...(await center('.setup-actions .btn.green')));
  await page.waitForFunction(() => window.__app?.game);
  await page.waitForTimeout(500);
  const [cx, cy] = await center('.card[data-id="spike"]');
  const tgt = await page.evaluate(() => window.__app.renderer.worldToScreen(560, 225));
  await touch('touchStart', cx, cy);
  for (let i = 1; i <= 10; i++) await touch('touchMove', cx + ((tgt.x - cx) * i) / 10, cy + ((tgt.y + 16 - cy) * i) / 10);
  await touch('touchEnd', tgt.x, tgt.y);
  await page.waitForTimeout(200);
  check('touch drag places a bandit', (await game(page)).towers === 1);
  const [c2x, c2y] = await center('.card[data-id="spike"]');
  await tap(c2x, c2y);
  const t2 = await page.evaluate(() => window.__app.renderer.worldToScreen(330, 470));
  await tap(t2.x, t2.y);
  // tap-to-place may ask for a confirming second tap on touch screens
  if ((await game(page)).towers < 2) await tap(t2.x, t2.y);
  check('tap card + tap map places a bandit', (await game(page)).towers === 2);
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  check('nothing overflows the phone screen', fits);
});

await scenario('German meta: level-up reveal, wisdom, achievements, daily', { locale: 'de-DE' }, async (page) => {
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await skipIntro(page);
  await page.locator('.menu-dock').waitFor();
  check('German UI', (await page.locator('.btn.big').innerText()).toUpperCase().includes('SPIELEN'));
  await page.evaluate(() => { const a = window.__app; a.profile.xp = 9000; a.profile.stats.pops = 1500; a.showMenu(); });
  await page.locator('.reveal .rv-ok').waitFor({ timeout: 5000 });
  check('level-up reveal shows the new level', (await page.locator('.reveal .rv-title').innerText()).includes('8'));
  await page.locator('.reveal .rv-ok').click();
  await page.waitForTimeout(600);
  check('reveal closes', (await page.locator('.reveal-wrap').count()) === 0);
  await page.locator('.menu-dock .rbtn').nth(3).click();
  await page.locator('.perk.can').first().click();
  check('a wisdom perk can be bought', (await page.evaluate(() => window.__app.profile.perks.length)) === 1);
  await page.locator('.page-back').click();
  await page.waitForTimeout(400);
  await page.locator('.menu-dock .rbtn').nth(4).click();
  await page.waitForTimeout(300);
  check('achievements page opens', (await page.locator('.page').count()) > 0);
  await page.locator('.page-back').click();
  await page.waitForTimeout(400);
  await page.locator('.menu-dock .rbtn').nth(1).click();
  await page.locator('.page .btn.green').click();
  await page.waitForFunction(() => window.__app?.game?.config.challenge);
  const allowed = await page.evaluate(() => window.__app.game.config.challenge.allowed);
  check('daily challenge starts with its bandit list', Array.isArray(allowed) && allowed.length > 0, JSON.stringify(allowed));
});

await scenario('Continue: a saved game resumes from the menu', {}, async (page) => {
  await startFirstMap(page, 0, '?dev=1');
  await page.evaluate(() => { const g = window.__app.game; g.cash = 5000; g.placeTower('spike', 560, 215); g.placeTower('boomer', 600, 600); g.startRound(); g.speed = 3; });
  await page.waitForFunction(() => !window.__app.game.roundActive, null, { timeout: 60000 });
  await page.waitForTimeout(300);
  await page.reload();
  await page.locator('.btn.resume').waitFor({ timeout: 5000 });
  await page.locator('.btn.resume').click();
  await page.waitForFunction(() => window.__app?.game);
  const s = await game(page);
  check('continue restores round and bandits', s.round === 2 && s.towers === 2, JSON.stringify(s));
});

await scenario('Bond finale: two maxed bonded bandits unlock a Duo move in the dock', {}, async (page) => {
  await startFirstMap(page, 0, '?dev=1');
  await page.evaluate(() => {
    const g = window.__app.game;
    g.cash = 1e6;
    // a Spike + Hoot pair next to each other, both at tier 5
    for (let y = 160; y < 820; y += 40) {
      for (let x = 160; x < 1400; x += 40) {
        if (!g.canPlace(40, x, y) || !g.canPlace(40, x + 110, y)) continue;
        const a = g.placeTower('spike', x, y);
        const b = a && g.placeTower('hoot', x + 110, y);
        if (a && b) {
          for (const t of [a, b]) { t.tiers = [5, 0, 0]; t.refreshStats(); }
          g.recomputeBuffs();
          return;
        }
      }
    }
  });
  await page.locator('.ability.duo').waitFor({ timeout: 4000 });
  check('the Duo button shows in the ability dock', (await page.locator('.ability.duo.ready').count()) === 1);
  check('the unlock is announced', (await page.locator('.stage').filter({ hasText: /BOND/i }).count()) > 0);
  await page.evaluate(() => { const g = window.__app.game; g.startRound(); });
  await page.waitForTimeout(400);
  await page.locator('.ability.duo').dispatchEvent('pointerdown');
  await page.waitForTimeout(1200);
  const used = await page.evaluate(() => window.__app.game.stats.duosUsed ?? 0);
  check('tapping it fires the Duo move', used === 1, `duosUsed=${used}`);
  check('then it cools down', (await page.locator('.ability.duo.cooling').count()) === 1);
});

await scenario('Star loot: buy a look with shards, wear it, the battlefield uses it', {}, async (page) => {
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await skipIntro(page);
  await page.evaluate(() => { window.__app.profile.cosmetics.shards = 100; });
  await page.locator('.loot-btn').click();
  await page.locator('.loot').waitFor();
  check('the loot page lists coats', (await page.locator('.loot-item').count()) >= 12);
  await page.locator('.loot-item').first().click();
  check('too expensive: nothing bought', await page.evaluate(() => window.__app.profile.cosmetics.owned.length === 0));
  await page.locator('.loot-tabs .tab').nth(2).click();
  await page.locator('.loot-item').first().click();
  const c = await page.evaluate(() => window.__app.profile.cosmetics);
  check('a cheap trail is bought and worn', c.owned.length === 1 && c.shards === 40 && !!c.outfits.spike?.trail, JSON.stringify(c));
  check('the battlefield renderer wears it', await page.evaluate(() => !!window.__app.renderer.outfits.spike?.trail));
  await page.locator('.page-back').click();
  await page.locator('.menu-dock').waitFor();
  await page.reload();
  await page.locator('.menu-dock').waitFor();
  check('it survives a reload', await page.evaluate(() => !!window.__app.profile.cosmetics.outfits.spike?.trail));
});

await scenario('Modes: Boss Onslaught and a challenge start from the Modes page', {}, async (page) => {
  await page.goto(base + '?dev=1');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await skipIntro(page);
  await page.locator('.modes-btn').click();
  await page.locator('.modes').waitFor();
  check('the Modes page lists the boss card and 6 challenges', (await page.locator('.boss-card').count()) === 1 && (await page.locator('.ch-card').count()) === 6);
  await page.locator('.mode-map[data-map="autumn"]').click();
  await page.locator('.boss-card .btn.green').click();
  await page.waitForFunction(() => window.__app?.game?.config.challenge);
  const b = await page.evaluate(() => ({ map: window.__app.game.map.id, rush: !!window.__app.game.config.challenge.bossRush, cash: window.__app.game.cash }));
  check('Boss Onslaught starts on the picked map', b.map === 'autumn' && b.rush && b.cash >= 4000, JSON.stringify(b));
  await page.evaluate(() => { window.__app.game.startRound(); window.__app.game.speed = 3; });
  await page.waitForTimeout(2500);
  const types = await page.evaluate(() => [...new Set(window.__app.game.enemies.map((x) => x.type))]);
  check('the first wave is a boss wave', types.includes('moab'), JSON.stringify(types));
  await page.evaluate(() => window.__app.showMenu());
  await page.locator('.modes-btn').click();
  await page.locator('.ch-card').last().locator('.btn.green').click();
  await page.waitForFunction(() => window.__app?.game?.config.challenge);
  const m = await page.evaluate(() => ({ id: window.__app.game.config.challenge.id, mirrored: !!window.__app.game.map.mirrored }));
  check('the mirror challenge plays a flipped map', m.id === 'ch-mirror' && m.mirrored, JSON.stringify(m));
});

await scenario('Campaign: story, world map, a level won with stars, the next one opens', {}, async (page) => {
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await skipIntro(page);
  await page.locator('.cta-camp').click();
  await page.locator('.story').waitFor();
  check('the chapter story plays the first time', (await page.locator('.story .st-text').innerText()).length > 10);
  await page.locator('.story').click();
  await page.locator('.st-skip').click();
  await page.waitForTimeout(400);
  check('the world map shows 6 islands and 24 levels', (await page.locator('.island').count()) === 6 && (await page.locator('.lv-node').count()) === 24);
  check('only the first level is open', (await page.locator('.lv-node:not(.locked)').count()) === 1);
  await page.locator('.lv-play').click();
  await page.waitForFunction(() => window.__app?.game?.config.challenge?.campaign);
  await page.evaluate(() => { const g = window.__app.game; g.round = g.lastRound; g.startRound(); for (const e of g.enemies) e.alive = false; g.spawnQueue = []; });
  await page.waitForFunction(() => window.__app.game.won, null, { timeout: 15000 });
  await page.locator('.camp-win').waitFor({ timeout: 8000 });
  const c = await page.evaluate(() => window.__app.profile.campaign);
  check('the level is won with 3 stars', c['c1-1'] === 3, JSON.stringify(c));
  check('the result shows three stars', (await page.locator('.result-stars .ico.on').count()) === 3);
  await page.locator('.camp-win .btn.green').click({ force: true });
  await page.waitForFunction(() => window.__app?.game?.config.challenge?.id === 'camp-c1-2');
  check('"Next level" starts level 2', true);
});

await scenario('Weekly event: play it, win it, claim the goals, earn the exclusive look', {}, async (page) => {
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await skipIntro(page);
  await page.locator('.event-btn').click();
  await page.locator('.event').waitFor();
  check('the event page shows three goals', (await page.locator('.ev-goal').count()) === 3);
  await page.locator('.ev-play').click();
  await page.waitForFunction(() => window.__app?.game?.config.challenge?.id?.startsWith('event-'));
  check('the event game has its twist', await page.evaluate(() => !!window.__app.game.config.challenge.mods));
  await page.evaluate(() => { const g = window.__app.game; g.round = g.lastRound; g.startRound(); for (const e of g.enemies) e.alive = false; g.spawnQueue = []; });
  await page.waitForFunction(() => window.__app.game.won, null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  check('winning it counts for the week', await page.evaluate(() => window.__app.profile.weekly?.eventWon === true));
  // the two week goals: pretend a busy week
  await page.evaluate(() => { const s = window.__app.profile.stats; s.pops += 1e6; s.bossesPopped += 100; s.golden = (s.golden ?? 0) + 100; s.wins += 20; window.__app.showMenu(); });
  await page.locator('.event-btn').click();
  await page.locator('.event').waitFor();
  const before = await page.evaluate(() => window.__app.profile.cosmetics.shards);
  for (let i = 0; i < 3; i++) await page.locator('.ev-claim').first().click();
  const after = await page.evaluate(() => ({ shards: window.__app.profile.cosmetics.shards, owned: window.__app.profile.cosmetics.owned }));
  check('claiming pays the shards', after.shards - before === 100, JSON.stringify(after));
  check('all three goals give the exclusive look', after.owned.length === 1, JSON.stringify(after.owned));
});

await browser.close();
await server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
