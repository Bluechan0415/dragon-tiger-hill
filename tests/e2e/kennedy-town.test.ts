import { KET_EXITS } from '../../src/world/smithfield';
import { expect, inOrder, test } from './play';

test('Kennedy Town accepts all three entrances and the pier shuttle arrives outside A', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const travel = async (from: { x: number; y: number; z: number }, to: { x: number; z: number }) => {
    await page.evaluate(({ x, y, z }) => {
      const { game } = window;
      game.player.teleport(x, y + 0.2, z);
      game.rig.snap(game.player.position, 0);
    }, from);
    await play.run(0.7);
    await play.press('enter');
    await play.run(2);
    const distance = await page.evaluate(({ x, z }) => {
      const { position } = window.game.player;
      return Math.hypot(position.x - x, position.z - z);
    }, to);
    expect(distance).toBeLessThan(1);
  };
  await travel({ x: 12, y: 3.8, z: -324 }, KET_EXITS.A);
  await inOrder(Object.values(KET_EXITS), (entrance) => travel(entrance, { x: -58, z: -22 }));
});
