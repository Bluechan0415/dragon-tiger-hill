import { expect, test } from './play';

test('a litter bin flies when kicked, run over or shot, and stands again once you have gone', async ({ play }) => {
  await play.open();
  await play.start();
  await play.skipScenes();
  const seen = await play.page.evaluate(() => {
    const { game } = window;
    const { player, vehicleRegistry, traffic, effects, physics } = game;
    traffic.update = () => undefined;
    const ticks = (n: number) => {
      for (let i = 0; i < n; i++) game.tick(1 / 30);
    };
    // the bins, as the physics world knows them
    const bins: { x: number; y: number; z: number }[] = [];
    physics.forEachCollider((c) => {
      const { x, y, z } = c.translation();
      if (Math.abs(c.radius() - 0.29) < 0.001 && Math.abs(c.halfHeight() - 0.51) < 0.001) bins.push({ x, y, z });
    });
    const loose = () => {
      const out: number[] = [];
      physics.forEachRigidBody((b) => {
        if (!b.isDynamic() || Math.abs(b.mass() - 8) > 0.1) return;
        const p = b.translation();
        out.push(Math.min(...bins.map((q) => Math.hypot(p.x - q.x, p.z - q.z))));
      });
      return out;
    };
    // Opposite pavements on a new block can be consecutive in the collider
    // list. Keep each impact clear of the previous bin's 80 m reset radius.
    const targets: typeof bins = [];
    for (const bin of bins) {
      if (targets.every((p) => Math.hypot(p.x - bin.x, p.z - bin.z) > 110)) targets.push(bin);
      if (targets.length === 3) break;
    }
    if (targets.length !== 3) throw new Error('Need three widely separated bins');
    const beside = (i: number, back: number) => {
      const { x, y, z } = targets[i];
      player.teleport(x - back, y - 0.45, z, Math.PI / 2);
      game.rig.snap(player.position, Math.PI / 2);
      ticks(20);
    };
    beside(0, 0.7);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', bubbles: true }));
    ticks(1);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyQ', bubbles: true }));
    ticks(30);
    const kicked = loose();

    beside(1, 12);
    const { x, y, z } = targets[1];
    const car = vehicleRegistry.spawn('coupe', x - 3.5, y, z, Math.PI / 2, true);
    car.body.setLinvel({ x: 14, y: 0, z: 0 }, true);
    player.board(car);
    // straight away, before there is time to meet anything else
    ticks(6);
    const [rammed, speed] = [loose().length, car.speed];
    const old = player.leave(() => false);
    if (old) vehicleRegistry.remove(old);

    beside(2, 4);
    const at = player.position.clone().set(targets[2].x, targets[2].y, targets[2].z);
    effects.shot(at.clone().setX(at.x - 3), at.clone().setX(at.x + 3));
    ticks(20);
    const shot = loose().length;

    player.teleport(player.position.x + 300, player.position.y + 2, player.position.z, 0);
    ticks(5);
    return { many: bins.length, kicked, rammed, speed, shot, after: loose().length };
  });
  expect(seen.many).toBeGreaterThan(3);
  expect(seen.kicked).toHaveLength(1);
  expect(seen.kicked[0]).toBeGreaterThan(0.5);
  // the bins are far apart, so the last one has stood up again by the time you reach the next
  expect(seen.rammed).toBe(1);
  expect(seen.speed).toBeGreaterThan(8);
  expect(seen.shot).toBe(1);
  expect(seen.after).toBe(0);
});
