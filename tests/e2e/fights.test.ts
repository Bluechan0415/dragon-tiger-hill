/** Police and gang fights, where only the running game can show them. */
import { expect, type Play, test } from './play';

const ready = async (play: Play) => {
  await play.open();
  await play.start();
  await play.skipScenes();
};

test('unarmed officers catch someone jogging, and sprinting gets away', async ({ page, play }) => {
  await ready(play);
  const got = await page.evaluate(() => {
    const { game } = window;
    const read = game.input.read.bind(game.input);
    /** Runs up and down the forecourt for 25 seconds at signal 1. @returns whether they made an arrest */
    const caught = (sprint: boolean) => {
      game.police.clear();
      game.player.teleport(98, 55.3, -40, 0);
      // a calm moment, so that nobody is still searching from the last time
      game['heat'](0);
      game.tick(1 / 30);
      let to = 122;
      game.input.read = (riding) => {
        const i = read(riding);
        const { x, z } = game.player.position;
        if (Math.abs(to - x) < 2) to = to === 122 ? 74 : 122;
        const way = Math.atan2(to - x, -40 - z) - game.rig.yaw;
        i.x = Math.sin(way);
        i.y = Math.cos(way);
        i.held.sprint = sprint;
        return i;
      };
      for (let i = 0; i < 750 && game.stats().phase === 'playing'; i++) {
        game['heat'](17);
        game.tick(1 / 30);
      }
      return game.stats().phase === 'down';
    };
    return { sprinting: caught(true), jogging: caught(false) };
  });
  expect(got).toEqual({ sprinting: false, jogging: true });
});
