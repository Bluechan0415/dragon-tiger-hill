/**
 * Retakes the pictures in the README from the current build.
 *
 *   bun run media
 */
import sharp from 'sharp';

import { openGame } from './lib/game';

const keep = async (name: string, image: Buffer) => sharp(image).jpeg({ quality: 84 }).toFile(`docs/media/${name}.jpg`);
const film = await openGame({ tier: 'high', size: '1280x720', title: true });
await film.page.evaluate(() => {
  for (let i = 0; i < 60; i++) window.game.tick(1 / 30);
  window.game.gfx.render();
});
await keep('title', await film.page.screenshot({ timeout: 120_000 }));
await film.close();

const game = await openGame({ tier: 'high', size: '1280x720' });
await game.stand([117, 55.3, -2, 3.1], 1075);
await game.page.evaluate(() => {
  const { game: g, flow } = window;
  const read = g.input.read.bind(g.input);
  // hold the aim on whoever is nearest, and shoot now and then
  let tick = 0;
  g.input.read = (riding) => {
    const intent = read(riding);
    const [foe] = g.gunmen.standing;
    if (!foe) return intent;
    g.input.precise = false;
    const { x, z } = foe.person.root.position;
    const away = Math.atan2(x - g.player.position.x, z - g.player.position.z) + Math.PI - g.rig.yaw;
    intent.lookX = Math.atan2(Math.sin(away), Math.cos(away)) * -0.3;
    intent.held.aim = true;
    tick += 1;
    intent.held.fire = tick > 60;
    intent.pressed.fire = tick > 60 && tick % 12 === 0;
    return intent;
  };
  g.director.signal({ type: 'entered', vehicle: 'scooter' });
  g.director.signal({ type: 'at', place: 'forecourt', by: 'vehicle' });
  g.director.signal({ type: 'at', place: 'courtyard', by: 'foot' });
  for (let i = 0; i < 92; i++) {
    if (g.stats().phase === 'scene') flow.send({ type: 'SKIP' });
    g.tick(1 / 30);
  }
  g.gfx.render();
});
await keep('courtyard', await game.page.screenshot({ timeout: 120_000 }));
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
