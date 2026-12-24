/**
 * Retakes the pictures in the README from the current build.
 *
 *   bun run media
 */
import sharp from 'sharp';

import { openGame } from './lib/game';

const keep = async (name: string, image: Buffer) => sharp(image).jpeg({ quality: 84 }).toFile(`docs/media/${name}.jpg`);
const film = await openGame({ tier: 'ultra', size: '1280x720', dpr: 1.5, title: true });
await film.page.evaluate(() => {
  for (let i = 0; i < 60; i++) window.game.tick(1 / 30);
  window.game.gfx.render();
});
await keep('title', await film.page.screenshot({ timeout: 120_000 }));
await film.close();

const game = await openGame({ tier: 'ultra', size: '1280x720', dpr: 1.5 });
await game.page.keyboard.press('g');
await game.stand([120, 48, -48, 1.57], 1050);
await game.page.evaluate(() => {
  const { game: g } = window;
  g.player.board(g.vehicleRegistry.spawn('scooter', 120, 48, -48, 1.57, true));
  g.rig.snap(g.player.position, 1.57);
  const read = g.input.read.bind(g.input);
  g.input.read = (riding) => ({ ...read(riding), y: -1 });
  for (let i = 0; i < 100; i++) g.tick(1 / 30);
  g.input.read = read;
  g.gfx.render();
});
await keep('campus', await game.page.screenshot({ timeout: 120_000 }));
await game.stand([-60, 12.4, -190, 1.57], 1200, 0.5);
await game.page.evaluate(() => {
  const { game: g } = window;
  const car = g.vehicleRegistry.spawn('minibus', -52, 12.2, -192, 1.57, true);
  g.player.board(car);
  g.rig.snap(g.player.position, 1.57);
  for (let i = 0; i < 70; i++) g.tick(1 / 30);
  g.gfx.render();
});
await keep('night', await game.page.screenshot({ timeout: 120_000 }));
await game.close();
