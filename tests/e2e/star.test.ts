import { expect, test } from './play';

test('the objective star stays on its target when you are close to it', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  // ten metres from the courtyard, facing three ways
  const off = await page.evaluate(() =>
    [0, 2, 4].map((h) => {
      const { game } = window;
      game.player.teleport(107, 55.3, -8.75, h);
      game.rig.snap(game.player.position, h);
      for (let i = 0; i < 20; i++) game.tick(1 / 30);
      const el = document.querySelector<HTMLCanvasElement>('button canvas');
      const g = el?.getContext('2d');
      if (!el || !g) return Infinity;
      const paint = (target: { x: number; y: number; z: number } | null) => {
        Object.assign(game.director, { target });
        Object.assign(game, { walk: [], gps: [], gpsTimer: 99 });
        game.tick(0.2);
        return g.getImageData(0, 0, el.width, el.height).data;
      };
      const [bare, starred] = [paint(null), paint({ x: 117.1, y: 55, z: -8.75 })];
      const xs: number[] = [];
      const ys: number[] = [];
      for (let i = 0; i < starred.length; i += 4) {
        const [red = 0, green = 0, blue = 0] = starred.subarray(i, i + 3);
        const amber = red > 235 && green > 160 && green < 200 && blue > 60 && blue < 110;
        if (!amber || Math.abs(green - (bare[i + 1] ?? 0)) < 15) continue;
        xs.push((i / 4) % el.width);
        ys.push(Math.floor(i / 4 / el.width));
      }
      // where it belongs: the map shows 150 m across, you in the middle, turned with the camera
      const k = el.width / 150;
      const [dx, dz] = [117.1 - game.player.position.x, -8.75 - game.player.position.z];
      const [cos, sin] = [Math.cos(game.rig.yaw), Math.sin(game.rig.yaw)];
      return Math.hypot(
        (Math.min(...xs) + Math.max(...xs) + 1) / 2 - el.width / 2 - (dx * cos - dz * sin) * k,
        (Math.min(...ys) + Math.max(...ys) + 1) / 2 - el.height / 2 - (dx * sin + dz * cos) * k,
      );
    }),
  );
  for (const by of off) expect(by).toBeLessThan(2);
});

test('the objective star stays on its target on the large map, zoomed in too', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await page.evaluate(() => {
    window.game.player.teleport(107, 55.3, -8.75, 0);
    window.game.tick(1 / 30);
  });
  await page.keyboard.down('KeyM');
  await play.run(0.1);
  await page.keyboard.up('KeyM');
  await expect(page.locator('dialog canvas')).toBeVisible();
  const offBy = (zoomed: boolean) =>
    page.evaluate(async (near) => {
      const { game } = window;
      const el = document.querySelector<HTMLCanvasElement>('dialog canvas');
      const g = el?.getContext('2d');
      if (!el || !g) return Infinity;
      const paint = async (target: { x: number; y: number; z: number } | null) => {
        Object.assign(game.director, { target });
        Object.assign(game, { walk: [], gps: [], gpsTimer: 99 });
        await new Promise((done) => requestAnimationFrame(done));
        game.tick(0.2);
        return g.getImageData(0, 0, el.width, el.height).data;
      };
      const [bare, starred] = [await paint(null), await paint({ x: 187, y: 55, z: -8.75 })];
      // where it belongs: north up, the whole district (1040 m, centred on z 59) or a fifth of it round you
      const k = (el.width / 1040) * (near ? 5 : 1);
      const centre = near ? game.player.position : { x: 0, z: 59 };
      const [ex, ey] = [el.width / 2 + (187 - centre.x) * k, el.height / 2 + (-8.75 - centre.z) * k];
      const xs: number[] = [];
      const ys: number[] = [];
      for (let i = 0; i < starred.length; i += 4) {
        const [x, y] = [(i / 4) % el.width, Math.floor(i / 4 / el.width)];
        // place names are the same amber, and may make way for the star, so only its surroundings count
        if (Math.hypot(x - ex, y - ey) > 40) continue;
        const [red = 0, green = 0, blue = 0] = starred.subarray(i, i + 3);
        const amber = red > 235 && green > 160 && green < 200 && blue > 60 && blue < 110;
        if (!amber || Math.abs(green - (bare[i + 1] ?? 0)) < 15) continue;
        xs.push(x);
        ys.push(y);
      }
      return Math.hypot(
        (Math.min(...xs) + Math.max(...xs) + 1) / 2 - ex,
        (Math.min(...ys) + Math.max(...ys) + 1) / 2 - ey,
      );
    }, zoomed);
  expect(await offBy(false)).toBeLessThan(3);
  await page.getByRole('button', { name: '放大睇舖名' }).click();
  expect(await offBy(true)).toBeLessThan(3);
});
