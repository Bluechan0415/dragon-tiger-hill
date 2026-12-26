/** A pill from the clinic is paid for out of the purse and listed as drugs on the Records page. */
import { expect, type Play, test } from './play';

const ready = async (page: Play['page'], play: Play) => {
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
  await page.getByRole('button', { name: 'Start' }).click();
  await play.run(0.3);
  await play.skipScenes();
};

test('the money spent on an ecstasy pill is shown under Drugs on the Records page', async ({ page, play }) => {
  await ready(page, play);
  await play.visit('clinic');
  await play.press('enter');
  const pill = page.getByRole('button', { name: /Ecstasy pill/u });
  await expect(pill).toBeVisible();
  await pill.click();
  expect(await page.evaluate(() => window.game.businesses.cash)).toBe(700);
  await expect(page.getByText('One pill', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Leave' }).click();
  await play.run(0.3);

  // pause while the trip is still going: the records kept do not depend on it having worn off
  await page.evaluate(() => window.flow.send({ type: 'PAUSE' }));
  expect((await page.evaluate(() => window.game.stats())).phase).toBe('paused');

  const tab = page.getByRole('tab', { name: 'Records', exact: true });
  await expect(tab).toBeVisible();
  await tab.focus();
  await page.keyboard.press('Enter');

  const money = page.getByRole('region', { name: 'Money', exact: true });
  await expect(money).toBeVisible();
  const rows = money
    .locator('dl > div')
    .evaluateAll((all) =>
      Object.fromEntries(all.map((row) => [row.firstChild?.textContent, row.lastChild?.textContent])),
    );
  // only the money this test spent is asserted; other counters vary with the run
  expect(await rows).toMatchObject({ 'Total spent': '$300', Drugs: '$300', Purchases: '1' });
  const drugs = money.locator('dl > div').filter({ has: page.locator('dt', { hasText: /^Drugs$/u }) });
  await expect(drugs).toHaveCount(1);
  await expect(drugs.locator('dd')).toHaveText('$300');
  await play.draw('records');
});
