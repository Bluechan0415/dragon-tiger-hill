import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, type Play, test } from './play';

const audit = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`);
};

const press = async (page: Page, play: Play, key: string) => {
  await page.keyboard.down(key);
  await play.run(0.1);
  await page.keyboard.up(key);
  await play.run(0.1);
};
/** One page can only show one tab at a time, so these steps run strictly one after another. */
const inOrder = <T>(items: readonly T[], step: (item: T) => Promise<void>) =>
  items.reduce((before, item) => before.then(() => step(item)), Promise.resolve());

test('title, dialogue and pause menu are accessible, in Cantonese', async ({ page, play }) => {
  await play.open();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant-HK');
  await expect(page.getByRole('heading', { name: '龍虎山' })).toBeVisible();
  await play.draw('title');
  expect(await audit(page)).toEqual([]);

  await play.start();
  await expect(page.getByText('叫得一杯凍檸水')).toBeVisible();
  await play.draw('dialogue');
  expect(await audit(page)).toEqual([]);
  await page.keyboard.press('Enter');
  await expect(page.getByText('幫佢畫咗三張通風圖')).toBeVisible();

  await play.skipScenes();
  await press(page, play, 'KeyM');
  await expect(page.getByRole('dialog', { name: '暫停' })).toBeVisible();
  await inOrder(['地圖', '日誌', '設定', '操作', '鳴謝'], async (tab) => {
    await page.getByRole('tab', { name: tab }).click();
    await play.draw(tab);
    expect(await audit(page)).toEqual([]);
  });
});

test('Escape and M both open and close the pause menu', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await press(page, play, 'Escape');
  expect(await play.run(0.1)).toMatchObject({ phase: 'paused' });
  await press(page, play, 'Escape');
  expect(await play.run(0.1)).toMatchObject({ phase: 'playing' });
  await press(page, play, 'KeyM');
  await press(page, play, 'KeyM');
  expect(await play.run(0.1)).toMatchObject({ phase: 'playing' });
});

test('language can be switched mid-game and is remembered', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await page.evaluate(() => {
    window.flow.send({ type: 'PAUSE' });
  });
  await page.getByRole('tab', { name: '設定' }).click();
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await expect(page.getByText("Get on Auntie Lin's scooter")).toBeVisible();
  await play.open();
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
});
