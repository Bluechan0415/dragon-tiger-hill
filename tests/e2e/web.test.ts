/** The build for web hosts, served from a folder as GitHub Pages does. Runs with `SITE=web`. */
import { expect, test } from '@playwright/test';

import { Play } from './play';

test('starts from a folder, even when a download fails the first time', async ({ page }) => {
  const missing: string[] = [];
  page.on('response', (r) => {
    if (r.status() >= 400) missing.push(r.url());
  });
  let failed = 0;
  await page.route(/navigation\/mesh.*\.bin$/u, async (route) => {
    failed += 1;
    await (failed === 1 ? route.abort() : route.continue());
  });
  const play = new Play(page);
  await play.open();
  await play.start();
  await play.skipScenes();
  expect(await play.run(1)).toMatchObject({ phase: 'playing' });
  expect(failed).toBe(2);
  expect(missing).toEqual([]);
});
