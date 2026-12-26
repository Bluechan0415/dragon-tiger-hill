/** A clinic pill keeps counting down and leaves the controls working while the player drives a taxi. */
import { road } from '../../src/world/layout';
import { expect, type Play, test } from './play';

const ready = async (page: Play['page'], play: Play) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'dragon-tiger-hill',
      JSON.stringify({
        state: { settings: { locale: 'en-HK', tier: 'medium' }, save: { version: 2, cash: 1000, chapter: 0 } },
        version: 0,
      }),
    );
  });
  await play.open();
  await page.getByRole('button', { name: 'Start' }).click();
  await play.run(0.3);
  await play.skipScenes();
};

const stats = (page: Play['page']) => page.evaluate(() => window.game.stats());
const tripClass = (page: Play['page']) =>
  page.evaluate(() => ({
    trip: window.game.gfx.renderer.domElement.classList.contains('trip'),
    animation: getComputedStyle(window.game.gfx.renderer.domElement).animationName,
  }));

/** A point in the lane on the clinic's side of Third Street, opposite its door, pointing along the street. */
const cabSpot = () => {
  const street = road('THI');
  let at = 0;
  for (let i = 1; i < street.n; i++) if (Math.abs(street.x[i] - 129.5) < Math.abs(street.x[at] - 129.5)) at = i;
  const lane = -street.hw * 0.48;
  return {
    x: street.x[at] - street.tz[at] * lane,
    y: street.y[at] + 0.2,
    z: street.z[at] + street.tx[at] * lane,
    heading: Math.atan2(street.tx[at], street.tz[at]),
  };
};

test('the trip keeps running while the player drives a taxi, and ends on time with the driver still aboard', async ({
  page,
  play,
}) => {
  await ready(page, play);
  await play.visit('clinic');
  await play.press('enter');
  const pill = page.getByRole('button', { name: /Ecstasy pill/u });
  await expect(pill).toBeVisible();
  await pill.click();
  expect(await page.evaluate(() => window.game.businesses.cash)).toBe(700);
  expect(await stats(page)).toMatchObject({ health: 100, high: 30 });
  await page.getByRole('button', { name: 'Leave' }).click();

  // One second on foot outside the clinic: the clock has started and the canvas is swaying.
  const walking = await play.run(1);
  expect(walking.high).toBeCloseTo(29, 1);
  expect(walking.trip).toBe(1);
  expect(await tripClass(page)).toEqual({ trip: true, animation: 'swim' });

  const spot = cabSpot();
  const driven = await page.evaluate(
    ([x, y, z, heading]) => {
      const { game } = window;
      const cab = game.vehicleRegistry.spawn('taxi', x, y, z, heading, true);
      game.board(cab);
      if (game.player.vehicle !== cab || game.player.driving !== cab) throw new Error('Not driving the taxi');
      const from = { x: cab.position.x, z: cab.position.z };
      const before = game.stats();
      let fastest = 0;
      let tick = 0;
      const read = game.input.read.bind(game.input);
      game.input.read = (riding, dt) => {
        const intent = read(riding, dt);
        // W held down for the first half second, then Space: the handbrake, to pull up again.
        intent.y = tick < 15 ? -1 : 0;
        intent.held.jump = tick >= 15;
        return intent;
      };
      try {
        // Two seconds of driving on the game clock.
        for (; tick < 60; tick++) {
          game.tick(1 / 30);
          fastest = Math.max(fastest, Math.abs(cab.speed));
        }
      } finally {
        game.input.read = read;
      }
      const after = game.stats();
      return {
        before,
        after,
        fastest,
        moved: Math.hypot(cab.position.x - from.x, cab.position.z - from.z),
        driver: game.player.vehicle === cab && game.player.driving === cab,
        kind: cab.kind,
      };
    },
    [spot.x, spot.y, spot.z, spot.heading] as const,
  );
  expect(driven.before.high).toBe(walking.high);
  expect(driven.before.high - driven.after.high).toBeCloseTo(2, 2);
  expect(driven.after.high).toBeCloseTo(walking.high - 2, 2);
  expect(driven.after.trip).toBe(1);
  expect(driven.after.phase).toBe('playing');
  // W moved the taxi and the handbrake stopped it again, both while the pill was still at full strength.
  expect(driven.fastest).toBeGreaterThan(1);
  expect(driven.moved).toBeGreaterThan(0.5);
  expect(driven.kind).toBe('taxi');
  expect(driven.driver).toBe(true);
  expect(await tripClass(page)).toEqual({ trip: true, animation: 'swim' });

  // The rest of the thirty seconds: the trip runs out with the driver still in the parked taxi.
  const ended = await page.evaluate(() => {
    const { game } = window;
    const cab = game.player.vehicle;
    if (!cab || cab.kind !== 'taxi') throw new Error('Lost the taxi before the trip wore off');
    const read = game.input.read.bind(game.input);
    game.input.read = (riding, dt) => {
      const intent = read(riding, dt);
      intent.held.jump = true;
      return intent;
    };
    try {
      for (let tick = 0; tick < 825; tick++) game.tick(1 / 30);
    } finally {
      game.input.read = read;
    }
    return {
      stats: game.stats(),
      driver: game.player.vehicle === cab && game.player.driving === cab,
      same: game.vehicleRegistry.has(cab),
    };
  });
  expect(ended.stats.high).toBe(0);
  expect(ended.stats.trip).toBe(0);
  expect(ended.stats.phase).toBe('playing');
  expect(ended.driver).toBe(true);
  expect(ended.same).toBe(true);
  await expect.poll(async () => (await tripClass(page)).trip).toBe(false);
  expect((await tripClass(page)).animation).not.toBe('swim');
});
