import { ColliderDesc, World } from '@dimforge/rapier3d-compat';
import { MeshBasicNodeMaterial, Scene, Vector3 } from 'three/webgpu';
import { beforeAll, expect, it, vi } from 'vitest';

import { Player } from '../../src/actors/people/player';
import { overlap } from '../../src/actors/vehicles/crossings';
import { onRoad } from '../../src/actors/vehicles/road-network';
import type { Vehicle } from '../../src/actors/vehicles/vehicle';
import { VehicleRegistry } from '../../src/actors/vehicles/vehicle-registry';
import { EVERYTHING, GROUP, groups } from '../../src/core/physics';
import { Ballistics } from '../../src/systems/combat/ballistics';
import { type Force, Police } from '../../src/systems/combat/police';
import { NavigationFacade } from '../../src/systems/navigation/navigation-facade';
import { prepareFleet } from './traffic-fleet';

vi.mock('../../src/world/atmosphere/lightmap', () => ({ addLight: () => undefined }));
beforeAll(prepareFleet);

const CALM: Force = { foot: 0, cars: 0, armed: false, skill: 0, grabs: true, search: 12, tips: Infinity };

/** The police in an empty world, with you at a place, on foot or in a vehicle. */
function beat(at: { x: number; y: number; z: number }) {
  const world = new World({ x: 0, y: 0, z: 0 });
  const material = new MeshBasicNodeMaterial();
  const registry = new VehicleRegistry(world, material, true);
  const navigation: NavigationFacade = Object.create(NavigationFacade.prototype);
  const police = new Police(
    new Scene(),
    world,
    registry,
    new Ballistics(world, registry),
    new Map(),
    navigation,
    null,
    material,
  );
  const player: Player = Object.assign(Object.create(Player.prototype), {
    position: new Vector3().copy(at),
    velocity: new Vector3(),
    made: Infinity,
    vehicle: null,
  });
  const patrol = (x: number, y: number, z: number, heading = 0) => {
    const car = registry.spawn('patrol', x, y, z, heading, true);
    const unit = { car, path: [], replan: 99, stuck: 0, sees: false, reverse: 0, guess: { x: 0, z: 0 } };
    police.units.push(unit);
    return unit;
  };
  const ride = (car: Vehicle) => {
    player.vehicle = car;
    player.position.copy(car.position);
  };
  return { world, registry, police, player, patrol, ride };
}

it('sends officers again for a new crime, though they had lost you', () => {
  const { police, player } = beat({ x: 0, y: 0, z: 0 });
  player.mode = 'foot';
  const chase = { ...CALM, foot: 3 };
  const sent = vi.fn<() => void>();
  police['addGuard'] = sent;
  for (let i = 0; i < 20; i++) police.update(0.5, player, chase, new Map());
  sent.mockClear();
  police.update(0.5, player, chase, new Map());
  expect(sent).not.toHaveBeenCalled();
  police.alert();
  police.update(0.5, player, chase, new Map());
  expect(sent).toHaveBeenCalledOnce();
});

it('needs a clear way to your vehicle before a patrol car can hold it', () => {
  const { world, registry, police, player, patrol, ride } = beat({ x: 0, y: 0, z: 0 });
  ride(registry.spawn('taxi', 4.4, 0, 0, 0, true));
  const unit = patrol(0, 0, 0);
  /** How near the police say they are, with the physics up to date. */
  const nearest = () => {
    world.step();
    police.nearest = Infinity;
    police['stepUnit'](unit, 1 / 60, player, true, new Map());
    return police.nearest;
  };
  expect(nearest()).toBeLessThan(1.9);
  const van = registry.spawn('van', 2.2, 0, 0, 0, false);
  expect(nearest()).toBe(Infinity);
  registry.remove(van);
  world.createCollider(
    ColliderDesc.cuboid(0.05, 1.2, 4).setTranslation(2.2, 0, 0).setCollisionGroups(groups(GROUP.prop, EVERYTHING)),
  );
  expect(nearest()).toBe(Infinity);
});

it('never puts a patrol car into a vehicle that is there already', () => {
  const at = onRoad('CRW', 300, 0);
  const { registry, police, player } = beat(at);
  for (let i = 0; i < 60; i++) police['addUnit'](player.position);
  const cars = registry.all.map(({ position: { x, y, z }, heading, model: { half } }) => ({ x, y, z, heading, half }));
  expect(cars.length).toBeGreaterThan(15);
  const crowded = cars.filter((a, i) => cars.slice(0, i).some((b) => overlap(a, a.half, b, b.half)));
  expect(crowded).toEqual([]);
});

it('leads a vehicle the way it is going, also in reverse', () => {
  const { registry, police, player, patrol, ride } = beat({ x: 0, y: 0, z: 0 });
  const car = registry.spawn('taxi', 0, 0, 30, 0, true);
  car.speed = -8;
  ride(car);
  const unit = patrol(0, 0, 0);
  for (let i = 0; i < 120; i++) police['stepUnit'](unit, 1 / 60, player, true, new Map());
  expect(unit.guess.z).toBeCloseTo(-8, 0);
});

it('takes no patrol car away while you are looking at it', () => {
  const { registry, police, player, patrol } = beat({ x: 0, y: 0, z: 0 });
  const { car } = patrol(0, 0, 70);
  police.watched = () => true;
  police.update(1 / 60, player, CALM, new Map());
  expect(registry.has(car)).toBe(true);
  police.watched = () => false;
  police.update(1 / 60, player, CALM, new Map());
  expect(registry.has(car)).toBe(false);
});

it('takes a while to replace the patrol cars that you outrun, one after another', () => {
  const { police, player, patrol } = beat({ x: 0, y: 0, z: 0 });
  const chase = { ...CALM, cars: 2 };
  for (const z of [200, 210]) patrol(0, 0, z);
  const seconds: number[] = [];
  let now = 0;
  police['addUnit'] = () => {
    seconds.push(Math.round(now));
    patrol(0, 0, 20);
  };
  for (; now < 20; now += 0.1) {
    // a new crime every moment, so nobody gives up the search
    police.alert();
    police.update(0.1, player, chase, new Map());
  }
  expect(seconds).toEqual([4, 8]);
});

it('takes a moment to turn up after the first crime, and then comes one at a time', () => {
  const { police, player, patrol } = beat({ x: 0, y: 0, z: 0 });
  player.mode = 'foot';
  const seconds: number[] = [];
  let now = 0;
  police['addGuard'] = () => undefined;
  police['addUnit'] = () => {
    seconds.push(Math.round(now * 10) / 10);
    patrol(0, 0, 20);
  };
  for (; now < 12; now += 0.1) {
    police.alert();
    police.update(0.1, player, { ...CALM, foot: 2, cars: 3 }, new Map());
  }
  expect(seconds).toHaveLength(3);
  expect(seconds[0]).toBeGreaterThanOrEqual(3);
  for (const [i, at] of seconds.slice(1).entries()) expect(at - seconds[i]).toBeGreaterThanOrEqual(1.5);
});

/** How long cars go on coming for somebody out of sight and off at 10 m/s, and how far along the last was sent to. */
const sent = (armed: boolean) => {
  const { police, player } = beat({ x: 0, y: 0, z: 0 });
  const from: number[] = [];
  police['addGuard'] = () => undefined;
  police['addUnit'] = (_, seen) => {
    from.push(Math.round(seen?.x ?? NaN));
  };
  player.mode = 'foot';
  for (let i = 0; i < 300; i++) {
    player.position.x += 1;
    police.update(0.1, player, { ...CALM, foot: 1, cars: 1, armed, search: 16 }, new Map());
  }
  return { last: Math.max(...from), seconds: from.length * 0.4 };
};

it('sends a second wave to where you were last seen, but only once guns are drawn', () => {
  const [calm, wanted] = [sent(false), sent(true)];
  expect(calm.seconds).toBeLessThan(5);
  expect(wanted.seconds).toBeGreaterThan(12);
  // three seconds on their way, four of radio, and no idea after that
  expect(wanted.last).toBeLessThan(75);
});

/** How far they think you got, 200 m on, after losing you in the street or where nobody passes. */
const told = (outside: boolean) => {
  const { police, player } = beat({ x: 0, y: 0, z: 0 });
  police['addGuard'] = police['addUnit'] = () => undefined;
  police['outside'] = () => outside;
  player.mode = 'foot';
  const force = { ...CALM, foot: 1, cars: 1, armed: true, search: 40, tips: 10 };
  for (let i = 0; i < 200; i++) {
    player.position.x += 1;
    police.update(0.1, player, force, new Map());
  }
  return police['known'].x;
};

it('hears from people in the street where you went, but not from a closed courtyard', () => {
  // on their way for three seconds, four of radio, and one report ten seconds later
  expect(told(false)).toBeLessThan(75);
  expect(told(true)).toBeGreaterThan(150);
});
