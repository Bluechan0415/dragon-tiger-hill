/** A phone player buys the clinic's $300 ecstasy pill by tapping the counter, then leaves with the picture swimming. */
import { mkdir, writeFile } from 'node:fs/promises';

import { expect, type Play, test } from './play';

const SCRATCH = 'reports/checks/touch-pill';
const CLINIC = 'Ping On Night Clinic';

type Page = Play['page'];
type Orientation = 'landscape' | 'portrait';

// phones draw two or three pixels for each CSS pixel, and canvases sized for one show it
test.use({ deviceScaleFactor: 3, actionTimeout: 30_000 });
test.slow();

/** What the player has after a tap, from the same places the game reads it. */
const state = (page: Page) => page.evaluate(() => ({ cash: window.game.businesses.cash, ...window.game.stats() }));

/** The canvas class and animation the pill's screen effect puts on the picture. */
const picture = (page: Page) =>
  page.evaluate(() => {
    const canvas = window.game.gfx.renderer.domElement;
    return { trip: canvas.classList.contains('trip'), animation: getComputedStyle(canvas).animationName };
  });

/** Where the purchase announcement is drawn, so a counter that covers it can be told from one that does not. */
const announcement = (page: Page) =>
  page.evaluate(() => {
    const line = [...document.querySelectorAll('p')].find(
      (p) => p.textContent === 'Thirty seconds of everything breathing.',
    );
    const notice = line?.closest<HTMLElement>('.notice');
    const heading = notice?.querySelector('p');
    if (!notice || !heading) return null;
    const outer = notice.getBoundingClientRect();
    const title = heading.getBoundingClientRect();
    return {
      left: outer.left,
      top: outer.top,
      right: outer.right,
      bottom: outer.bottom,
      heading: { top: title.top, bottom: title.bottom },
    };
  });

/** Every button and the menu box itself, measured where the browser laid them out. */
const measureMenu = (page: Page) =>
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
      buttons,
    };
  }, CLINIC);

type Layout = Awaited<ReturnType<typeof measureMenu>>;

/** Nothing sticks out of the menu or the screen: no scroll either way and every button wholly inside both. */
const fits = (layout: Layout, where: string) => {
  const { viewport, menu } = layout;
  expect(menu.left, `${where}: menu left`).toBeGreaterThanOrEqual(0);
  expect(menu.top, `${where}: menu top`).toBeGreaterThanOrEqual(0);
  expect(menu.right, `${where}: menu right`).toBeLessThanOrEqual(viewport.width);
  expect(menu.bottom, `${where}: menu bottom`).toBeLessThanOrEqual(viewport.height);
  expect(layout.scroll.width, `${where}: the menu scrolls sideways`).toBeLessThanOrEqual(layout.client.width);
  expect(layout.scroll.height, `${where}: the menu scrolls up and down`).toBeLessThanOrEqual(layout.client.height);
  for (const b of layout.buttons) {
    expect(b.left, `${where}: ${b.name} left`).toBeGreaterThanOrEqual(menu.left);
    expect(b.top, `${where}: ${b.name} top`).toBeGreaterThanOrEqual(menu.top);
    expect(b.right, `${where}: ${b.name} right`).toBeLessThanOrEqual(menu.right);
    expect(b.bottom, `${where}: ${b.name} bottom`).toBeLessThanOrEqual(menu.bottom);
    expect(b.left, `${where}: ${b.name} left of the screen`).toBeGreaterThanOrEqual(0);
    expect(b.right, `${where}: ${b.name} right of the screen`).toBeLessThanOrEqual(viewport.width);
    expect(b.bottom, `${where}: ${b.name} below the screen`).toBeLessThanOrEqual(viewport.height);
    expect(b.width, `${where}: ${b.name} is wide enough to hit`).toBeGreaterThanOrEqual(44);
    expect(b.height, `${where}: ${b.name} is tall enough to hit`).toBeGreaterThanOrEqual(44);
  }
};

/** Where the two things the clinic sells sit: two abreast on the side of a phone, one above the other upright. */
const rows = (layout: Layout, where: string, upright: boolean) => {
  const heal = layout.buttons.find((b) => /Patch me up/u.test(b.name));
  const pill = layout.buttons.find((b) => /Ecstasy pill/u.test(b.name));
  expect(heal, `${where}: the patch is on sale`).toBeDefined();
  expect(pill, `${where}: the pill is on sale`).toBeDefined();
  if (!heal || !pill) return;
  if (upright) {
    expect(pill.top, `${where}: the pill is below the patch`).toBeGreaterThanOrEqual(heal.bottom - 0.5);
    expect(Math.abs(pill.left - heal.left), `${where}: both rows start at the same edge`).toBeLessThan(1);
  } else {
    expect(pill.left, `${where}: the pill is beside the patch`).toBeGreaterThanOrEqual(heal.right - 0.5);
    expect(Math.abs(pill.top - heal.top), `${where}: both rows start at the same height`).toBeLessThan(1);
  }
};

/** Seeds an en-HK wallet, starts with the phone's own finger, skips the story and stands at the clinic. */
const arrive = async (page: Page, play: Play) => {
  await play.speak('en-HK', 1000, 0, 'low');
  await play.open();
  // Play.start looks for the Cantonese 開始, so an en-HK save taps Start by its English name.
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect.poll(() => page.evaluate(() => window.game.stats().phase)).not.toBe('title');
  await play.run(0.3);
  await play.skipScenes();
  await play.visit('clinic');
};

/** Opens the counter with the touch prompt, taps the pill, checks the till, then leaves and checks the canvas. */
const buyFromTheCounterByTouch = async (page: Page, play: Play, tag: Orientation, upright: boolean) => {
  const where = `clinic counter, ${tag}`;
  expect(await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))).toEqual(
    upright ? { width: 390, height: 844 } : { width: 844, height: 390 },
  );
  // the two-column rule and the thumb-sized keys only apply to a coarse pointer
  expect(
    await page.evaluate(() => ({
      coarse: matchMedia('(pointer: coarse)').matches,
      touch: navigator.maxTouchPoints > 0,
    })),
  ).toEqual({ coarse: true, touch: true });

  // the on-screen "See the doctor" plate, not the Enter key: press it the way a thumb does
  const prompt = page.getByRole('button', { name: 'See the doctor', exact: true });
  await expect(prompt).toBeVisible();
  await prompt.tap();
  await play.run(0.1);

  const menu = page.getByRole('region', { name: CLINIC });
  await expect(menu).toBeVisible();
  await expect(prompt).toBeHidden();

  const pill = menu.getByRole('button', { name: /Ecstasy pill/u });
  await expect(pill).toBeVisible();
  await expect(pill).toContainText('$300');
  // a whole player has nothing for the doctor to patch, but the pill is on sale
  await expect(menu.getByRole('button', { name: /Patch me up/u })).toHaveAttribute('aria-disabled', 'true');

  const layout = await measureMenu(page);
  await mkdir(SCRATCH, { recursive: true });
  await writeFile(`${SCRATCH}/${tag}-menu.json`, JSON.stringify(layout, null, 2));
  await page.screenshot({ path: `${SCRATCH}/${tag}-menu.jpg`, type: 'jpeg', quality: 85 });
  fits(layout, where);
  rows(layout, where, upright);

  const before = await state(page);
  await pill.tap();
  await expect.poll(async () => (await state(page)).cash).toBe(700);
  const bought = await state(page);
  expect(bought).toMatchObject({ cash: 700, health: 100, high: 30 });
  // the dose is announced and the till in the menu has moved
  await expect(page.getByText('One pill', { exact: true })).toBeVisible();
  await expect(page.getByText('Thirty seconds of everything breathing.', { exact: true })).toBeVisible();
  await expect(menu).toContainText('$700');
  const notice = await announcement(page);
  if (!notice) throw new Error(`${where}: the purchase announcement is not in the page`);
  // how much of the announcement the open counter plate is drawn over
  const covered = Math.max(
    0,
    Math.min(notice.bottom, layout.menu.bottom, layout.viewport.height) - Math.max(notice.top, layout.menu.top, 0),
  );
  await page.screenshot({ path: `${SCRATCH}/${tag}-bought.jpg`, type: 'jpeg', quality: 85 });

  await menu.getByRole('button', { name: 'Leave', exact: true }).tap();
  await expect(menu).toBeHidden();
  // a couple of ticks let the game take the pill into the picture: the canvas gets the sway only now
  const left = await play.run(0.2);
  expect(left.high).toBeGreaterThan(29);
  expect(left.high).toBeLessThan(30);
  // the strength of the sway ramps up over its first eight tenths of a second; the canvas class is already on
  expect(left.trip).toBeGreaterThan(0);
  expect(left.trip).toBeLessThanOrEqual(1);
  await expect.poll(async () => (await picture(page)).trip).toBe(true);
  expect(await picture(page)).toEqual({ trip: true, animation: 'swim' });
  await expect(prompt).toBeVisible();
  await page.screenshot({ path: `${SCRATCH}/${tag}-tripping.jpg`, type: 'jpeg', quality: 85 });

  await writeFile(
    `${SCRATCH}/${tag}-result.json`,
    JSON.stringify(
      {
        viewport: layout.viewport,
        menu: layout.menu,
        scroll: layout.scroll,
        client: layout.client,
        buttons: layout.buttons,
        before,
        bought,
        announcement: notice,
        coveredByMenu: covered,
        left: { high: left.high, trip: left.trip },
        picture: await picture(page),
      },
      null,
      2,
    ),
  );
};

test('a phone player buys the ecstasy pill by tapping the sideways counter', async ({ page, play }) => {
  await arrive(page, play);
  await buyFromTheCounterByTouch(page, play, 'landscape', false);
});

test('a phone player buys the ecstasy pill by tapping the upright counter too', async ({ page, play }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await arrive(page, play);
  await buyFromTheCounterByTouch(page, play, 'portrait', true);
});
