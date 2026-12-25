/** Riding the trams of Des Voeux Road West: on and off, and what a passenger is and is not answerable for. */
import type { Page } from '@playwright/test';

import { expect, type Play, test } from './play';

/** Free roam on the pavement at Water Street, with an eastbound tram standing at its berth. */
async function stop(page: Page, play: Play) {
  await play.open();
  await play.start();
  await play.skipScenes();
  await play.chapter(5);
  await page.evaluate(() => {
    const { game } = window;
    const tram = game.traffic.restoreTram({ x: 30, y: 4.4, z: -250 }, Math.PI / 2);
    if (!tram) throw new Error('No tram');
    game.player.teleport(tram.position.x + 4.4, 4.7, tram.position.z - 8.4);
  });
  await play.run(0.5);
}
const riding = (page: Page) =>
  page.evaluate(() => {
    const { game } = window;
    const { x, y, z } = game.player.position;
    return { in: game.player.vehicle?.kind ?? 'foot', heat: game.stats().heat, health: game.stats().health, x, y, z };
  });
/** Brings an officer, who only comes for somebody on foot. The tram stands at its berth meanwhile. */
const wanted = (page: Page) =>
  page.evaluate(() => {
    const { game } = window;
    const tram = game.traffic.drivers.find((d) => d.dwell);
    game.crime('ram');
    for (let i = 0; !game.police.guards.length && i < 900; i++) {
      if (tram?.dwell) tram.dwell.left = 5;
      game.tick(1 / 60);
    }
  });
/** Rides until the tram has got up to speed. */
async function away(page: Page, play: Play) {
  await play.press('enter');
  await play.run(12);
  expect(await page.evaluate(() => window.game.player.speed)).toBeGreaterThan(6);
}

test('E boards a tram without stealing it, and at the next stop sets you on the pavement', async ({ page, play }) => {
  await stop(page, play);
  const cash = () => page.evaluate(() => window.game.businesses.cash);
  const before = await cash();
  await play.press('enter');
  const aboard = await riding(page);
  expect(aboard).toMatchObject({ in: 'tram', heat: 0 });
  expect(await cash()).toBe(before - 5);
  await expect(page.getByRole('region', { name: '電車' })).toBeVisible();
  const there = await page.evaluate(() => {
    const { game } = window;
    const tram = game.player.vehicle;
    for (let i = 0; i < 30 * 90; i++) {
      game.tick(1 / 30);
      if (tram && game.traffic.tramStatus(tram)?.at?.id === 'western-street') return true;
    }
    return false;
  });
  expect(there).toBe(true);
  await play.press('enter');
  await play.run(0.5);
  const off = await riding(page);
  expect(off).toMatchObject({ in: 'foot', health: 100 });
  expect(off.x).toBeGreaterThan(aboard.x + 140);
  // beyond the kerb, 9 m from the middle of the road
  expect(off.z).toBeLessThan(-259);
});

test('a tram does not take somebody who cannot pay the fare', async ({ page, play }) => {
  await play.speak('yue-HK', 4);
  await stop(page, play);
  await play.press('enter');
  expect(await riding(page)).toMatchObject({ in: 'foot' });
  expect(await page.evaluate(() => window.game.businesses.cash)).toBe(4);
});

test('E jumps off a tram on the move', async ({ page, play }) => {
  await stop(page, play);
  await away(page, play);
  await play.press('enter');
  expect((await riding(page)).in).toBe('foot');
  // the tram goes on without you
  expect(await page.evaluate(() => window.game.traffic.drivers.filter((d) => d.tram).length)).toBe(4);
});

test('nobody blames a passenger for whom the tram hits', async ({ page, play }) => {
  await stop(page, play);
  await wanted(page);
  await away(page, play);
  const seen = await page.evaluate(() => {
    const { game } = window;
    const { player, police } = game;
    const [guard] = police.guards;
    const tram = player.vehicle;
    if (!tram || !guard) throw new Error('Nobody to run over');
    const before = game.stats().heat;
    let nearest = Infinity;
    for (let i = 0; i < 60; i++) {
      const at = tram.position.clone().addScaledVector(tram.forward, 3);
      guard.agent.teleport(at);
      game.tick(1 / 60);
      nearest = Math.min(nearest, guard.person.root.position.distanceTo(tram.position));
    }
    return { nearest, driving: player.driving, more: game.stats().heat - before, dead: guard.dead >= 0 };
  });
  expect(seen.nearest).toBeLessThan(4);
  expect(seen).toMatchObject({ driving: null, dead: false });
  expect(seen.more).toBeLessThanOrEqual(0);
});

test('an officer can arrest a passenger at a stop', async ({ page, play }) => {
  await stop(page, play);
  await wanted(page);
  await play.press('enter');
  const seen = await page.evaluate(() => {
    const { game } = window;
    const { player, police } = game;
    const tram = player.vehicle;
    if (!tram) throw new Error('Not aboard');
    const driver = game.traffic.drivers.find((d) => d.car === tram);
    for (let i = 0; i < 1800 && game.stats().phase === 'playing'; i++) {
      // kept at the stop, with whoever comes at its side
      if (driver?.dwell) driver.dwell.left = 5;
      const [guard] = police.guards;
      guard?.agent.teleport({ x: tram.position.x, y: 4.6, z: tram.position.z - tram.model.half[0] - 0.4 });
      game.tick(1 / 60);
    }
    return { phase: game.stats().phase, how: window.flow.getSnapshot().context.how };
  });
  expect(seen).toEqual({ phase: 'down', how: 'nicked' });
});

test('a reload puts you back aboard', async ({ page, play }) => {
  await stop(page, play);
  await away(page, play);
  const before = await riding(page);
  await page.evaluate(() => {
    window.flow.send({ type: 'PAUSE' });
  });
  await page.getByRole('tab', { name: '設定' }).click();
  const loaded = page.waitForEvent('load');
  await page.getByRole('radio', { name: '低' }).click();
  await loaded;
  await page.waitForFunction(() => 'game' in window, null, { timeout: 120_000 });
  const after = await riding(page);
  expect(after.in).toBe('tram');
  expect(Math.abs(after.x - before.x)).toBeLessThan(8);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  test('the key to get off is there all the time', async ({ page, play }) => {
    await stop(page, play);
    await away(page, play);
    await page.getByRole('button', { name: '落車', exact: true }).tap();
    await play.run(0.1);
    expect((await riding(page)).in).toBe('foot');
  });
});

test('a tram glides, however fast or unevenly the screen draws', async ({ page, play }) => {
  await stop(page, play);
  await away(page, play);
  const leaps = await page.evaluate(() =>
    [1 / 75, 1 / 50, 1 / 30].map((frame) => {
      const { game } = window;
      const tram = game.player.vehicle;
      if (!tram) throw new Error('Not aboard');
      const speeds: number[] = [];
      for (let i = 0; i < 60; i++) {
        const dt = frame * (i % 3 ? 1.1 : 0.8);
        const from = tram.mesh.position.x;
        game.tick(dt);
        speeds.push((tram.mesh.position.x - from) / dt);
      }
      return Math.max(...speeds.slice(1).map((v, i) => Math.abs(v - speeds[i])));
    }),
  );
  // metres a second gained or lost from one picture to the next; braking for a stop takes 0.1
  for (const leap of leaps) expect(leap).toBeLessThan(0.5);
});
