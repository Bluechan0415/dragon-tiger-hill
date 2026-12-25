import { expect, test } from './play';

test('the frame of a pier crane stops what is shot at it, from mast head to foot', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const missed = await page.evaluate(() => {
    // where the middle of each part is drawn, from the foot of a crane at (x, 3.24, -338)
    const parts = [
      ...[-0.9, 0.9].flatMap((x) => [4, 10, 16].map((y) => [x, y, -0.9 - (y + 0.05) * 0.714])),
      ...[-1.4, 1.4].flatMap((x) => [4, 8, 12].map((y) => [x, y, 0.02 + y * 0.121])),
      ...[1, 4, 8].map((i) => [0, i * 2 + 0.05, -1.4 - i * 1.4]),
    ];
    return [-90, 28, 130].flatMap((crane) =>
      parts.flatMap(([x, y, z]) => {
        // along the deck for a mast, and downwards for a crossbar
        const [from, way] = x
          ? [
              { x: crane + x - 0.6, y: 3.24 + y, z: -338 + z },
              { x: 1, y: 0, z: 0 },
            ]
          : [
              { x: crane, y: 3.24 + y + 0.6, z: -338 + z },
              { x: 0, y: -1, z: 0 },
            ];
        return window.cast(window.game.physics, from, way, 1.2) === null ? [[crane, x, y]] : [];
      }),
    );
  });
  expect(missed).toEqual([]);
});
