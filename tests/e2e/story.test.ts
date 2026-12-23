import { expect, test } from './play';

test('chapter one plays from the café to the courtyard', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const facing = await page.evaluate(() => {
    const { director, player } = window.game;
    if (!director.target) return -1;
    const to = Math.atan2(director.target.x - player.position.x, director.target.z - player.position.z);
    return Math.cos(to - player.heading);
  });
  expect(facing, 'Kit should turn from Auntie Lin to the scooter').toBeGreaterThan(0.95);
  await play.draw('scooter');
  await page.evaluate(() => {
    const { director, player } = window.game;
    const scooter = director.props.get('scooter');
    if (!scooter) throw new Error('No scooter outside the café');
    player.board(scooter);
    director.signal({ type: 'entered', vehicle: 'scooter' });
  });
  await play.skipScenes();
  await page.evaluate(() => {
    const { target } = window.game.director;
    if (target) window.game.player.vehicle?.place(target.x, target.y + 0.6, target.z, 0);
  });
  await play.run(0.3);
  await page.evaluate(() => {
    const { director, player } = window.game;
    player.leave(() => false);
    if (director.target) player.teleport(director.target.x, director.target.y + 0.3, director.target.z);
  });
  await play.run(0.4);
  await play.skipScenes();
  expect(await play.run(0.1)).toMatchObject({ mission: 'm2', phase: 'playing' });
});

test('the white van drives away instead of parking itself on the kerb', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await play.chapter(1);
  await page.evaluate(() => {
    const { garage, player, director } = window.game;
    player.board(garage.spawn('taxi', 222, 42, -83, -Math.PI / 2, true));
    director.signal({ type: 'entered', vehicle: 'taxi' });
  });
  await play.skipScenes();
  const where = () => page.evaluate(() => window.game.director.quarry?.car.position.toArray() ?? [0, 0, 0]);
  const from = await where();
  await play.run(8);
  const to = await where();
  expect(Math.hypot(to[0] - from[0], to[2] - from[2])).toBeGreaterThan(45);
  await play.draw('van');
});

test('every vehicle climbs a kerb', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const reached = await page.evaluate(() => {
    const { garage, physics } = window.game;
    // Des Voeux Road West runs along z = -250 and its kerb is 9 metres to the south
    return (['taxi', 'coupe', 'scooter', 'minibus', 'van'] as const).map((kind) => {
      const car = garage.spawn(kind, 40, 5, -250, 0, true);
      for (let i = 0; i < 210; i++) {
        garage.step(1 / 60, 0, new Map([[car, { throttle: 1, steer: 0, handbrake: false }]]));
        physics.step();
        garage.sync(1 / 60, window.game.camera.position);
      }
      const { z } = car.position;
      garage.remove(car);
      return { kind, past: z > -238.5 };
    });
  });
  expect(reached.filter((r) => !r.past)).toEqual([]);
});

test('the finale offers its choice and reaches an ending', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await play.chapter(4);
  await page.evaluate(() => {
    const { director, player } = window.game;
    const car = director.props.get('coupe');
    if (!car) throw new Error('No car on the pier');
    player.board(car);
    director.signal({ type: 'entered', vehicle: 'coupe' });
  });
  await play.skipScenes();
  await page.evaluate(() => {
    const { target } = window.game.director;
    if (target) window.game.player.vehicle?.place(target.x + 3, target.y + 1.5, target.z + 3, 1.2);
  });
  await play.run(2);
  await play.skipScenes();
  await page.getByRole('button', { name: '還返畀座山' }).click();
  await play.skipScenes();
  await expect(page.getByRole('heading', { name: '龍虎歸山' })).toBeVisible();
  await play.draw('ending');
  await page.getByRole('button', { name: '繼續兜' }).click();
  expect(await play.run(0.2)).toMatchObject({ phase: 'playing', mission: null });
});

test('a typhoon chase stays inside the drawing budget', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await page.evaluate(() => {
    for (let i = 0; i < 6; i++) window.game.crime('ram');
  });
  await play.run(4);
  await play.draw('signal 9');
  const { calls, triangles } = await page.evaluate(() => {
    const { info } = window.game.gfx.renderer;
    info.autoReset = false;
    info.reset();
    window.game.gfx.render();
    return { calls: info.render.drawCalls, triangles: info.render.triangles };
  });
  test.info().annotations.push({ type: 'budget', description: `${calls} draw calls, ${triangles} triangles` });
  expect(calls).toBeGreaterThan(20);
  expect(calls).toBeLessThan(900);
  expect(triangles).toBeLessThan(6_000_000);
});

test('the forecourt is solid where it is paved, and cars can drive onto it', async ({ page, play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const { feet, end } = await page.evaluate(() => {
    const { game } = window;
    const stand = (x: number) => {
      game.player.teleport(x, 55.6, -38, 0);
      for (let i = 0; i < 30; i++) game.tick(1 / 30);
      return game.player.position.y;
    };
    const heights = [60, 98, 120, 130].map(stand);
    const car = game.garage.spawn('taxi', 146, 55.4, -36, -Math.PI / 2, true);
    for (let i = 0; i < 240; i++) {
      game.garage.step(1 / 60, 0, new Map([[car, { throttle: 0.7, steer: 0, handbrake: false }]]));
      game.physics.step();
      game.garage.sync(1 / 60, window.game.camera.position);
    }
    return { feet: heights, end: car.position.toArray() };
  });
  for (const y of feet) expect(Math.abs(y - 55.05)).toBeLessThan(0.08);
  expect(end[0]).toBeLessThan(128);
  expect(end[1]).toBeGreaterThan(54.9);
});
