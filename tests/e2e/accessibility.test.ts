/** Checks every screen of the interface with axe, in both languages, with a mouse and on a phone. The 3D picture is left out. */
import { AxeBuilder } from '@axe-core/playwright';
import { test as bare, type Page } from '@playwright/test';

import { expect, inOrder, type Play, test } from './play';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const audit = async (page: Page, screen: string) => {
  const { violations } = await new AxeBuilder({ page }).include('#ui').withTags(TAGS).analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`),
    screen,
  ).toEqual([]);
};
/** Draws a screen, so the report has a picture of it, and checks it. */
const look = async (page: Page, play: Play, screen: string) => {
  await play.draw(screen);
  await audit(page, screen);
};

for (const locale of ['yue-HK', 'en-HK'] as const) {
  test(`title and its sheets are accessible, ${locale}`, async ({ page, play }) => {
    await play.speak(locale);
    await play.open();
    await look(page, play, 'title');
    const sheets = page.getByRole('main').getByRole('button');
    await inOrder([1, 2], async (i) => {
      await sheets.nth(i).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await look(page, play, `sheet ${i}`);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toBeHidden();
    });
  });

  test(`everything on screen while playing is accessible, ${locale}`, async ({ page, play }) => {
    await play.speak(locale);
    await play.open();
    await page.evaluate(() => window.game.begin());
    await play.run(0.3);
    await look(page, play, 'dialogue');
    await play.skipScenes();
    await look(page, play, 'on foot');
    await page.evaluate(() => {
      window.game.combat.give('pistol', 0);
      window.game.combat.arms.loaded.pistol = 0;
      window.game.crime('ram');
    });
    await play.run(0.3);
    await look(page, play, 'empty gun and a signal');
    await page.evaluate(() => {
      const { vehicleRegistry, player } = window.game;
      const scooter = vehicleRegistry.all.find((c) => c.kind === 'scooter');
      if (scooter) player.board(scooter);
    });
    // getting on is a step of the story, with a line of its own
    await play.skipScenes();
    await play.run(0.3);
    await look(page, play, 'riding');
    await page.evaluate(() => {
      window.flow.send({ type: 'PAUSE' });
    });
    const tabs = page.getByRole('tab');
    await expect(tabs).toHaveCount(6);
    await inOrder([0, 1, 2, 3, 4, 5], async (i) => {
      await tabs.nth(i).click();
      await look(page, play, `menu ${i + 1}`);
    });
  });

  test(`setbacks, the choice and the ending are accessible, ${locale}`, async ({ page, play }) => {
    await play.speak(locale);
    await play.open();
    await page.evaluate(() => window.game.begin());
    await play.run(0.3);
    await play.skipScenes();
    await inOrder(['nicked', 'wiped'] as const, async (how) => {
      await page.evaluate((fate) => {
        window.flow.send({ type: 'DOWN', how: fate });
      }, how);
      await expect(page.getByRole('alertdialog')).toBeVisible();
      await expect(page.getByRole('alertdialog')).toHaveCSS('opacity', '1');
      await look(page, play, how);
      await page.evaluate(() => {
        window.flow.send({ type: 'RESPAWN' });
      });
    });
    await play.reachChoice();
    await expect(page.getByRole('heading', { level: 2 })).toBeVisible();
    await look(page, play, 'choice');
    await page.getByRole('button').first().click();
    await play.skipScenes();
    await expect(page.getByRole('main')).toBeVisible();
    await look(page, play, 'ending');
  });
}

/** Neither screen has a game behind it, so these run without the helper that waits for one. */
bare('the loading screen is accessible', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(WebAssembly, { instantiate: () => new Promise(() => undefined) });
  });
  await page.goto('./?webgl&e2e');
  await expect(page.getByRole('progressbar')).toBeVisible();
  await audit(page, 'loading');
});
bare('the screen for a computer that cannot run the game is accessible', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(WebAssembly, { instantiate: () => Promise.reject(new Error('no')) });
  });
  await page.goto('./?webgl&e2e');
  await expect(page.getByRole('alert')).toBeVisible({ timeout: 60_000 });
  await audit(page, 'stopped');
});
bare('the title is on screen before any script has run', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: '龍虎山' })).toBeInViewport();
  await page.close();
});
