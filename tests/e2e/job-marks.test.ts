/** Which job marks the maps still draw. */
import { expect, test } from './play';

test('a job is marked on the map only while it can be taken or called off', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const marked = () =>
    page.evaluate(async () => {
      await new Promise((done) => {
        setTimeout(done, 300);
      });
      const map = document.querySelector<HTMLCanvasElement>('.map-sheet canvas');
      const data = map?.getContext('2d')?.getImageData(0, 0, map.width, map.height).data ?? [];
      const found = { delivery: false, race: false, taxi: false };
      const colours = { delivery: 'ff9ecb', race: 'b6ff5c', taxi: 'ff5a5a' };
      const seen = new Map<string, number>();
      for (let i = 0; i < data.length; i += 4) {
        const hex = ((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]).toString(16).padStart(6, '0');
        seen.set(hex, (seen.get(hex) ?? 0) + 1);
      }
      for (const kind of ['delivery', 'race', 'taxi'] as const) found[kind] = (seen.get(colours[kind]) ?? 0) > 20;
      return found;
    });
  await page.evaluate(() => {
    // the story's star would sit on the counter's mark
    window.game.director.target = null;
    window.flow.send({ type: 'PAUSE' });
  });
  await expect.poll(marked).toEqual({ delivery: true, race: true, taxi: true });
  await page.evaluate(() => {
    window.flow.send({ type: 'RESUME' });
    window.game.crime('ram');
    window.game.tick(1 / 30);
    window.flow.send({ type: 'PAUSE' });
  });
  await expect.poll(marked).toEqual({ delivery: false, race: false, taxi: false });
  // a delivery under way is still called off at its counter, wanted or not
  await page.evaluate(() => {
    // the map is drawn when it opens, so it is closed and opened again
    window.flow.send({ type: 'RESUME' });
  });
  await page.evaluate(() => {
    window.game.jobs['deliver']();
    window.game.director.target = null;
    window.flow.send({ type: 'PAUSE' });
  });
  await expect.poll(marked).toEqual({ delivery: true, race: false, taxi: false });
});
