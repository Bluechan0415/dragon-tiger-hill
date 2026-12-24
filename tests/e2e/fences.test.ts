import { expect, test } from './play';

test('a roadside railing bends when nudged, breaks one section at speed and is stood up again out of sight', async ({
  page,
  play,
}) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  await play.chapter(5);
  const seen = await page.evaluate(() => {
    const { game } = window;
    const { physics, player, vehicleRegistry, input } = game;
    const run = (n: number) => {
      for (let i = 0; i < n; i++) game.tick(1 / 60);
    };
    // sections are boxes two metres long that only bodies feel
    const rails: { at: { x: number; y: number; z: number }; along: number[]; on: () => boolean }[] = [];
    physics.forEachCollider((c) => {
      const half = c.halfExtents?.();
      if (!half || c.collisionGroups() >>> 16 !== 8 || Math.abs(half.x - 1) > 0.03 || Math.abs(half.y - 1.3) > 0.03)
        return;
      const { y: s, w } = c.rotation();
      const ry = 2 * Math.atan2(s, w);
      rails.push({ at: c.translation(), along: [Math.cos(ry), -Math.sin(ry)], on: () => c.isEnabled() });
    });
    const next = (r: (typeof rails)[number], way: number) =>
      rails.find(
        (o) =>
          Math.hypot(o.at.x - r.at.x - r.along[0] * way * 2, o.at.z - r.at.z - r.along[1] * way * 2) < 0.3 && o !== r,
      );
    // one in the middle of a straight run along Queen's Road West
    const one = rails.find((r) => Math.abs(r.at.z + 199) < 12 && next(r, 1) && next(r, -1));
    if (!one) throw new Error('no run of railing');
    const [left, right] = [next(one, 1), next(one, -1)];
    const { x, y, z } = one.at;
    const ground = y - 0.9;
    const level = (dx: number, dz: number) =>
      60 - (window.cast(physics, { x: x + dx, y: ground + 60, z: z + dz }, { x: 0, y: -1, z: 0 }, 80) ?? 0);
    // the road is the side a kerb's height down
    let [nx, nz] = [-one.along[1], one.along[0]];
    if (level(nx, nz) < level(-nx, -nz)) [nx, nz] = [-nx, -nz];
    // (nx, nz) now points to the pavement
    const heading = Math.atan2(nx, nz);
    player.teleport(x - nx * 12, ground + 0.4, z - nz * 12);
    const car = vehicleRegistry.spawn('taxi', x - nx * 4, ground + 0.4, z - nz * 4, heading, true);
    const ram = (speed: number) => {
      car.place(x - nx * 4, ground + 0.4, z - nz * 4, heading);
      run(60);
      car.body.setLinvel({ x: nx * speed, y: 0, z: nz * speed }, true);
      run(45);
    };
    ram(2.5);
    const parked = one.on();
    ram(10);
    const nudged = one.on();
    const health = car.health;
    ram(24);
    const rammed = { one: one.on(), left: left?.on(), right: right?.on() };
    const hurt = health - car.health;
    vehicleRegistry.remove(car);

    // on foot, from the road through the gap
    const read = input.read.bind(input);
    let walk = false;
    input.read = (riding) => {
      const intent = read(riding);
      intent.y = walk ? -1 : 0;
      return intent;
    };
    player.teleport(x - nx * 2, ground + 0.4, z - nz * 2, heading);
    game.rig.snap(player.position, heading);
    walk = true;
    let far = -2;
    for (let i = 0; i < 120; i++) {
      run(1);
      far = Math.max(far, (player.position.x - x) * nx + (player.position.z - z) * nz);
    }
    walk = false;

    player.teleport(x - nx * 120, ground + 30, z - nz * 120);
    run(2);
    return { parked, nudged, rammed, hurt, far, back: one.on() };
  });
  expect(seen.parked).toBe(true);
  expect(seen.nudged).toBe(true);
  expect(seen.rammed).toEqual({ one: false, left: true, right: true });
  expect(seen.hurt).toBeGreaterThan(5);
  expect(seen.far).toBeGreaterThan(0.6);
  expect(seen.back).toBe(true);
});
