import { init, World } from '@dimforge/rapier3d-compat';
import { MeshBasicNodeMaterial, PerspectiveCamera } from 'three/webgpu';
import { beforeAll, expect, it, vi } from 'vitest';

import { NET, onRoad } from '../../src/actors/vehicles/road-network';
import { Traffic } from '../../src/actors/vehicles/traffic';
import { VehicleRegistry } from '../../src/actors/vehicles/vehicle-registry';
import { simplifierReady } from '../../src/core/geometry/lod';
import { road } from '../../src/world/layout';

vi.mock('../../src/world/atmosphere/lightmap', () => ({ addLight: () => undefined }));
beforeAll(async () => {
  await Promise.all([init(), simplifierReady]);
});

it('stops a car at the Centre Street steps and only recycles it out of sight', () => {
  const world = new World({ x: 0, y: 0, z: 0 });
  const registry = new VehicleRegistry(world, new MeshBasicNodeMaterial(), true);
  const camera = new PerspectiveCamera();
  const traffic = new Traffic(registry, camera, 0);
  const last = road('THI').n - 1;
  const edge = NET.edges().find((e) => {
    const a = NET.getEdgeAttributes(e);
    return a.road === 'THI' && a.to === last;
  });
  if (!edge) throw new Error('Missing eastbound Third Street');
  const s = last - 6,
    lane = -2;
  const { x, y, z, tx, tz } = onRoad('THI', s, lane);
  const heading = Math.atan2(tx, tz);
  const car = registry.spawn('taxi', x, y, z, heading, false);
  traffic.drivers.push({ car, edge, s, dir: 1, lane, x, z, heading, v: 8, want: 9, tram: false, bell: 0 });
  camera.position.set(x - 115, y + 3, z - 44);
  camera.lookAt(car.position);
  for (let i = 0; i < 300; i++) {
    traffic.update(1 / 60, camera.position, null, 0);
    world.step();
    registry.sync(1 / 60, camera.position);
  }
  expect(registry.has(car)).toBe(true);
  expect(car.position.x).toBeGreaterThan(x + 5);
  expect(car.position.x).toBeLessThanOrEqual(road('THI').x[last]);
  expect(car.speed).toBeLessThan(0.1);
  camera.lookAt(x - 200, y, z - 44);
  traffic.update(1 / 60, camera.position, null, 0);
  expect(registry.has(car)).toBe(false);
  world.free();
});

it('keeps a tram in the world but clears its interior when it encloses the camera', () => {
  const world = new World({ x: 0, y: 0, z: 0 });
  const registry = new VehicleRegistry(world, new MeshBasicNodeMaterial(), true);
  const tram = registry.spawn('tram', 0, 4, 0, 0, false);
  const eye = tram.position.clone();
  eye.y += tram.model.centre;
  registry.sync(1 / 60, eye);
  expect(tram.mesh.visible).toBe(false);
  expect(registry.has(tram)).toBe(true);
  eye.x += 4;
  registry.sync(1 / 60, eye);
  expect(tram.mesh.visible).toBe(true);
  world.free();
});

it('goes round a minibus left standing in its lane', () => {
  const world = new World({ x: 0, y: 0, z: 0 });
  const registry = new VehicleRegistry(world, new MeshBasicNodeMaterial(), true);
  const camera = new PerspectiveCamera();
  const traffic = new Traffic(registry, camera, 0);
  traffic.drivers.length = 0;
  for (const tram of registry.all.slice()) registry.remove(tram);
  const edge = NET.edges().find((e) => {
    const a = NET.getEdgeAttributes(e);
    return a.road === 'QRW' && a.to - a.from > 40;
  });
  if (!edge) throw new Error('Missing a long stretch of Queen’s Road West');
  const { from } = NET.getEdgeAttributes(edge);
  const [s, lane] = [from + 2, -road('QRW').hw * 0.48];
  const { x, y, z, tx, tz } = onRoad('QRW', s, lane);
  const heading = Math.atan2(tx, tz);
  const car = registry.spawn('taxi', x, y, z, heading, false);
  traffic.drivers.push({ car, edge, s, dir: 1, lane, x, z, heading, v: 8, want: 9, tram: false, bell: 0 });
  const there = onRoad('QRW', s + 12, lane);
  const bus = registry.spawn('minibus', there.x, there.y, there.z, heading, false);
  camera.position.set(x, y + 3, z);
  camera.lookAt(bus.position);
  const along = () => (car.position.x - bus.position.x) * tx + (car.position.z - bus.position.z) * tz;
  let nearest = Infinity;
  for (let i = 0; i < 900 && along() < 8; i++) {
    traffic.update(1 / 60, camera.position, null, 0);
    world.step();
    registry.sync(1 / 60, camera.position);
    const across = Math.abs((car.position.x - bus.position.x) * tz - (car.position.z - bus.position.z) * tx);
    if (Math.abs(along()) < bus.model.half[2] + car.model.half[2]) nearest = Math.min(nearest, across);
  }
  expect(along()).toBeGreaterThanOrEqual(8);
  expect(nearest).toBeGreaterThan(bus.model.half[0] + car.model.half[0]);
  world.free();
});

it('stops driving a car that has been shot to pieces', () => {
  const world = new World({ x: 0, y: 0, z: 0 });
  const registry = new VehicleRegistry(world, new MeshBasicNodeMaterial(), true);
  const traffic = new Traffic(registry, new PerspectiveCamera(), 0);
  const car = registry.spawn('taxi', 0, 0, 0, 0, false);
  traffic.drivers.push({
    car,
    edge: '',
    s: 0,
    dir: 1,
    lane: 0,
    x: 0,
    z: 0,
    heading: 0,
    v: 8,
    want: 9,
    tram: false,
    bell: 0,
  });
  car.health = 0;
  traffic.update(1 / 60, car.position, null, 0);
  // simulated is what lets the game set it alight, and nobody drives it any more
  expect(car.simulated).toBe(true);
  expect(traffic.drivers.some((d) => d.car === car)).toBe(false);
  world.free();
});

/** A sedan on rails at the origin, and another, simulated, that has it in mind. Says whether the first left its rails. */
function approach(x: number, z: number, heading: number, speed: number) {
  const world = new World({ x: 0, y: 0, z: 0 });
  const registry = new VehicleRegistry(world, new MeshBasicNodeMaterial(), true);
  const parked = registry.spawn('sedan', 0, 0, 0, 0, false);
  const car = registry.spawn('sedan', x, 0, z, heading, true);
  car.body.setLinvel({ x: Math.sin(heading) * speed, y: 0, z: Math.cos(heading) * speed }, true);
  registry.sync(0, car.position);
  registry.step(1 / 60, 0, new Map([[car, { throttle: 0, steer: 0, handbrake: false }]]));
  const released = parked.simulated;
  world.free();
  return released;
}

it('leaves traffic on its rails while a car passes alongside without touching it', () => {
  expect(approach(2.8, 0, 0, 15)).toBe(false);
  expect(approach(2.8, 0, Math.PI, 15)).toBe(false);
});

it('turns traffic physical before a car reaches it, from behind or from the side', () => {
  expect(approach(0, -4.6, 0, 15)).toBe(true);
  expect(approach(-3.4, 0, Math.PI / 2, 8)).toBe(true);
  // sliding sideways into it
  const world = new World({ x: 0, y: 0, z: 0 });
  const registry = new VehicleRegistry(world, new MeshBasicNodeMaterial(), true);
  const parked = registry.spawn('sedan', 0, 0, 0, 0, false);
  const car = registry.spawn('sedan', -2.3, 0, 0, 0, true);
  car.body.setLinvel({ x: 10, y: 0, z: 0 }, true);
  registry.sync(0, car.position);
  registry.step(1 / 60, 0, new Map([[car, { throttle: 0, steer: 0, handbrake: false }]]));
  expect(parked.simulated).toBe(true);
  world.free();
});
