/** Pursuit. Guards run you down on foot; patrol cars route over the street graph and close in by sight. */
import type { World } from '@dimforge/rapier3d-compat';
import type { Scene, Vector3 } from 'three/webgpu';

import type { Garage } from '../actors/garage';
import { type Look, Person } from '../actors/people';
import type { Player } from '../actors/player';
import { NET, onRoad } from '../actors/roadnet';
import type { Controls, Vehicle } from '../actors/vehicle';
import { castWorld } from '../core/physics';
import { rng } from '../core/rng';
import { clamp, damp, wrapPi } from '../logic/math';
import { nearestNode, route, type Stretch } from '../logic/network';
import { groundY, STEP } from '../world/layout';

interface Guard {
  person: Person;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  sees: boolean;
  away: number;
}
interface Unit {
  car: Vehicle;
  path: Stretch[];
  replan: number;
  stuck: number;
  sees: boolean;
  reverse: number;
}

export class Police {
  readonly guards: Guard[] = [];
  readonly units: Unit[] = [];
  /** Closest officer on foot or parked alongside, metres. */
  nearest = Infinity;
  private readonly r = rng(999);
  private timer = 0;

  constructor(
    private readonly scene: Scene,
    private readonly world: World,
    private readonly garage: Garage,
    private readonly looks: ReadonlyMap<string, Look>,
  ) {}

  private sight(x: number, y: number, z: number, p: Vector3, range: number) {
    const [dx, dy, dz] = [p.x - x, p.y + 1 - y, p.z - z];
    const d = Math.hypot(dx, dy, dz);
    if (d > range) return false;
    if (d < 3) return true;
    const hit = castWorld(this.world, { x, y, z }, { x: dx / d, y: dy / d, z: dz / d }, d - 0.8);
    return hit === null;
  }

  private addGuard(p: Vector3) {
    const a = this.r.range(0, 6.28);
    const d = this.r.range(24, 40);
    const [x, z] = [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d];
    const y = groundY(x, z);
    const look = this.looks.get(this.r.pick(['guard1', 'guard2']));
    if (!look || Math.abs(y - p.y) > 5) return;
    const person = new Person(look);
    this.scene.add(person.root);
    this.guards.push({ person, x, y, z, heading: a, speed: 0, sees: false, away: 0 });
  }
  private addUnit(p: Vector3) {
    const edge = this.r.pick(NET.edges());
    const e = NET.getEdgeAttributes(edge);
    if (e.road === 'HAT' || e.road === 'EGD') return;
    const s = this.r.range(e.from, e.to);
    const q = onRoad(e.road, s, 0);
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < 70 || d > 190) return;
    const dir = e.to > e.from ? 1 : -1;
    const car = this.garage.spawn('patrol', q.x, q.y, q.z, Math.atan2(q.tx * dir, q.tz * dir), true);
    car.occupied = true;
    this.units.push({ car, path: [], replan: 0, stuck: 0, sees: false, reverse: 0 });
  }

  /** @returns whether anyone currently has eyes on the player */
  update(dt: number, player: Player, force: { foot: number; cars: number }, inputs: Map<Vehicle, Controls>): boolean {
    this.timer -= dt;
    if (this.timer < 0) {
      this.timer = 0.4;
      if (this.guards.length < force.foot && player.mode !== 'glide') this.addGuard(player.position);
      if (this.units.length < force.cars) this.addUnit(player.position);
    }
    this.nearest = Infinity;
    const seen = [
      ...this.guards.map((g) => this.stepGuard(g, dt, player, force.foot > 0)),
      ...this.units.map((u) => this.stepUnit(u, dt, player, force.cars > 0, inputs)),
    ].some(Boolean);
    this.cull(player.position, force);
    return seen;
  }

  private stepGuard(g: Guard, dt: number, player: Player, active: boolean) {
    const p = player.position;
    const [dx, dz] = [p.x - g.x, p.z - g.z];
    const d = Math.hypot(dx, dz);
    g.sees = active && this.sight(g.x, g.y + 1.6, g.z, p, 42);
    g.away = g.sees ? 0 : g.away + dt;
    const want = !active || g.away > 9 ? 1.4 : d > 1.5 ? 5.9 : 0;
    g.speed = damp(g.speed, want, 5, dt);
    const aim = active ? Math.atan2(dx, dz) : g.heading;
    g.heading += wrapPi(aim - g.heading) * Math.min(1, dt * 6);
    const [sx, sz] = [Math.sin(g.heading), Math.cos(g.heading)];
    const wall = castWorld(this.world, { x: g.x, y: g.y + 0.9, z: g.z }, { x: sx, y: 0, z: sz }, 1);
    const turn = wall === null ? 0 : 1.2;
    const move = g.speed * dt * (wall !== null && wall < 0.5 ? 0 : 1);
    g.heading += turn * dt * 3;
    g.x += sx * move;
    g.z += sz * move;
    const drop = castWorld(this.world, { x: g.x, y: g.y + 1.4, z: g.z }, { x: 0, y: -1, z: 0 }, 6);
    g.y = damp(g.y, drop === null ? groundY(g.x, g.z) : g.y + 1.4 - drop, 14, dt);
    g.person.root.position.set(g.x, g.y, g.z);
    g.person.root.rotation.y = g.heading;
    g.person.move(g.speed);
    g.person.update(dt);
    if (active && Math.abs(g.y - p.y) < 2.4) this.nearest = Math.min(this.nearest, d);
    return g.sees;
  }

  private stepUnit(u: Unit, dt: number, player: Player, active: boolean, inputs: Map<Vehicle, Controls>) {
    const { car } = u;
    const p = player.position;
    const d = Math.hypot(p.x - car.position.x, p.z - car.position.z);
    u.sees = active && this.sight(car.position.x, car.position.y + 1.9, car.position.z, p, 75);
    u.replan -= dt;
    if (u.replan < 0) {
      u.replan = 2.2;
      const [a, b] = [nearestNode(NET, car.position.x, car.position.z), nearestNode(NET, p.x, p.z)];
      u.path = a && b && a !== b ? route(NET, a, b) : [];
    }
    let [tx, tz] = [
      p.x + (player.vehicle?.forward.x ?? 0) * player.speed * 0.35,
      p.z + (player.vehicle?.forward.z ?? 0) * player.speed * 0.35,
    ];
    if (!(u.sees && d < 48) && u.path.length) {
      // follow the planned streets, always aiming a little ahead of the nearest point on them
      const ahead = this.ahead(car.position, u.path);
      if (ahead) [tx, tz] = ahead;
    }
    const aim = wrapPi(Math.atan2(tx - car.position.x, tz - car.position.z) - car.heading);
    const steer = clamp(aim * 1.7, -1, 1);
    const fast = Math.abs(aim) > 0.7 ? 7 : u.sees && d < 14 ? Math.max(4, player.speed + 3) : 22;
    let throttle = active ? clamp((fast - car.speed) * 0.35, -1, 1) : 0;
    u.stuck = active && Math.abs(car.speed) < 0.8 && d > 7 ? u.stuck + dt : 0;
    if (u.stuck > 1.6) {
      u.reverse = 1.3;
      u.stuck = 0;
    }
    u.reverse -= dt;
    if (u.reverse > 0) throttle = -1;
    inputs.set(car, {
      throttle,
      steer: u.reverse > 0 ? -steer : steer,
      handbrake: Math.abs(aim) > 1.1 && car.speed > 9,
    });
    if (active && Math.abs(car.position.y - p.y) < 3) this.nearest = Math.min(this.nearest, Math.max(0, d - 2.6));
    return u.sees;
  }
  private ahead(at: Vector3, path: readonly Stretch[]): [number, number] | null {
    let best: [number, number] | null = null;
    let near = Infinity;
    for (const s of path.slice(0, 3)) {
      const dir = s.to > s.from ? 1 : -1;
      for (let i = s.from; (s.to - i) * dir >= 0; i += dir * 3) {
        const q = onRoad(s.road, i, 0);
        const d = Math.hypot(q.x - at.x, q.z - at.z);
        if (d < near) {
          near = d;
          const t = onRoad(s.road, i + (dir * 11) / STEP, -dir * 1.6);
          best = [t.x, t.z];
        }
      }
    }
    return best;
  }

  private cull(p: Vector3, force: { foot: number; cars: number }) {
    for (let i = this.guards.length - 1; i >= 0; i--) {
      const g = this.guards[i];
      const d = Math.hypot(g.x - p.x, g.z - p.z);
      if (d > 85 || (this.guards.length > force.foot && d > 30)) {
        g.person.dispose();
        this.guards.splice(i, 1);
      }
    }
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      const d = u.car.position.distanceTo(p);
      if (d > 260 || u.car.health <= 0 || u.car.position.y < -4 || (this.units.length > force.cars && d > 60)) {
        this.garage.remove(u.car);
        this.units.splice(i, 1);
      }
    }
  }
  clear() {
    for (const g of this.guards) g.person.dispose();
    for (const u of this.units) this.garage.remove(u.car);
    this.guards.length = this.units.length = 0;
  }
}
