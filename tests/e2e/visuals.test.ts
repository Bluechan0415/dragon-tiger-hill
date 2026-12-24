/** Faults that players saw rather than ran into. Pictures are read back and measured, on both renderers. */
import type { Page } from '@playwright/test';

import { expect, type Play, test } from './play';

const TIERS = ['medium', 'high'];
const SCENES = 'm1a m1b m1c m1d m2a m2b m2c m2d m3a m3b m3c m4a m4b m4c m5a m5b m5c m5d court harbour'.split(' ');

/** Starts the game at one quality, with no story running. */
const roam = async (page: Page, play: Play, tier: string) => {
  await page.addInitScript((t) => {
    localStorage.setItem('dragon-tiger-hill', JSON.stringify({ state: { settings: { tier: t } }, version: 0 }));
  }, tier);
  await play.open();
  await play.start();
  await play.skipScenes();
  await page.evaluate(() => {
    const { game } = window;
    game.director.start(99);
    game.traffic.onBell = () => undefined;
    Object.assign(window, {
      /** Draws a frame and returns a small copy of its pixels. */
      snap: async () => {
        await new Promise((done) => {
          requestAnimationFrame(done);
        });
        game.gfx.render();
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [480, 270];
        const g = canvas.getContext('2d', { willReadFrequently: true });
        g?.drawImage(game.gfx.renderer.domElement, 0, 0, 480, 270);
        return g?.getImageData(0, 0, 480, 270).data ?? new Uint8ClampedArray();
      },
    });
  });
};

for (const tier of TIERS) {
  test(`a scene never keeps a muzzle flash or a headlight burning, ${tier}`, async ({ page, play }) => {
    await roam(page, play, tier);
    const lit = await page.evaluate((scenes) => {
      const { game, flow } = window;
      return scenes.flatMap((id) =>
        [false, true].map((riding) => {
          game.player.teleport(60, 12.4, -187, 1.57);
          const { x, y, z } = game.player.position;
          const ride = riding ? game.garage.spawn('scooter', x + 3, y, z, 1.57, true) : null;
          if (ride) game.player.board(ride);
          game.world.sky.minutes = 23 * 60;
          for (let i = 0; i < 4; i++) game.tick(1 / 30);
          game.player.leave(() => false);
          const { position } = game.player;
          game.effects.shot(position.clone().setY(y + 1.3), position.clone().setX(x + 9));
          flow.send({ type: 'SCENE', id, lines: 1 });
          for (let i = 0; i < 9; i++) game.tick(1 / 30);
          let most = 0;
          // the soft light that keeps faces readable never gets past 5
          for (const o of game.effects.group.children) if ('intensity' in o) most = Math.max(most, Number(o.intensity));
          flow.send({ type: 'SKIP' });
          if (ride) game.garage.remove(ride);
          return { id, riding, most };
        }),
      );
    }, SCENES);
    expect(lit).toHaveLength(SCENES.length * 2);
    expect(lit.filter((l) => l.most > 5)).toEqual([]);
  });

  test(`nobody burns out in front of a headlight, ${tier}`, async ({ page, play }) => {
    await roam(page, play, tier);
    const burnt = await page.evaluate(async () => {
      const { game } = window;
      const ride = game.garage.spawn('scooter', 60, 12.6, -190, 1.57, true);
      game.player.board(ride);
      game.world.sky.minutes = 23 * 60;
      for (let i = 0; i < 40; i++) game.tick(1 / 30);
      const { position: p, forward: f } = ride;
      const { root } = game.extras[0];
      root.position.set(p.x + f.x * 2.4, p.y - 0.4, p.z + f.z * 2.4);
      root.rotation.y = Math.atan2(-f.x, -f.z);
      game.tick(1 / 30);
      game.camera.position.set(p.x + f.x * 1.2 + f.z * 2, p.y + 1, p.z + f.z * 1.2 - f.x * 2);
      game.camera.fov = 40;
      game.camera.updateProjectionMatrix();
      game.camera.lookAt(root.position.x, root.position.y + 0.9, root.position.z);
      game.camera.updateMatrixWorld();
      const data = await window.snap();
      let white = 0;
      for (let i = 0; i < data.length; i += 4) if (Math.min(data[i], data[i + 1], data[i + 2]) > 244) white += 4;
      return white / data.length;
    });
    await page.screenshot({ path: test.info().outputPath('headlight.jpg'), timeout: 90_000 });
    expect(burnt).toBeLessThan(0.01);
  });

  test(`it rains in the street and not under a roof, ${tier}`, async ({ page, play }) => {
    await roam(page, play, tier);
    const rain = (place: readonly [number, number, number, number]) =>
      page.evaluate(async ([x, y, z, heading]) => {
        const { game } = window;
        let heard = 0;
        const update = game.sound.update.bind(game.sound);
        game.sound.update = (s) => {
          heard = s.rain;
          update(s);
        };
        game.director.forecast = 0.9;
        game.player.teleport(x, y, z, heading);
        game.rig.snap(game.player.position, heading);
        for (let i = 0; i < 90; i++) {
          game.world.sky.storm = 0.9;
          game.tick(1 / 30);
        }
        const { group } = game.world.weather;
        const wet = await window.snap();
        group.visible = false;
        const dry = await window.snap();
        group.visible = true;
        // only the middle third, because there are courtyards with real rain on both sides of the hall
        const middle = (i: number) => Math.floor(((i / 4) % 480) / 160) === 1;
        return { pixels: wet.filter((v, i) => middle(i) && Math.abs(v - dry[i]) > 8).length, heard };
      }, place);
    const street = await rain([60, 12.4, -187, 1.57]);
    expect(street.pixels).toBeGreaterThan(50);
    expect(street.heard).toBeGreaterThan(0.5);
    expect(await rain([98, 55.3, -19, 0])).toEqual({ pixels: 0, heard: 0 });
  });
}
