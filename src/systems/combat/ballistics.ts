/** What a bullet meets on its way. The player, the crew and the police all ask here, so cover works alike for everyone. */
import type { World } from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three/webgpu';

import type { Person } from '../../actors/people/person';
import type { Vehicle } from '../../actors/vehicles/vehicle';
import type { VehicleRegistry } from '../../actors/vehicles/vehicle-registry';
import { castWorld } from '../../core/physics';
import type { Rng } from '../../core/rng';
import { type Gun, GUNS, stray, threat } from '../../logic/arms';

/** Whoever is being shot at. */
export interface Mark {
  position: Vector3;
  speed: number;
  alive: boolean;
  /** What they are riding, which does not shelter them. */
  vehicle: Vehicle | null;
}
export interface Shot {
  from: Vector3;
  to: Vector3;
  hit: boolean;
  gun: Gun;
}
/** Heights of the head, the chest and the knees, any of which can stick out from behind cover. */
const PARTS = [1.6, 1.1, 0.45];

export class Ballistics {
  constructor(
    private readonly world: World,
    private readonly vehicleRegistry: VehicleRegistry,
  ) {}

  /** The first wall, slope or vehicle along a line, or null. `own` is a vehicle to look past. */
  obstacle(from: Vector3, dir: Vector3, range: number, own: Vehicle | null) {
    const wall = castWorld(this.world, from, dir, range);
    let best: { distance: number; car: Vehicle | null } | null = wall === null ? null : { distance: wall, car: null };
    for (const v of this.vehicleRegistry.all) {
      const near = best?.distance ?? range;
      if (v === own || v.position.distanceTo(from) > near + 7) continue;
      const d = v.pierce(from, dir);
      if (d !== null && d < near) best = { distance: d, car: v };
    }
    return best;
  }
  /** The height of the ground under a point, looking past any vehicle there. */
  floor(at: Vector3) {
    const from = { x: at.x, y: at.y + 0.5, z: at.z };
    const d = castWorld(this.world, from, { x: 0, y: -1, z: 0 }, 8);
    return d === null ? at.y : from.y - d;
  }
  clear(from: Vector3, to: Vector3, short: number, own: Vehicle | null) {
    const dir = to.clone().sub(from);
    const d = dir.length();
    return d <= short || this.obstacle(from, dir.divideScalar(d), d - short, own) === null;
  }
  /** Whether the scenery leaves a blast or a fire a way to a body. Vehicles are no shelter from either. */
  open(from: Vector3, to: Vector3) {
    const dir = to.clone().sub(from);
    const d = dir.length();
    return d < 0.1 || castWorld(this.world, from, dir.divideScalar(d), d) === null;
  }
  /** The parts of someone that can be hit from a point. */
  showing(from: Vector3, { position, vehicle }: Mark): Vector3[] {
    return PARTS.map((h) => position.clone().setY(position.y + h)).filter((p) => this.clear(from, p, 0.25, vehicle));
  }
  /** One shot at someone, ending where it lands, or null if the muzzle has no clear line to any part of them. */
  fire(by: Person, mark: Mark, how: { gun: Gun; seconds: number; skill: number }, r: Rng): Shot | null {
    const from = by.muzzle(new Vector3());
    // a barrel poked through a wall is not a way through it
    if (!this.clear(by.root.position.clone().setY(from.y), from, 0, null)) return null;
    const parts = this.showing(from, mark);
    if (!parts.length) return null;
    const { gun, seconds, skill } = how;
    const [distance, exposed] = [from.distanceTo(mark.position), parts.length / PARTS.length];
    const hit = r.chance(threat({ distance, speed: mark.speed, seconds, skill, exposed }));
    const to = r.pick(parts);
    if (!hit) {
      // a miss still has to go somewhere, so it carries on past your shoulder to whatever is behind
      const past = stray(from, to, r.range(0.5, 1.5) * (r.chance(0.5) ? 1 : -1), r.range(-0.4, 0.7));
      const dir = to.copy(past).sub(from).normalize();
      const { range } = GUNS[gun];
      const end = this.obstacle(from, dir, range, null)?.distance ?? range;
      return { from, to: from.clone().addScaledVector(dir, end), hit, gun };
    }
    return { from, to, hit, gun };
  }
}
