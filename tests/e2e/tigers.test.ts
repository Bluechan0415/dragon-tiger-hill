import { expect, test } from './play';

test('every jade tiger can be walked to and picked up, and the journal says where to look', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const result = await page.evaluate(() => {
    const { game } = window;
    const map = game.navigation;
    const forecourt = { x: 98, y: 55.1, z: -38 };
    // the lift is the only way onto the roof of Centennial Campus
    const roof = { x: -213, y: 104.7, z: 84 };
    // a long way is more than one search can cover, so each goes on from where the last one stopped
    const walks = (from: typeof roof, to: typeof roof) => {
      let at = from;
      for (let i = 0; i < 12; i++) {
        const end = map.path(at, to).at(-1);
        if (!end) break;
        if (Math.hypot(end.x - to.x, end.z - to.z) < 2.5 && Math.abs(end.y - to.y) < 2.5) return true;
        at = end;
      }
      return false;
    };
    const lost = game['tigers']
      .filter(({ mesh }) => {
        const { x, y, z } = mesh.position;
        const spot = map.stand({ x, y: y - 1, z });
        if (!spot || Math.hypot(spot.x - x, spot.y - y, spot.z - z) > 2.5) return true;
        return !walks(forecourt, spot) && !walks(roof, spot);
      })
      .map(({ index }) => index);
    for (const { mesh } of game['tigers']) {
      const { x, y, z } = mesh.position;
      const spot = map.stand({ x, y: y - 1, z });
      if (spot) game.player.teleport(spot.x, spot.y, spot.z);
      game.tick(1 / 30);
    }
    return { lost, left: game['tigers'].filter(({ mesh }) => mesh.visible).map(({ index }) => index) };
  });
  expect(result.lost).toEqual([]);
  expect(result.left).toEqual([]);
  await page.evaluate(() => {
    window.flow.send({ type: 'PAUSE' });
  });
  await page.getByRole('tab', { name: '日誌' }).click();
  await expect(page.getByRole('list', { name: '玉虎線索' }).getByRole('listitem')).toHaveCount(12);
});
