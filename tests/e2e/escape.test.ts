/** What you are given for getting away from the police. */
import { expect, test } from './play';

test('getting away from No. 8 pays $800 and leaves a magazine for every gun', async ({ page, play }) => {
  await play.speak('en-HK', 1000);
  await play.open();
  await play.start();
  await play.skipScenes();
  const seen = await page.evaluate(() => {
    const { game } = window;
    const { combat, police } = game;
    combat.give('rpg', 1);
    combat.give('smg', 200);
    const empty = {
      ...combat.arms,
      loaded: { ...combat.arms.loaded, rpg: 0 },
      spare: { ...combat.arms.spare, rpg: 0 },
    };
    combat.arms = empty;
    for (let i = 0; i < 20 && game.stats().heat < 54; i++) game.crime('officer');
    combat['f'].hurt(5);
    const at = { cash: game.businesses.cash, signal: game.stats().heat };
    const wait = () => {
      for (let i = 0; i < 3000 && game.stats().heat > 0; i++) {
        police.clear();
        game.tick(1 / 30);
        if (game.businesses.cash !== at.cash) break;
      }
    };
    wait();
    const { loaded, spare } = combat.arms;
    return {
      at,
      cash: game.businesses.cash,
      rpg: (loaded.rpg ?? 0) + (spare.rpg ?? 0),
      smg: spare.smg,
      was: empty.spare.smg,
    };
  });
  expect(seen.at.signal).toBeGreaterThanOrEqual(54);
  expect(seen.cash).toBe(seen.at.cash + 800);
  expect(seen.rpg).toBe(1);
  expect(seen.smg).toBe(seen.was);
  await expect(page.getByText('You got away!')).toBeVisible();
});
