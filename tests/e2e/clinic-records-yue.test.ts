/** By default the game speaks Cantonese: a clinic pill is listed as 丸仔 on the 紀錄 page, in the 錢 section. */
import { mkdir, writeFile } from 'node:fs/promises';

import { expect, type Play, test } from './play';

const SCRATCH = 'reports/checks/records-yue';

/** Only the cash is set; the locale is left out, so the default yue-HK must be what the page shows. */
const ready = async (page: Play['page'], play: Play) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'dragon-tiger-hill',
      JSON.stringify({
        state: { settings: { tier: 'medium' }, save: { version: 2, cash: 1000, chapter: 0 } },
        version: 0,
      }),
    );
  });
  await play.open();
  await play.start();
  await play.skipScenes();
};

test('the money spent on an ecstasy pill is shown under 丸仔 on the 紀錄 page in the default Cantonese UI', async ({
  page,
  play,
}) => {
  await ready(page, play);
  await play.visit('clinic');
  await play.press('enter');
  const pill = page.getByRole('button', { name: /搖頭丸/u });
  await expect(pill).toBeVisible();
  await expect(pill).toContainText('$300');
  await pill.click();
  expect(await page.evaluate(() => window.game.businesses.cash)).toBe(700);
  await expect(page.getByText('啪咗一粒', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '走人', exact: true }).click();
  await play.run(0.3);

  // pause while the trip is still going: the records kept do not depend on it having worn off
  await page.evaluate(() => window.flow.send({ type: 'PAUSE' }));
  expect((await page.evaluate(() => window.game.stats())).phase).toBe('paused');

  const tab = page.getByRole('tab', { name: '紀錄', exact: true });
  await expect(tab).toBeVisible();
  await tab.focus();
  await page.keyboard.press('Enter');

  const money = page.getByRole('region', { name: '錢', exact: true });
  await expect(money).toBeVisible();
  const rows = money
    .locator('dl > div')
    .evaluateAll((all) =>
      Object.fromEntries(all.map((row) => [row.firstChild?.textContent, row.lastChild?.textContent])),
    );
  const seen = await rows;
  // only the money this test spent is asserted; other counters vary with the run
  expect(seen).toMatchObject({ 總共使咗: '$300', 丸仔: '$300', 幫襯咗幾多次: '1' });
  const drugs = money.locator('dl > div').filter({ has: page.locator('dt', { hasText: /^丸仔$/u }) });
  await expect(drugs).toHaveCount(1);
  await expect(drugs.locator('dt')).toHaveText('丸仔');
  await expect(drugs.locator('dd')).toHaveText('$300');
  await expect(
    money
      .locator('dl > div')
      .filter({ has: page.locator('dt', { hasText: /^總共使咗$/u }) })
      .locator('dd'),
  ).toHaveText('$300');
  await expect(
    money
      .locator('dl > div')
      .filter({ has: page.locator('dt', { hasText: /^幫襯咗幾多次$/u }) })
      .locator('dd'),
  ).toHaveText('1');
  await mkdir(SCRATCH, { recursive: true });
  await writeFile(`${SCRATCH}/money-rows.json`, JSON.stringify(seen, null, 2));
  await page.screenshot({ path: `${SCRATCH}/records-yue.jpg`, type: 'jpeg', quality: 85 });
  await play.draw('records-yue');
});
