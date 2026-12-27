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

test('a defeat is paid for once, at once, and a reload does not get you out of it', async ({ page, play }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('dragon-tiger-hill')) return;
    const state = { settings: { locale: 'en-HK' }, save: { version: 2, cash: 1000, chapter: 5 } };
    localStorage.setItem('dragon-tiger-hill', JSON.stringify({ state, version: 0 }));
  });
  await play.open();
  await page.getByRole('button', { name: 'Continue' }).click();
  await play.run(0.3);
  const down = await page.evaluate(() => {
    const { game, flow } = window;
    game['heat'](30);
    // an officer has hold of you, and the last blow lands on the frame that would make it an arrest
    game.police.update = () => {
      game.police.nearest = 0;
      return true;
    };
    for (let i = 0; i < 44; i++) game.tick(0.1);
    const held = game.stats().phase;
    game['harm'](200);
    game.tick(0.1);
    return { held, how: flow.getSnapshot().context.how, cash: game.businesses.cash };
  });
  expect(down).toEqual({ held: 'playing', how: 'wiped', cash: 900 });
  await expect(page.locator('#cost')).toContainText('$100');
  await play.open();
  await page.getByRole('button', { name: 'Continue' }).click();
  expect(await play.run(0.1)).toMatchObject({ phase: 'playing', heat: 0 });
  const after = await page.evaluate(() => {
    const { game } = window;
    // in the harbour, where you still are until the picture has faded
    game.player.teleport(0, -2.5, -420);
    game.tick(0.1);
    game.respawn();
    for (let i = 0; i < 60; i++) game.tick(1 / 30);
    return { cash: game.businesses.cash, phase: game.stats().phase };
  });
  expect(after).toEqual({ cash: 810, phase: 'playing' });
});
