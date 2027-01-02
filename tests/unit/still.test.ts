import { ColliderDesc, init, World } from '@dimforge/rapier3d-compat';
import { Group, Material } from 'three/webgpu';
import { beforeAll, expect, it, vi } from 'vitest';

import { Player } from '../../src/actors/people/player';
import { EVERYTHING, GROUP, groups } from '../../src/core/physics';
import type { Intent } from '../../src/systems/input/input-adapter';

vi.mock('../../src/actors/people/person', () => ({
  Person: class {
    root = new Group();
    play = () => undefined;
  },
}));

beforeAll(init);

const idle: Intent = Object.assign(Object.create(null), { x: 0, y: 0, held: {}, pressed: {} });

/** How far someone at x goes sideways in so many seconds without touching a key, on a roof that ends at x = 0. */
function wait(x: number, seconds: number, tilt = 0) {
  const world = new World({ x: 0, y: -16, z: 0 });
  const roof = ColliderDesc.cuboid(10, 0.5, 10)
    .setTranslation(-10, 9.5, 0)
    .setRotation({ x: 0, y: 0, z: Math.sin(tilt / 2), w: Math.cos(tilt / 2) });
  world.createCollider(roof.setCollisionGroups(groups(GROUP.world, EVERYTHING)));
  world.step();
  const player = new Player(world, Object.create(null), new Material());
  player.teleport(x, tilt ? 14 : 10, 0);
  const step = (n: number) => {
    for (let i = 0; i < n; i++) player.step(1 / 60, idle, 0, { windX: 0, windZ: 0, storm: 1, lift: 0 });
    player.settle(1);
    return player.position.clone();
  };
  const from = step(60);
  const to = step(seconds * 60);
  world.free();
  return { aside: Math.abs(to.x - from.x), drop: from.y - to.y };
}

it.each([-1, 0.08, 0.15, 0.2])('stays where you stand, %s m past the edge of a roof', (x) => {
  const { aside, drop } = wait(x, 30);
  expect(aside).toBeLessThan(0.01);
  expect(drop).toBeLessThan(0.01);
});

it('still slides down what is too steep to stand on', () => {
  expect(wait(-10, 1, 1.1).aside).toBeGreaterThan(0.5);
});
