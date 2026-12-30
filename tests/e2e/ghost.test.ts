import { expect, test } from './play';

test('a shop fascia, a tower ledge, a porch pier and a pier crane stop what is shot at them', async ({
  page,
  play,
}) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const missed = await page.evaluate(() =>
    [
      // Start 1.9 m from each projection so the wall behind it is beyond the 2 m probe.
      { name: 'fascia', from: { x: 57.04, y: 16.05, z: -198.56 }, way: { x: 0, y: 0, z: -1 } },
      // Projecting stone course above the entrance of Yuk Ming Towers, Block 1.
      { name: 'ledge', from: { x: 0.34, y: 28.788, z: -145.924 - 1.9 }, way: { x: 0, y: 0, z: 1 } },
      { name: 'pier', from: { x: 6.934, y: 56.15, z: -53.55 }, way: { x: -0.92, y: 0, z: 0.38 } },
    ].flatMap(({ name, from, way }) => (window.cast(window.game.physics, from, way, 2) === null ? [name] : [])),
  );
  expect.soft(missed).toEqual([]);
  const through = await page.evaluate(() => {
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
  expect(through, 'parts of the pier cranes').toEqual([]);
});
