import { ColliderDesc, init, World } from '@dimforge/rapier3d-compat';
import { BufferGeometry, MeshBasicNodeMaterial } from 'three/webgpu';
import { beforeAll, describe, expect, it } from 'vitest';

import { Vehicle } from '../../src/actors/vehicles/vehicle';
import { EVERYTHING, GROUP, groups } from '../../src/core/physics';

const STEP = 1 / 60;
const geometry = new BufferGeometry();
const SCOOTER: ConstructorParameters<typeof Vehicle>[1] = {
  geometry,
  far: geometry,
  name: '',
  zh: '',
  seat: [0, 0, 0],
  tyres: 'road' as const,
  wheels: [
    { x: 0, y: 0.27, z: 0.74, r: 0.27, w: 0.12 },
    { x: 0, y: 0.27, z: -0.62, r: 0.27, w: 0.12 },
  ],
  half: [0.3, 0.34, 0.95],
  centre: 0.62,
  mass: 260,
  power: 2000,
  top: 29,
  grip: 2.4,
};

/** Holds a speed on endless flat ground with the bars hard over, and reports the circle it really rides. */
function circle(speed: number) {
  const world = new World({ x: 0, y: -9.81, z: 0 });
  world.timestep = STEP;
  world.createCollider(
    ColliderDesc.cuboid(500, 1, 500).setTranslation(0, -1, 0).setCollisionGroups(groups(GROUP.world, EVERYTHING)),
  );
  const v = new Vehicle('scooter', SCOOTER, world, new MeshBasicNodeMaterial(), 0, 0.1, 0, 0, true);
  const ride = (steer: number, seconds: number) => {
    let turned = 0;
    let upright = 1;
    for (let t = 0; t < seconds; t += STEP) {
      const before = v.heading;
      v.drive({ throttle: v.speed < speed ? 1 : 0, steer, handbrake: false }, 0, STEP);
      world.step();
      v.remember();
      v.sync();
      const by = v.heading - before;
      turned += Math.abs(Math.atan2(Math.sin(by), Math.cos(by)));
      const { x, z } = v.body.rotation();
      upright = Math.min(upright, 1 - 2 * (x * x + z * z));
    }
    return { rate: turned / seconds, tilt: Math.acos(upright) };
  };
  ride(0, 1);
  v.body.setLinvel({ x: 0, y: 0, z: speed }, true);
  ride(1, 1);
  const { rate, tilt } = ride(1, 1);
  return { radius: v.speed / rate, tilt };
}

describe('riding a scooter', () => {
  beforeAll(() => init());
  it.each([
    [8, 4],
    [12, 8.5],
    [20, 21.5],
  ])('at %i m/s it turns within %f metres without falling over', (speed, most) => {
    const { radius, tilt } = circle(speed);
    expect(radius).toBeLessThan(most);
    expect(radius).toBeGreaterThan(most / 2);
    expect(tilt).toBeLessThan(0.85);
  });
});
