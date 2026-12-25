import { expect, test } from './play';

test('a shop fascia, a tower ledge and a porch pier stop what is shot at them', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const missed = await page.evaluate(() =>
    [
      { name: 'fascia', from: { x: 338.29, y: 11.04, z: -222.5 }, way: { x: 0, y: 0, z: -1 } },
      { name: 'ledge', from: { x: -10.19, y: 19.57, z: -169.2 }, way: { x: 0, y: 0, z: -1 } },
      { name: 'pier', from: { x: 106.49, y: 56.15, z: -28.86 }, way: { x: -0.92, y: 0, z: 0.38 } },
    ].flatMap(({ name, from, way }) => (window.cast(window.game.physics, from, way, 2) === null ? [name] : [])),
  );
  expect(missed).toEqual([]);
});
