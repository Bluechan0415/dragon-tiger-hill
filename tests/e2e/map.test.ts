import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, test } from './play';

const audit = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`);
};

test('the pause map explains every mark, each with a shape of its own', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await page.evaluate(() => {
    window.flow.send({ type: 'PAUSE' });
  });
  const key = page.getByRole('region', { name: '圖例' });
  await expect(key.getByRole('listitem')).toHaveCount(8);
  await expect(key).toContainText('黑市槍檔');
  await expect(key).toContainText('通宵診所');
  await expect(key).toContainText('有收銀機嘅舖');
  const shapes = await key.locator('[data-mark] path').evaluateAll((paths) => paths.map((p) => p.getAttribute('d')));
  expect(new Set(shapes).size).toBe(8);
  expect(await audit(page)).toEqual([]);
});
