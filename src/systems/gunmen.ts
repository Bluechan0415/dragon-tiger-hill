/** Armed members of Sung's crew. They spread out, trade fire, back into cover to reload, and press in when you hide. */
import type { World } from '@dimforge/rapier3d-compat';
import type { CrowdAgent } from 'recast-navigation';
import { type Material, type Scene, Vector3 } from 'three/webgpu';

import type { Firearm } from '../actors/firearm';
import { type Look, Person } from '../actors/people';
import { castWorld } from '../core/physics';
import { rng } from '../core/rng';
import { type Gun, GUNS, threat } from '../logic/arms';
import { damp, wrapPi } from '../logic/math';
import type { Navigation, Spot } from './navigation';

export interface Gunman {
  person: Person;
  agent: CrowdAgent;
  gun: Gun;
  health: number;
  most: number;
  heading: number;
  /** Seconds you have been in plain sight. */
  seen: number;
  /** Seconds until the next shot. */
  wait: number;
  /** Shots left in this burst. */
  burst: number;
  plan: 'press' | 'hide' | 'hold';
  /** Seconds until the plan is looked at again. */
  think: number;
  /** Seconds since going down, or -1 while still on their feet. */
  down: number;
  looted: boolean;
  boss: boolean;
  /** Crouching behind something, which makes a smaller target. */
  low: boolean;
}
export interface Mark {
  position: Vector3;
  speed: number;
  alive: boolean;
}
export interface Shot {
  from: Vector3;
  to: Vector3;
  hit: boolean;
  gun: Gun;
}
const THUGS = ['p2', 'p4', 'p6', 'p8'];
const EYES = 1.55;

export class Gunmen {
  readonly list: Gunman[] = [];
  onShot: (s: Shot) => void = () => undefined;
  private readonly r = rng(66);

  constructor(
    private readonly scene: Scene,
    private readonly world: World,
    private readonly looks: ReadonlyMap<string, Look>,
    private readonly nav: Navigation,
    private readonly guns: ReadonlyMap<Gun, Firearm>,
    private readonly material: Material,
  ) {}

  get standing() {
    return this.list.filter((g) => g.down < 0);
  }

  /** Posts a crew around a place. The boss, if there is one, brings a better gun and takes far more stopping. */
  post(at: Spot, count: number, radius: number, armed: readonly Gun[], boss: boolean) {
    for (let i = 0; i < count; i++) {
      const lead = boss && i === 0;
      const look = this.looks.get(lead ? 'sung' : THUGS[i % THUGS.length]);
      const spot = this.nav.wander(at, radius) ?? this.nav.rescue(at);
      const agent = look && spot ? this.nav.enter(spot, 3.4, 0.36) : null;
      if (!look || !agent) continue;
      const person = new Person(lead ? look : (this.looks.get(`${THUGS[i % THUGS.length]}-crew`) ?? look));
      const gun = lead ? 'rifle' : armed[i % armed.length];
      person.hold(this.guns.get(gun) ?? null, this.material);
      const { x, y, z } = agent.position();
      person.root.position.set(x, y, z);
      this.scene.add(person.root);
      const health = lead ? 420 : 100;
      this.list.push({
        person,
        agent,
        gun,
        health,
        most: health,
        heading: this.r.range(0, 6.28),
        seen: 0,
        wait: this.r.range(0.8, 2),
        burst: 0,
        plan: 'hold',
        think: this.r.range(0, 1),
        down: -1,
        looted: false,
        boss: lead,
        low: false,
      });
    }
  }
  /** @returns whether this was the shot that put them down */
  wound(g: Gunman, amount: number): boolean {
    if (g.down >= 0) return false;
    g.health -= amount;
    g.think = Math.min(g.think, 0.2);
    if (g.health > 0) return false;
    g.down = 0;
    g.person.aim = 0;
    g.person.play(this.r.chance(0.5) ? 'fallA' : 'fallB', 1, 0.08);
    this.nav.leave(g.agent);
    return true;
  }
  clear() {
    for (const g of this.list) {
      if (g.down < 0) this.nav.leave(g.agent);
      g.person.dispose();
    }
    this.list.length = 0;
  }

  private sees(g: Gunman, mark: Mark) {
    const { x, y, z } = g.person.root.position;
    const eye = { x, y: y + EYES, z };
    const [dx, dy, dz] = [mark.position.x - x, mark.position.y + 1.1 - eye.y, mark.position.z - z];
    const d = Math.hypot(dx, dy, dz);
    if (d > 75) return false;
    return d < 1 || castWorld(this.world, eye, { x: dx / d, y: dy / d, z: dz / d }, d - 0.4) === null;
  }
  /** Tries a handful of nearby spots and keeps the one that suits the plan best. */
  private reposition(g: Gunman, mark: Mark) {
    const p = g.agent.position();
    let best: Spot | null = null;
    let top = -Infinity;
    for (let i = 0; i < 7; i++) {
      const q = this.nav.wander(p, g.plan === 'press' ? 11 : 8);
      if (!q) continue;
      const [dx, dy, dz] = [mark.position.x - q.x, mark.position.y + 1.1 - (q.y + 1.2), mark.position.z - q.z];
      const d = Math.hypot(dx, dy, dz) || 1;
      const open = castWorld(
        this.world,
        { x: q.x, y: q.y + 1.2, z: q.z },
        { x: dx / d, y: dy / d, z: dz / d },
        d - 0.4,
      );
      const range = -Math.abs(d - (g.gun === 'shotgun' ? 8 : 15)) * 0.08;
      const crowded = this.standing.some(
        (o) => o !== g && Math.hypot(o.agent.position().x - q.x, o.agent.position().z - q.z) < 2.4,
      );
      const score = range + (open === null ? 1 : 0) * (g.plan === 'hide' ? -2 : 1.6) - (crowded ? 1.5 : 0);
      if (score > top) {
        top = score;
        best = q;
      }
    }
    if (best) g.agent.requestMoveTarget(best);
  }

  update(dt: number, mark: Mark, eye: Vector3) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const g = this.list[i];
      if (g.down >= 0) {
        g.down += dt;
        g.person.update(dt);
        if (g.down > 40 && g.person.root.position.distanceTo(eye) > 30) {
          g.person.dispose();
          this.list.splice(i, 1);
        }
        continue;
      }
      this.step(g, dt, mark);
    }
  }
  private step(g: Gunman, dt: number, mark: Mark) {
    const p = g.agent.position();
    const { root } = g.person;
    root.position.set(p.x, root.position.y ? damp(root.position.y, p.y, 14, dt) : p.y, p.z);
    const sees = mark.alive && this.sees(g, mark);
    g.seen = sees ? g.seen + dt : Math.max(0, g.seen - dt * 0.5);
    g.think -= dt;
    if (g.think <= 0) {
      const hurt = g.health < g.most * 0.45;
      g.plan = !sees ? 'press' : hurt && this.r.chance(0.6) ? 'hide' : this.r.chance(0.35) ? 'hide' : 'hold';
      g.think = this.r.range(1.6, 3.4);
      this.reposition(g, mark);
    }
    const v = g.agent.velocity();
    const speed = Math.hypot(v.x, v.z);
    const [dx, dz] = [mark.position.x - p.x, mark.position.z - p.z];
    const face = sees || speed < 0.4 ? Math.atan2(dx, dz) : Math.atan2(v.x, v.z);
    g.heading += wrapPi(face - g.heading) * Math.min(1, dt * 8);
    root.rotation.y = g.heading;
    g.agent.maxSpeed = sees && g.plan === 'hold' ? 1.7 : g.boss ? 3.9 : 3.4;
    const distance = Math.hypot(dx, dz);
    g.person.aim = damp(g.person.aim, sees ? 1 : 0.35, 9, dt);
    g.person.pitch = damp(g.person.pitch, sees ? Math.atan2(mark.position.y - p.y, distance) : 0, 9, dt);
    const low = g.plan === 'hide' && speed < 0.4;
    if (low) g.person.play('crouch', 1, 0.25);
    else g.person.move(speed, wrapPi(Math.atan2(v.x, v.z) - g.heading));
    g.low = low;
    g.person.update(dt);
    this.fire(g, dt, mark, sees, distance);
  }
  private fire(g: Gunman, dt: number, mark: Mark, sees: boolean, distance: number) {
    g.wait -= dt;
    if (!sees || g.low || g.seen < 0.45 || g.wait > 0 || distance > GUNS[g.gun].range) return;
    if (g.burst <= 0) g.burst = g.gun === 'pistol' ? this.r.int(1, 3) : g.gun === 'shotgun' ? 1 : this.r.int(3, 6);
    g.burst -= 1;
    g.wait = g.burst > 0 ? Math.max(GUNS[g.gun].interval, 0.13) : this.r.range(0.8, 1.9);
    const skill = (g.boss ? 0.65 : 0.43) / (GUNS[g.gun].auto ? 1.7 : 1);
    const hit = this.r.chance(threat({ distance, speed: mark.speed, seconds: g.seen, skill }));
    const from = g.person.muzzle(new Vector3());
    const to = new Vector3(mark.position.x, mark.position.y + 1.1, mark.position.z);
    if (!hit) {
      // a miss still has to go somewhere, so it carries on past your shoulder to whatever is behind
      to.x += this.r.range(0.4, 1.3) * (this.r.chance(0.5) ? 1 : -1);
      to.y += this.r.range(-0.7, 0.9);
      const dir = to.clone().sub(from).normalize();
      to.copy(from).addScaledVector(dir, castWorld(this.world, from, dir, 80) ?? 80);
    }
    this.onShot({ from, to, hit, gun: g.gun });
  }
}
