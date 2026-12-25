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

test('a wall keeps off a blast and a fire', async ({ page, play }) => {
  await ready(play);
  const got = await page.evaluate(() => {
    const { game } = window;
    const { gunmen, player, combat } = game;
    const spot = { x: 80, y: 55.05, z: 8 };
    gunmen.post(spot, 1, 0.5, ['pistol'], false);
    const [g] = gunmen.list;
    player.teleport(79, 55.05, 8);
    g.person.root.position.set(spot.x, spot.y, spot.z);
    /** What a blast and then a fire cost the man and you, going off at `z`. */
    const cost = (z: number) => {
      const [his, yours] = [g.health, game.stats().health];
      const at = g.person.root.position.clone().set(79, 55.2, z);
      combat.explode(at);
      combat['scorch']({ p: at, radius: 9, left: 1, mine: false, over: 0 });
      return [his - g.health, yours - game.stats().health].map((n) => n > 0);
    };
    return { behind: cost(0), open: cost(5) };
  });
  expect(got).toEqual({ behind: [false, false], open: [true, true] });
});
