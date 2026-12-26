/** Controls while the clinic's ecstasy pill swims the picture: the mouse is still freed and taken back, keys still walk
 * and pause, and HUD buttons over the swaying canvas still take real clicks. */
import { mkdir, writeFile } from 'node:fs/promises';

import { expect, type Play, test } from './play';

const SCRATCH = 'reports/checks/controls-trip';
const CLINIC = 'Ping On Night Clinic';

type Page = Play['page'];

const held = (page: Page) => page.evaluate(() => document.pointerLockElement !== null);
const phase = (page: Page) => page.evaluate(() => window.game.stats().phase);
const stats = (page: Page) => page.evaluate(() => window.game.stats());
const cash = (page: Page) => page.evaluate(() => window.game.businesses.cash);
/** Where the player stands and which way the camera looks. */
const view = (page: Page) =>
  page.evaluate(() => {
    const { player, rig } = window.game;
    return { x: player.position.x, y: player.position.y, z: player.position.z, yaw: rig.yaw };
  });
/** The swaying class and animation, and the box the transformed canvas is actually drawn in. */
const picture = (page: Page) =>
  page.evaluate(() => {
    const canvas = window.game.gfx.renderer.domElement;
    const box = canvas.getBoundingClientRect();
    return {
      trip: canvas.classList.contains('trip'),
      animation: getComputedStyle(canvas).animationName,
      box: { left: box.left, top: box.top, right: box.right, bottom: box.bottom },
      viewport: { width: innerWidth, height: innerHeight },
    };
  });

/** Seeds an en-HK wallet with $1000 on the medium renderer, starts, skips the story and stands at the clinic. */
const arrive = async (page: Page, play: Play) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'dragon-tiger-hill',
      JSON.stringify({
        state: { settings: { locale: 'en-HK', tier: 'medium' }, save: { version: 2, cash: 1000, chapter: 0 } },
        version: 0,
      }),
    );
  });
  await play.open();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect.poll(() => phase(page)).not.toBe('title');
  await play.run(0.3);
  await play.skipScenes();
  await play.visit('clinic');
};

/** One press of a key, held across a few ticks and let go, as a player taps it. */
const press = async (page: Page, play: Play, key: string) => {
  await page.keyboard.down(key);
  await play.run(0.1);
  await page.keyboard.up(key);
  await play.run(0.1);
};

test('the mouse, keys and HUD still work while the clinic pill swims the picture', async ({ page, play }) => {
  const evidence: Record<string, unknown>[] = [];
  await mkdir(SCRATCH, { recursive: true });
  const record = async (step: string, detail: Record<string, unknown>) => {
    evidence.push({ step, ...detail });
    await writeFile(`${SCRATCH}/result.json`, JSON.stringify({ at: new Date().toISOString(), evidence }, null, 2));
  };

  await arrive(page, play);
  await expect.poll(() => held(page)).toBe(true);
  expect(await phase(page)).toBe('playing');
  expect(await cash(page)).toBe(1000);
  await record('arrived at the clinic', { cash: await cash(page), stats: await stats(page), held: await held(page) });

  // A counter menu frees the mouse for its buttons, as it does at the dealer.
  const menu = page.getByRole('region', { name: CLINIC });
  await play.press('enter');
  await expect(menu).toBeVisible();
  await expect.poll(() => held(page)).toBe(false);
  expect(await phase(page)).toBe('playing');
  expect(await held(page)).toBe(false);
  await record('the counter is open', { held: await held(page), phase: await phase(page), stats: await stats(page) });

  // Buy the pill with a real mouse click, then leave with another.
  const pill = menu.getByRole('button', { name: /Ecstasy pill/u });
  await expect(pill).toBeVisible();
  await pill.click();
  await expect(menu).toBeVisible();
  expect(await cash(page)).toBe(700);
  expect(await held(page)).toBe(false);
  await record('bought the pill', { cash: await cash(page), held: await held(page), stats: await stats(page) });
  await menu.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(menu).toBeHidden();
  await expect.poll(() => held(page)).toBe(true);
  expect(await play.run(0.1)).toMatchObject({ phase: 'playing' });
  await record('left the counter', { held: await held(page), stats: await stats(page) });

  // A little over a second in, the trip is at full strength and the canvas is swimming.
  const tripping = await play.run(1.2);
  expect(tripping.phase).toBe('playing');
  expect(tripping.trip).toBe(1);
  expect(tripping.high).toBeGreaterThan(28);
  expect(tripping.high).toBeLessThan(29);
  await expect.poll(async () => (await picture(page)).animation).toBe('swim');
  const during = await picture(page);
  expect(during.trip).toBe(true);
  // the transform really has pushed the canvas's drawn box out past every edge of the screen
  expect(during.box.left).toBeLessThan(0);
  expect(during.box.top).toBeLessThan(0);
  expect(during.box.right).toBeGreaterThan(during.viewport.width);
  expect(during.box.bottom).toBeGreaterThan(during.viewport.height);
  await page.screenshot({ path: `${SCRATCH}/tripping.jpg`, type: 'jpeg', quality: 85 });
  await record('tripping', { stats: tripping, picture: during, held: await held(page) });

  // Mouse look still turns the view while the mouse is captured.
  const looked = await view(page);
  await page.mouse.move(480, 270);
  await page.mouse.move(700, 270, { steps: 15 });
  await play.run(0.3);
  const turned = await view(page);
  expect(Math.abs(turned.yaw - looked.yaw), `the view turned from ${looked.yaw} to ${turned.yaw}`).toBeGreaterThan(
    0.02,
  );
  expect(await held(page)).toBe(true);
  expect(await phase(page)).toBe('playing');
  await record('mouse look', { yawBefore: looked.yaw, yawAfter: turned.yaw, held: await held(page) });

  // Holding W walks the player while the picture sways.
  const before = await view(page);
  await page.keyboard.down('KeyW');
  const walked = await play.run(0.5);
  await page.keyboard.up('KeyW');
  const after = await view(page);
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  expect(moved, `W moved the player from (${before.x}, ${before.z}) to (${after.x}, ${after.z})`).toBeGreaterThan(0.1);
  expect(walked.phase).toBe('playing');
  expect(walked.trip).toBe(1);
  await record('walked with W', { before, after, moved, stats: walked, held: await held(page) });

  // Escape pauses the trip where it is; paused time does not count against it.
  await press(page, play, 'Escape');
  expect(await phase(page)).toBe('paused');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await expect.poll(() => held(page)).toBe(false);
  const pausedAt = await stats(page);
  const resting = await play.run(0.5);
  expect(resting).toMatchObject({ phase: 'paused', trip: 1 });
  expect(resting.high).toBe(pausedAt.high);
  expect((await picture(page)).trip).toBe(true);
  await page.screenshot({ path: `${SCRATCH}/paused.jpg`, type: 'jpeg', quality: 85 });
  await record('paused with Escape', { pausedAt, resting, picture: await picture(page), held: await held(page) });

  // Escape again resumes play, takes the mouse back, and the trip carries on from where it stopped.
  await press(page, play, 'Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeHidden();
  expect(await phase(page)).toBe('playing');
  await expect.poll(() => held(page)).toBe(true);
  const resumed = await play.run(0.3);
  expect(resumed.phase).toBe('playing');
  expect(resumed.trip).toBe(1);
  expect(resumed.high).toBeLessThan(resting.high);
  await record('resumed with Escape', { pausedHigh: resting.high, stats: resumed, held: await held(page) });

  // Still tripping: the counter opens again with E and frees the mouse. A HUD button sitting over the swimming canvas
  // and the counter's own Leave button both take real clicks, and leaving takes the mouse back again.
  await play.press('enter');
  await expect(menu).toBeVisible();
  await expect.poll(() => held(page)).toBe(false);
  expect(await phase(page)).toBe('playing');
  const open = await picture(page);
  expect(open.trip).toBe(true);
  expect(open.animation).toBe('swim');
  await page.getByRole('button', { name: 'Open the large map' }).click();
  const map = page.locator('dialog[open]');
  await expect(map).toBeVisible();
  await expect(map.getByRole('heading', { name: 'Map', exact: true })).toBeVisible();
  await page.screenshot({ path: `${SCRATCH}/hud-map.jpg`, type: 'jpeg', quality: 85 });
  await map.getByRole('button', { name: /Close/u }).click();
  await expect(map).toBeHidden();
  expect(await phase(page)).toBe('playing');
  await expect(menu).toBeVisible();
  await record('HUD map clicked while tripping', {
    held: await held(page),
    picture: await picture(page),
    stats: await stats(page),
  });
  await menu.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(menu).toBeHidden();
  await expect.poll(() => held(page)).toBe(true);
  const end = await play.run(0.1);
  expect(end.phase).toBe('playing');
  expect(end.trip).toBe(1);
  expect(end.high).toBeGreaterThan(20);
  await record('HUD Leave clicked while tripping', {
    held: await held(page),
    stats: end,
    picture: await picture(page),
  });
});
