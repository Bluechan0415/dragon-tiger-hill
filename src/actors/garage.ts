/** Owns every vehicle in the world, their shared wheels, and the moment ambient traffic becomes physical. */
import type { World } from '@dimforge/rapier3d-compat';
import { DynamicDrawUsage, Group, InstancedMesh, type Material, type Vector3 } from 'three/webgpu';

import { MOVING } from '../core/geometry-builder';
import { simplify } from '../core/lod';
import { buildFleet, type Kind, wheelGeometry } from './fleet';
import { type Controls, IDLE, Vehicle } from './vehicle';

const WHEELS = 260;
/** Vehicles have dissolved into the distance by here, in metres. Trams are bigger and keep to a timetable. */
export const CAR_REACH = 230;
export const TRAM_REACH = 420;
/** Wheels are too small to see sooner than the rest. */
const WHEEL_REACH = 130;

export class Garage {
  readonly group = new Group();
  readonly all: Vehicle[] = [];
  private readonly fleet: ReturnType<typeof buildFleet>;
  private readonly wheels: InstancedMesh;

  constructor(
    private readonly world: World,
    private readonly material: Material,
    lite: boolean,
  ) {
    this.fleet = buildFleet(lite);
    this.wheels = new InstancedMesh(simplify(wheelGeometry(), lite ? 0.3 : 0.5, 0.02), material, WHEELS);
    this.wheels.instanceMatrix.setUsage(DynamicDrawUsage);
    this.wheels.frustumCulled = false;
    this.wheels.castShadow = true;
    this.wheels.userData['reach'] = WHEEL_REACH;
    this.wheels.layers.enable(MOVING);
    this.group.add(this.wheels);
  }

  spawn(kind: Kind, x: number, y: number, z: number, heading: number, simulated: boolean): Vehicle {
    const v = new Vehicle(
      kind,
      this.fleet[kind],
      this.world,
      this.material,
      x,
      y + (simulated ? 0.12 : 0),
      z,
      heading,
      simulated,
    );
    v.mesh.userData['reach'] = kind === 'tram' ? TRAM_REACH : CAR_REACH;
    this.all.push(v);
    this.group.add(v.mesh);
    return v;
  }

  has(v: Vehicle) {
    return this.all.includes(v);
  }
  remove(v: Vehicle) {
    const i = this.all.indexOf(v);
    if (i < 0) return;
    this.all.splice(i, 1);
    v.dispose();
  }

  /** Physics-step update: `inputs` holds whoever is actively driving. */
  step(dt: number, wet: number, inputs: ReadonlyMap<Vehicle, Controls>) {
    for (const v of this.all) v.remember();
    for (const v of this.all) if (v.simulated) v.drive(inputs.get(v) ?? IDLE, wet, dt);
    // anything about to be struck by a simulated vehicle leaves its rails first, so impacts carry real mass
    for (const a of inputs.keys())
      for (const b of this.all) {
        if (b.simulated || b === a) continue;
        const reach = a.model.half[2] + b.model.half[2] + 0.4 + Math.abs(a.speed) * dt * 3;
        if (
          a.position.distanceToSquared(b.position) < reach * reach &&
          Math.abs(a.position.y - b.position.y) < 3 &&
          this.closing(a, b)
        )
          b.release();
      }
  }

  private closing(a: Vehicle, b: Vehicle) {
    const d = b.position.clone().sub(a.position);
    const local = d.applyQuaternion(b.rotation.clone().invert());
    return (
      Math.abs(local.x) < a.model.half[2] + b.model.half[0] &&
      Math.abs(local.z) < a.model.half[2] + b.model.half[2] + 0.3
    );
  }

  /**
   * `share` is how much of the usual viewing distance is left when the machine cannot keep up, and `part` how far to show
   * everything between the last two physics steps.
   */
  sync(dt: number, eye: Vector3, share = 1, part = 1) {
    let slot = 0;
    for (const v of this.all) {
      v.sync(dt, part);
      const away = v.position.distanceTo(eye);
      const from = away / share;
      // never nearer on a slow machine: the shape of a car is easy to see, and the processor gains nothing
      v.mesh.geometry = away > 40 ? v.model.far : v.model.geometry;
      v.mesh.visible = from < 420;
      if (from > WHEEL_REACH + 3) continue;
      if (slot + 4 <= WHEELS) slot = v.writeWheels(this.wheels, slot);
    }
    this.wheels.count = slot;
    this.wheels.instanceMatrix.needsUpdate = true;
  }
}
