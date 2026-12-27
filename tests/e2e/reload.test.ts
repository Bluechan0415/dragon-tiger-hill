/** What a reload of the page must not undo. */
import type { Page } from '@playwright/test';

import { expect, Play, test } from './play';

test('a reload after a robbery keeps the signal, the shut shop and the rounds', async ({ page, play }) => {
  // only when there is no save yet, so that the reload reads what the game wrote
  await page.addInitScript(() => {
    if (localStorage.getItem('dragon-tiger-hill')) return;
    const save = { version: 2, cash: 120, chapter: 0, guns: ['pistol'] };
    const state = { settings: { locale: 'en-HK' }, save };
    localStorage.setItem('dragon-tiger-hill', JSON.stringify({ state, version: 0 }));
  });
  const enter = async () => {
    await play.open();
    await play.start();
    await play.skipScenes();
  };
  await enter();
  await play.visit('exchange');
  const robbed = await page.evaluate(() => {
    const { game } = window;
    game.combat.arms.spare.pistol = 0;
    game.combat.arms.loaded.pistol = 3;
    const read = game.input.read.bind(game.input);
    game.input.read = (riding) => {
      const i = read(riding);
      i.held.enter = true;
      return i;
    };
    for (let t = 0; t < 4; t += 1 / 30) game.tick(1 / 30);
    return { cash: game.businesses.cash, shut: game.businesses.shut.has('exchange') };
  });
  expect(robbed.shut).toBe(true);
  expect(robbed.cash).toBeGreaterThan(120);

  await enter();
  const after = await page.evaluate(() => {
    const { game } = window;
    game.tick(1 / 30);
    const { loaded, spare } = game.combat.arms;
    return {
      cash: game.businesses.cash,
      shut: game.businesses.shut.has('exchange'),
      signal: game.stats().heat,
      rounds: (loaded.pistol ?? 0) + (spare.pistol ?? 0),
    };
  });
  expect(after).toMatchObject({ cash: robbed.cash, shut: true, rounds: 3 });
  expect(after.signal).toBeGreaterThanOrEqual(48);
});

test('a defeat is paid for once, at once, and a reload does not get you out of it', async ({ page, play }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('dragon-tiger-hill')) return;
    const state = { settings: { locale: 'en-HK' }, save: { version: 2, cash: 1000, chapter: 5 } };
    localStorage.setItem('dragon-tiger-hill', JSON.stringify({ state, version: 0 }));
  });
  await play.open();
  await page.getByRole('button', { name: 'Continue' }).click();
  await play.run(0.3);
  const down = await page.evaluate(() => {
    const { game, flow } = window;
    game['heat'](30);
    // an officer has hold of you, and the last blow lands on the frame that would make it an arrest
    game.police.update = () => {
      game.police.nearest = 0;
      return true;
    };
    for (let i = 0; i < 44; i++) game.tick(0.1);
    const held = game.stats().phase;
    game['harm'](200);
    game.tick(0.1);
    return { held, how: flow.getSnapshot().context.how, cash: game.businesses.cash };
  });
  expect(down).toEqual({ held: 'playing', how: 'wiped', cash: 900 });
  await expect(page.locator('#cost')).toContainText('$100');
  await play.open();
  await page.getByRole('button', { name: 'Continue' }).click();
  expect(await play.run(0.1)).toMatchObject({ phase: 'playing', heat: 0 });
  const after = await page.evaluate(() => {
    const { game } = window;
    // in the harbour, where you still are until the picture has faded
    game.player.teleport(0, -2.5, -420);
    game.tick(0.1);
    game.respawn();
    for (let i = 0; i < 60; i++) game.tick(1 / 30);
    return { cash: game.businesses.cash, phase: game.stats().phase };
  });
  expect(after).toEqual({ cash: 810, phase: 'playing' });
});

/** Where you are and how you are doing. */
const state = (page: Page) =>
  page.evaluate(() => {
    const { game } = window;
    const { position, vehicle } = game.player;
    const { phase, health, heat } = game.stats();
    const { mission, run } = game.director;
    return {
      phase,
      health,
      heat,
      cash: game.businesses.cash,
      vehicle: vehicle?.kind,
      mission: mission?.id,
      step: run?.step,
      x: Math.round(position.x),
      z: Math.round(position.z),
      pistol: game.combat.arms.loaded.pistol,
      hour: Math.floor(game.world.sky.minutes / 60),
    };
  });
/** Goes some way into the first chapter, and gets into trouble in a car up the hill. */
const midway = async (page: Page, play: Play) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('dragon-tiger-hill')) return;
    const save = { version: 2, cash: 3000, chapter: 0, guns: ['pistol'] };
    const settings = { locale: 'en-HK' };
    localStorage.setItem('dragon-tiger-hill', JSON.stringify({ state: { settings, save }, version: 0 }));
  });
  await play.open();
  await play.start();
  await play.skipScenes();
  await page.evaluate(() => {
    const { game } = window;
    const { director, player } = game;
    if (director.run) director.run = { ...director.run, step: 2 };
    const at = game.navigation.stand({ x: -100, y: 40, z: -60 }) ?? player.position;
    game.board(game.vehicleRegistry.spawn('sedan', at.x, at.y + 0.3, at.z, 0, true));
    game.combat.arms.loaded.pistol = 5;
    game['heat'](95);
    game['harm'](30, 0);
    game.tick(1 / 30);
  });
};

test('whoever closes the page comes back to the same place, car, wounds and step', async ({ context, page, play }) => {
  await midway(page, play);
  const before = await state(page);
  expect(before).toMatchObject({ phase: 'playing', vehicle: 'sedan', mission: 'm1', step: 2, heat: 95, pistol: 5 });
  expect(before.health).toBeLessThan(75);
  // leaves the way closing does, for a page of the same site that is not the game
  await page.goto('./version.txt');
  await page.close();

  const next = await context.newPage();
  const again = new Play(next);
  await again.open();
  await next.getByRole('button', { name: 'Continue' }).click();
  expect(await state(next)).toEqual(before);
  // the place is used up, so that a crash later on does not bring back what has been spent since
  expect(await next.evaluate(() => localStorage.getItem('dragon-tiger-hill-place'))).toBeNull();

  // starting over forgets it, and the signal with it
  await again.open();
  await next.getByRole('button', { name: 'Start over' }).click();
  await next.getByRole('alertdialog').getByRole('button').last().click();
  await expect.poll(async () => (await state(next)).phase).not.toBe('title');
  expect(await state(next)).toMatchObject({ mission: 'm1', step: 0, heat: 0, cash: 120, health: 100 });
});

test('the signal is saved as it changes, in case the browser crashes', async ({ page, play }) => {
  await play.speak('en-HK');
  await play.open();
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start over' })).toHaveCount(0);
  await play.start();
  await play.skipScenes();
  const kept = () =>
    page.evaluate(() => Number(JSON.parse(localStorage.getItem('dragon-tiger-hill') ?? '').state.save.heat));
  await page.evaluate(() => {
    window.game['heat'](95);
  });
  expect(await kept(), 'saved at once').toBe(95);
  await page.evaluate(() => {
    window.game['heat'](0);
  });
  expect(await kept(), 'and once it is over').toBe(0);
});
