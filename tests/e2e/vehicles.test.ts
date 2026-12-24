/** Getting in and out of vehicles, and what happens to people who are in their way. */
import type { Page } from '@playwright/test';

import { expect, type Play, test } from './play';

/** Free roam on the forecourt, with a parked minibus and scooter, and helpers on `window` to try things with. */
async function forecourt(page: Page, play: Play) {
  await play.open();
  await play.start();
  await play.skipScenes();
  await play.chapter(5);
  await page.evaluate(() => {
    const { game } = window;
    const read = game.input.read.bind(game.input);
    const keys = { enter: false, gas: 0 };
    game.input.read = (riding) => {
      const intent = read(riding);
      intent.pressed.enter = keys.enter;
      intent.y = -keys.gas;
      keys.enter = false;
      return intent;
    };
    const run = (n: number) => {
      for (let i = 0; i < n; i++) game.tick(1 / 60);
    };
    const [x, y, z] = [98, 55.4, -30];
    game.player.teleport(x - 12, y, z);
    const bus = game.garage.spawn('minibus', x, y, z, 0, true);
    const lab = {
      keys,
      run,
      bus,
      scooter: (dx: number, dz: number) => {
        const v = game.garage.spawn('scooter', x + dx, y, z + dz, 0, true);
        run(40);
        game.player.board(v);
        run(3);
        return v;
      },
      stand: (dx: number, dz: number) => {
        game.player.teleport(x + dx, y, z + dz);
        run(30);
      },
      /** Presses the key once and says what the player is in afterwards. */
      press: () => {
        keys.enter = true;
        run(1);
        return game.player.vehicle?.kind ?? 'foot';
      },
    };
    run(30);
    Object.assign(window, { lab });
    return lab;
  });
}
interface Lab {
  keys: { enter: boolean; gas: number };
  run: (n: number) => void;
  bus: Window['game']['garage']['all'][number];
  scooter: (dx: number, dz: number) => Window['game']['garage']['all'][number];
  stand: (dx: number, dz: number) => void;
  press: () => string;
}
declare global {
  interface Window {
    lab: Lab;
  }
}

test('crashing into a minibus never puts you behind its wheel', async ({ page, play }) => {
  await forecourt(page, play);
  const seen = await page.evaluate(() => {
    const { game, lab } = window;
    const scooter = lab.scooter(0, -12);
    lab.keys.gas = 1;
    const ridden = new Set<string>();
    let hardest = 0;
    for (let i = 0; i < 240; i++) {
      lab.run(1);
      hardest = Math.max(hardest, scooter.impact);
      ridden.add(game.player.vehicle?.kind ?? 'foot');
    }
    lab.keys.gas = 0;
    // the scooter gives out in the very moment the player reaches for the key to get off
    scooter.health = 0;
    return { ridden: [...ridden], hardest, thrown: lab.press() };
  });
  expect(seen.hardest).toBeGreaterThan(2);
  expect(seen.ridden).toEqual(['scooter']);
  expect(seen.thrown).toBe('foot');
});

test('getting off beside a minibus leaves you next to it, not inside', async ({ page, play }) => {
  await forecourt(page, play);
  const seen = await page.evaluate(() => {
    const { game, lab } = window;
    lab.scooter(-1.5, 0);
    const off = lab.press();
    const { x } = game.player.position;
    lab.run(30);
    return { off, gap: lab.bus.position.x - lab.bus.model.half[0] - x, again: lab.press() };
  });
  expect(seen.off).toBe('foot');
  expect(seen.gap).toBeGreaterThan(0.25);
  expect(seen.again).toBe('scooter');
});

test('only a vehicle within reach that has all but stopped can be taken', async ({ page, play }) => {
  await forecourt(page, play);
  const seen = await page.evaluate(() => {
    const { game, lab } = window;
    lab.stand(4.6, 0);
    const far = lab.press();
    lab.stand(1.9, 2);
    lab.bus.body.setLinvel({ x: 0, y: 0, z: 9 }, true);
    lab.run(1);
    const passing = lab.press();
    lab.bus.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    const { x, z } = lab.bus.position;
    game.player.teleport(x + 1.9, 55.4, z);
    lab.run(30);
    return { far, passing, near: lab.press() };
  });
  expect(seen).toEqual({ far: 'foot', passing: 'foot', near: 'minibus' });
});
