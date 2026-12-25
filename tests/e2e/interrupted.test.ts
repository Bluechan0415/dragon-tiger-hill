/** Things that happen at an awkward moment: a key, a pause, a reload or a full disk in the middle of something else. */
import { expect, type Play, test } from './play';

const ready = async (play: Play) => {
  await play.open();
  await play.start();
  await play.skipScenes();
};
/** One frame with a button pressed. */
const press = (play: Play, button: 'enter' | 'jump' | 'photo' | 'recover') =>
  play.page.evaluate((name) => {
    const { game } = window;
    const read = game.input.read.bind(game.input);
    game.input.read = (riding) => {
      const i = read(riding);
      i.pressed[name] = true;
      return i;
    };
    game.tick(1 / 30);
    game.input.read = read;
  }, button);

test('with the camera raised, the shutter keys neither jump nor board a vehicle', async ({ page, play }) => {
  await ready(play);
  await page.evaluate(() => {
    const { game } = window;
    const { x, y, z } = game.player.position;
    game.vehicleRegistry.spawn('sedan', x + 2, y + 0.2, z, 0, true);
  });
  await play.run(1);
  await press(play, 'photo');
  const before = (await play.run(0)).y;
  await press(play, 'jump');
  expect((await play.run(0.2)).y - before).toBeLessThan(0.3);
  await press(play, 'enter');
  expect((await play.run(0.1)).mode).toBe('foot');
});

test('asking to be unstuck while a failed mission fades still restarts it', async ({ page, play }) => {
  await ready(play);
  await page.evaluate(() => {
    window.game.director.signal({ type: 'fail', reason: 'taken' });
  });
  await press(play, 'recover');
  await play.run(1.5);
  expect(await page.evaluate(() => window.game.director.run?.status)).toBe('active');
});

test('nothing is boarded on the frame that you go down', async ({ page, play }) => {
  await ready(play);
  await page.evaluate(() => {
    const { game } = window;
    const { x, y, z } = game.player.position;
    game.vehicleRegistry.spawn('sedan', x + 2, y + 0.2, z, 0, true);
  });
  await play.run(1);
  await page.evaluate(() => {
    window.game['harm'](1000);
  });
  await press(play, 'enter');
  expect(await play.run(0)).toMatchObject({ phase: 'down', mode: 'foot' });
});
