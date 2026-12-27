import { expect, test } from './play';

test('a cow grazes on the hill, carries you, and runs off when it has had enough', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await page.evaluate(() => {
    window.game.player.teleport(-110, 162.5, 330, 0);
  });
  await play.run(12);
  const found = await page.evaluate(() => {
    const { game, streets } = window;
    const [cow] = game.herd.cows;
    if (!cow) return null;
    const { x, y, z } = cow.position;
    return { height: Math.abs(y - streets.groundY(x, z)), cows: game.herd.cows.length };
  });
  expect(found?.height).toBeLessThan(1.5);
  expect(found?.cows).toBeLessThanOrEqual(2);

  const ridden = await page.evaluate(() => {
    const { game } = window;
    const { player, vehicleRegistry } = game;
    const cow = vehicleRegistry.spawn('cow', -56, 162, 372, 0, true);
    player.teleport(-57.2, 162.5, 372, 0);
    for (let i = 0; i < 20; i++) game.tick(1 / 30);
    const near = game.boardable(player.position) === cow;
    game.board(cow);
    const heat = game.stats().heat;
    for (let i = 0; i < 20; i++) game.tick(1 / 30);
    const riding = player.driving === cow;
    cow.health = 0;
    for (let i = 0; i < 60; i++) game.tick(1 / 30);
    return {
      near,
      riding,
      heat,
      off: !player.vehicle,
      burnt: cow.burnt,
      ran: Math.hypot(cow.position.x + 56, cow.position.z - 372),
      again: game.boardable(cow.position) === cow,
    };
  });
  expect(ridden).toMatchObject({ near: true, riding: true, heat: 0, off: true, burnt: false, again: false });
  expect(ridden.ran).toBeGreaterThan(3);
});
