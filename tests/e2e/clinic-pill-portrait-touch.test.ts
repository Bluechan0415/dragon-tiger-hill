/** An upright phone: the clinic's two-row counter fits 390x844, and a thumb buys the pill and leaves with the picture swimming. */
import { mkdir, writeFile } from 'node:fs/promises';

import { expect, type Play, test } from './play';

const SCRATCH = 'reports/checks/portrait-touch';
const CLINIC = 'Ping On Night Clinic';
const VIEWPORT = { width: 390, height: 844 };

type Page = Play['page'];

// phones draw two or three pixels for each CSS pixel, and canvases sized for one show it
test.use({ deviceScaleFactor: 3, actionTimeout: 30_000 });
test.slow();

/** What the player has, read from the same places the game reads. */
const state = (page: Page) => page.evaluate(() => ({ cash: window.game.businesses.cash, ...window.game.stats() }));

/** The canvas class and the CSS animation the pill's screen effect puts on the picture. */
const picture = (page: Page) =>
  page.evaluate(() => {
    const canvas = window.game.gfx.renderer.domElement;
    return { trip: canvas.classList.contains('trip'), animation: getComputedStyle(canvas).animationName };
  });

/** The menu, its scroll box and every button, measured where the browser laid them out. */
const measure = (page: Page) =>
  page.evaluate((name) => {
    const menu = document.querySelector<HTMLElement>(`section[aria-label="${name}"]`);
    if (!menu) throw new Error(`the ${name} menu is not open`);
    const rect = menu.getBoundingClientRect();
    const buttons = [...menu.querySelectorAll('button')].map((button) => {
      const box = button.getBoundingClientRect();
      return {
        name: (button.textContent ?? '').replace(/\s+/gu, ' ').trim(),
        left: box.left,
        top: box.top,
        right: box.right,
        bottom: box.bottom,
        width: box.width,
        height: box.height,
      };
    });
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      menu: {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      },
      scroll: { width: menu.scrollWidth, height: menu.scrollHeight },
      client: { width: menu.clientWidth, height: menu.clientHeight },
      page: {
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
      },
      buttons,
    };
  }, CLINIC);

type Layout = Awaited<ReturnType<typeof measure>>;

/** Nothing sticks out of the menu or the screen, nothing scrolls, and every button is wholly inside both. */
const fits = (layout: Layout, where: string) => {
  const { viewport, menu } = layout;
  expect(menu.left, `${where}: menu left`).toBeGreaterThanOrEqual(0);
  expect(menu.top, `${where}: menu top`).toBeGreaterThanOrEqual(0);
  expect(menu.right, `${where}: menu right`).toBeLessThanOrEqual(viewport.width);
  expect(menu.bottom, `${where}: menu bottom`).toBeLessThanOrEqual(viewport.height);
  expect(layout.scroll.width, `${where}: the menu scrolls sideways`).toBeLessThanOrEqual(layout.client.width);
  expect(layout.scroll.height, `${where}: the menu scrolls up and down`).toBeLessThanOrEqual(layout.client.height);
  expect(layout.page.width, `${where}: the page scrolls sideways`).toBeLessThanOrEqual(viewport.width);
  expect(layout.page.height, `${where}: the page scrolls up and down`).toBeLessThanOrEqual(viewport.height);
  for (const b of layout.buttons) {
    expect(b.left, `${where}: ${b.name} left`).toBeGreaterThanOrEqual(menu.left);
    expect(b.top, `${where}: ${b.name} top`).toBeGreaterThanOrEqual(menu.top);
    expect(b.right, `${where}: ${b.name} right`).toBeLessThanOrEqual(menu.right);
    expect(b.bottom, `${where}: ${b.name} bottom`).toBeLessThanOrEqual(menu.bottom);
    expect(b.left, `${where}: ${b.name} left of the screen`).toBeGreaterThanOrEqual(0);
    expect(b.top, `${where}: ${b.name} above the screen`).toBeGreaterThanOrEqual(0);
    expect(b.right, `${where}: ${b.name} right of the screen`).toBeLessThanOrEqual(viewport.width);
    expect(b.bottom, `${where}: ${b.name} below the screen`).toBeLessThanOrEqual(viewport.height);
    expect(b.width, `${where}: ${b.name} is wide enough to hit`).toBeGreaterThanOrEqual(44);
    expect(b.height, `${where}: ${b.name} is tall enough to hit`).toBeGreaterThanOrEqual(44);
  }
};

test('an upright phone fits the two-row clinic counter and buys the pill by tapping it', async ({ page, play }) => {
  await page.setViewportSize(VIEWPORT);
  await play.speak('en-HK', 1000, 0, 'low');
  await play.open();
  await page.getByRole('button', { name: 'Continue', exact: true }).tap();
  await expect.poll(() => page.evaluate(() => window.game.stats().phase)).not.toBe('title');
  await play.run(0.3);
  await play.skipScenes();
  await play.visit('clinic');

  expect(await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))).toEqual(VIEWPORT);
  // the two-row rule and the thumb-sized keys only apply to a coarse pointer
  expect(
    await page.evaluate(() => ({
      coarse: matchMedia('(pointer: coarse)').matches,
      touch: navigator.maxTouchPoints > 0,
    })),
  ).toEqual({ coarse: true, touch: true });
  const before = await state(page);
  expect(before).toMatchObject({ cash: 1000, health: 100, high: 0 });

  // the on-screen "See the doctor" plate, not Play.press('enter'): press it the way a thumb does
  const prompt = page.getByRole('button', { name: 'See the doctor', exact: true });
  await expect(prompt).toBeVisible();
  await prompt.tap();
  await play.run(0.1);

  const menu = page.getByRole('region', { name: CLINIC });
  await expect(menu).toBeVisible();
  await expect(prompt).toBeHidden();
  const heal = menu.getByRole('button', { name: /Patch me up/u });
  const pill = menu.getByRole('button', { name: /Ecstasy pill/u });
  const leave = menu.getByRole('button', { name: 'Leave', exact: true });
  await expect(heal).toBeVisible();
  await expect(pill).toBeVisible();
  await expect(pill).toContainText('$300');
  await expect(leave).toBeVisible();
  // a whole player has nothing for the doctor to patch, but the pill is on sale
  await expect(heal).toHaveAttribute('aria-disabled', 'true');
  await expect(pill).toHaveAttribute('aria-disabled', 'false');

  const layout = await measure(page);
  await mkdir(SCRATCH, { recursive: true });
  await writeFile(`${SCRATCH}/menu.json`, JSON.stringify(layout, null, 2));
  await page.screenshot({ path: `${SCRATCH}/menu.jpg`, type: 'jpeg', quality: 85 });
  fits(layout, 'upright clinic counter');
  // upright, the two offers are two rows starting at the same edge, with the pill under the patch
  const [patchRow, pillRow, leaveRow] = ['Patch me up', 'Ecstasy pill', 'Leave'].map((label) =>
    layout.buttons.find((b) => b.name.includes(label)),
  );
  expect(patchRow, 'the patch is on sale').toBeDefined();
  expect(pillRow, 'the pill is on sale').toBeDefined();
  expect(leaveRow, 'there is a way out').toBeDefined();
  if (patchRow && pillRow) {
    expect(pillRow.top, 'the pill is below the patch').toBeGreaterThanOrEqual(patchRow.bottom - 0.5);
    expect(Math.abs(pillRow.left - patchRow.left), 'both rows start at the same edge').toBeLessThan(1);
  }

  // the menu does not scroll here; were it ever to, the pill row is scrolled into view before the thumb reaches it
  await pill.scrollIntoViewIfNeeded();
  await expect(pill).toBeInViewport({ ratio: 1 });
  await pill.tap();
  await expect.poll(async () => (await state(page)).cash).toBe(700);
  const bought = await state(page);
  expect(bought).toMatchObject({ cash: 700, health: 100, high: 30 });
  // The touch HUD gives way to the counter. The notice appears when the player leaves.
  await expect(pill).toBeDisabled();
  await expect(menu).toContainText('$700');
  await page.screenshot({ path: `${SCRATCH}/bought.jpg`, type: 'jpeg', quality: 85 });

  await leave.tap();
  await expect(menu).toBeHidden();
  await expect(page.getByText('You take the pill', { exact: true })).toBeVisible();
  await expect(page.getByText('-$300', { exact: true })).toBeVisible();
  // a couple of ticks let the game take the pill into the picture: the canvas gets the sway only now
  const after = await play.run(0.1);
  expect(after.high).toBeGreaterThan(29);
  expect(after.high).toBeLessThan(30);
  await expect.poll(async () => (await picture(page)).trip).toBe(true);
  expect(await picture(page)).toEqual({ trip: true, animation: 'swim' });
  await expect(prompt).toBeVisible();
  await page.screenshot({ path: `${SCRATCH}/tripping.jpg`, type: 'jpeg', quality: 85 });

  await writeFile(
    `${SCRATCH}/result.json`,
    JSON.stringify(
      {
        viewport: layout.viewport,
        menu: layout.menu,
        scroll: layout.scroll,
        client: layout.client,
        buttons: layout.buttons,
        before,
        bought,
        after: { high: after.high, trip: after.trip },
        picture: await picture(page),
      },
      null,
      2,
    ),
  );
});
