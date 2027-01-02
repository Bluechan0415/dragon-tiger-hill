/** How soon a gun comes down again. */
import { expect, test } from './play';

test('the gun comes down half a second after a shot', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const seconds = await page.evaluate(() => {
    const { game } = window;
    game.combat.give('pistol', 24);
    const read = game.input.read.bind(game.input);
    game.input.read = (riding) => {
      const i = read(riding);
      i.held.aim = true;
      return i;
    };
    for (let i = 0; i < 30; i++) game.tick(1 / 60);
    const up = game.player.person.aim;
    game.input.read = read;
    let n = 0;
    while (game.player.person.aim > 0.5 && n < 300) {
      game.tick(1 / 60);
      n++;
    }
    return up > 0.9 ? n / 60 : null;
  });
  expect(seconds).toBeGreaterThan(0.5);
  expect(seconds).toBeLessThan(0.7);
});
