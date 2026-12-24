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
