/** Shadows were there all along, but so faint after sunset, when the story is told, that the city seemed to float. */
import { expect, test } from './play';

for (const tier of ['medium', 'high'])
  test(`buildings, railings and vehicles cast shadows by day and by night on ${tier}`, async ({ page, play }) => {
    await page.addInitScript((t) => {
      localStorage.setItem('dragon-tiger-hill', JSON.stringify({ state: { settings: { tier: t } }, version: 0 }));
    }, tier);
    await play.open();
    await play.start();
    await play.skipScenes();
    const seen = await page.evaluate(async () => {
      const { game } = window;
      const { sky } = game.world;
      // the slowest computer gets the least sharpness and reach, and must keep its shadows
      for (let late = 2.9; late > 0.8; late *= 0.85) game.gfx.govern(late, late * 1000, game.camera);
      const scooter = game.vehicleRegistry.spawn('scooter', 101, 55.6, -40.5, 0.9, true);
      game.player.teleport(98, 55.3, -40, 0);
      const look = async () => {
        await new Promise((done) => {
          requestAnimationFrame(done);
        });
        game.gfx.render();
        const small = new OffscreenCanvas(160, 90).getContext('2d');
        if (!small) throw new Error('No canvas');
        small.drawImage(game.gfx.renderer.domElement, 0, 0, 160, 90);
        const { data } = small.getImageData(0, 0, 160, 90);
        return Array.from({ length: 160 * 90 }, (_, i) => data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]);
      };
      const drops = await Array.fromAsync([13 * 60, 19 * 60, 22 * 60], async (minutes) => {
        sky.minutes = minutes;
        for (let i = 0; i < 40; i++) game.tick(1 / 30);
        game.camera.position.set(104, 58.5, -30);
        game.camera.lookAt(99, 55.6, -45);
        game.camera.updateMatrixWorld();
        const shaded = await look();
        for (const l of Object.values(sky.lamps)) if (l) l.shadow.intensity = 0;
        const bare = await look();
        for (const l of Object.values(sky.lamps)) if (l) l.shadow.intensity = 1;
        // how much darker the shaded part of the picture is, as a share of its own brightness
        const dark = shaded
          .map((v, i) => (bare[i] - v) / Math.max(bare[i], 12))
          .filter((v) => v > 0.02)
          .toSorted((a, b) => a - b);
        return dark.length > 40 ? dark[Math.floor(dark.length / 2)] : 0;
      });
      const { position, sole } = scooter;
      return { drops, reach: game.gfx.reach, patch: position.y + sole - game.player.position.y };
    });
    expect(seen.reach).toBeLessThan(0.5);
    expect(seen.drops[0]).toBeGreaterThan(0.3);
    expect(seen.drops[1]).toBeGreaterThan(0.16);
    expect(seen.drops[2]).toBeGreaterThan(0.26);
    // the contact shadow lies on the paving, not under it
    expect(Math.abs(seen.patch)).toBeLessThan(0.04);
  });

test('your contact shadow lies on the flyover you stand on, not on the street below', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const gap = await page.evaluate(() => {
    const { game } = window;
    const { player, navigation } = game;
    let ground = 0;
    const footing = navigation.footing.bind(navigation);
    navigation.footing = (who, at) => {
      if (who === player.person) ground = at.y;
      return footing(who, at);
    };
    player.teleport(-204, 33.2, -140, 0);
    for (let i = 0; i < 30; i++) game.tick(1 / 60);
    return player.position.y - ground;
  });
  expect(Math.abs(gap)).toBeLessThan(0.1);
});
