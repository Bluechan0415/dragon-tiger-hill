/** Walls and vans are cover from everything, not only bullets, and the dead stay while you look. */
import { expect, type Play, test } from './play';

/** On the forecourt, with nobody's story in the way. */
const ready = async (play: Play) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await play.page.evaluate(() => {
    window.game.player.teleport(98, 55.3, -36, 0);
    window.game.rig.snap(window.game.player.position, 0);
    window.game.gunmen.onShot = () => undefined;
    window.game.police.onShot = () => undefined;
  });
  await play.run(0.5);
};

test('a patrol car that cannot see you cannot arrest you', async ({ page, play }) => {
  await ready(play);
  const near = await page.evaluate(() => {
    const { game } = window;
    const { police, player, vehicleRegistry } = game;
    const { x, y, z } = player.position;
    const car = vehicleRegistry.spawn('patrol', x - 4, y, z, 0, true);
    const unit = { car, path: [], replan: 99, stuck: 0, sees: false, reverse: 0 };
    player.vehicle = car;
    return [false, true].map((seen) => {
      police['sight'] = () => seen;
      police.nearest = Infinity;
      police['stepUnit'](unit, 1 / 30, player, true, new Map());
      return police.nearest < 4;
    });
  });
  expect(near).toEqual([false, true]);
});
