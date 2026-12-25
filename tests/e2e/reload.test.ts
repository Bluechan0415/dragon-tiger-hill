/** What a reload of the page must not undo. */
import { expect, test } from './play';

test('a reload after a robbery keeps the signal, the shut shop and the rounds', async ({ page, play }) => {
  // only when there is no save yet, so that the reload reads what the game wrote
  await page.addInitScript(() => {
    if (localStorage.getItem('dragon-tiger-hill')) return;
    const save = { version: 2, cash: 120, chapter: 0, guns: ['pistol'] };
    const state = { settings: { locale: 'en-HK' }, save };
    localStorage.setItem('dragon-tiger-hill', JSON.stringify({ state, version: 0 }));
  });
  const enter = async (button: string) => {
    await play.open();
    await page.getByRole('button', { name: button }).click();
    await play.run(0.3);
    await play.skipScenes();
  };
  await enter('Start');
  await play.visit('exchange');
  const robbed = await page.evaluate(() => {
    const { game } = window;
    game.combat.arms.spare.pistol = 0;
    game.combat.arms.loaded.pistol = 3;
    const read = game.input.read.bind(game.input);
    game.input.read = (riding) => {
      const i = read(riding);
      i.held.enter = true;
      return i;
    };
    for (let t = 0; t < 4; t += 1 / 30) game.tick(1 / 30);
    return { cash: game.businesses.cash, shut: game.businesses.shut.has('exchange') };
  });
  expect(robbed.shut).toBe(true);
  expect(robbed.cash).toBeGreaterThan(120);

  await enter('Start');
  const after = await page.evaluate(() => {
    const { game } = window;
    game.tick(1 / 30);
    const { loaded, spare } = game.combat.arms;
    return {
      cash: game.businesses.cash,
      shut: game.businesses.shut.has('exchange'),
      signal: game.stats().heat,
      rounds: (loaded.pistol ?? 0) + (spare.pistol ?? 0),
    };
  });
  expect(after).toMatchObject({ cash: robbed.cash, shut: true, rounds: 3 });
  expect(after.signal).toBeGreaterThanOrEqual(48);
});
