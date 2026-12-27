/** Continuing after a reload restores the clinic timer, the purse and the ledger together. */
import { expect, type Play, test } from './play';

/** Seeds the first visit only: the reload must read back what the game itself saved, not the seed again. */
const ready = async (page: Play['page'], play: Play) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('dragon-tiger-hill')) return;
    localStorage.setItem(
      'dragon-tiger-hill',
      JSON.stringify({
        state: { settings: { locale: 'en-HK', tier: 'medium' }, save: { version: 2, cash: 1000, chapter: 0 } },
        version: 0,
      }),
    );
  });
  await play.open();
  await play.start();
  await play.skipScenes();
};

const stats = (page: Play['page']) => page.evaluate(() => window.game.stats());
const cash = (page: Play['page']) => page.evaluate(() => window.game.businesses.cash);
const tripClass = (page: Play['page']) =>
  page.evaluate(() => window.game.gfx.renderer.domElement.classList.contains('trip'));
/** The save as it is in storage, which is where a reload finds it. Pausing is what flushes the records ledger. */
const stored = (play: Play) =>
  play.page.evaluate(() => {
    window.flow.send({ type: 'PAUSE' });
    const kept: { state: { save: { cash: number; records: Record<string, number> } } } = JSON.parse(
      localStorage.getItem('dragon-tiger-hill') ?? '{}',
    );
    window.flow.send({ type: 'RESUME' });
    return kept.state.save;
  });

test('a reload keeps the remaining time, the money spent and its record', async ({ page, play }) => {
  await ready(page, play);
  await play.visit('clinic');
  await play.press('enter');
  const pill = page.getByRole('button', { name: /Ecstasy pill/u });
  await expect(pill).toBeVisible();
  await pill.click();
  expect(await cash(page)).toBe(700);
  expect(await stats(page)).toMatchObject({ health: 100, high: 30 });

  // still playing at the open counter: two of the thirty seconds have gone
  const during = await play.run(2);
  expect(during.high).toBeCloseTo(28, 1);
  expect(during.trip).toBe(1);
  await expect.poll(() => tripClass(page)).toBe(true);

  // pausing is the last save before a tab closes, and the ledger writes the purchase into the records then
  const before = await stored(play);
  expect(before.cash).toBe(700);
  expect(before.records).toMatchObject({ 'spent.drugs': 300, bought: 1 });

  await page.reload();
  await page.waitForFunction(() => 'game' in window);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect.poll(async () => (await stats(page)).phase).toBe('playing');
  expect((await stats(page)).high).toBeCloseTo(during.high, 2);
  expect(await play.run(0.3)).toMatchObject({ health: 100, trip: 1 });
  expect(await tripClass(page)).toBe(true);
  // the save was read as written, not rejected as unreadable (which would put cash back to $120)
  expect(await cash(page)).toBe(700);
  const kept = await stored(play);
  expect(kept.cash).toBe(700);
  expect(kept.records).toMatchObject({ 'spent.drugs': 300, bought: 1 });

  // what is left of the purse still buys a second pill, with its own thirty seconds
  await play.visit('clinic');
  await play.press('enter');
  const again = page.getByRole('button', { name: /Ecstasy pill/u });
  await expect(again).toBeVisible();
  await expect(again).toBeDisabled();
  const left = (await stats(page)).high;
  expect(await play.run(left + 0.1)).toMatchObject({ high: 0, health: 80 });
  await expect(again).toBeEnabled();
  await again.click();
  expect(await cash(page)).toBe(400);
  expect((await stats(page)).high).toBe(30);
  const later = await stored(play);
  expect(later.cash).toBe(400);
  expect(later.records).toMatchObject({ 'spent.drugs': 600, bought: 2 });
});
