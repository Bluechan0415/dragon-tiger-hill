/** Pedestrians. Yuka steers them along pavements and campus paths; they scatter from cars and storms thin them out. */
import type { Scene, Vector3 } from 'three/webgpu';
import {
  EntityManager,
  FleeBehavior,
  FollowPathBehavior,
  Path,
  SeparationBehavior,
  Vector3 as YVector,
  Vehicle as Agent,
} from 'yuka';

import { CROWD, type Look, Person } from '../actors/people';
import type { Vehicle } from '../actors/vehicle';
import { rng } from '../core/rng';
import { damp, wrapPi } from '../logic/math';
import { isFree, occupiedByBuilding } from '../world/city';
import { groundY, ROADS } from '../world/layout';

const CAMPUS: readonly (readonly [number, number][])[] = [
  [
    [-190, 42],
    [-120, 44],
    [-60, 41],
    [0, 43],
    [34, 40],
    [0, 34],
    [-80, 33.5],
    [-180, 34],
  ],
  [
    [62, -39],
    [98, -34],
    [136, -39],
    [120, -42],
    [80, -42],
  ],
  [
    [-30, 82],
    [-4, 82],
    [2, 90],
    [0, 106],
    [-8, 100],
    [-34, 96],
  ],
  [
    [-250, 63],
    [-200, 60],
    [-160, 63],
    [-205, 66],
  ],
  [
    [152, -14],
    [158, 10],
    [152, 34],
    [146, 10],
  ],
  [
    [70, 40],
    [100, 44],
    [130, 40],
    [100, 38],
  ],
];
interface Walk {
  agent: Agent;
  person: Person;
  flee: FleeBehavior;
  y: number;
  heading: number;
  still: number;
  down: number;
  campus: boolean;
}

export class Crowd {
  readonly walks: Walk[] = [];
  /** Fires when the player's vehicle knocks someone over. */
  onBump: () => void = () => undefined;
  private readonly manager = new EntityManager();
  private readonly r = rng(3);
  private timer = 0;

  constructor(
    private readonly scene: Scene,
    private readonly looks: ReadonlyMap<string, Look>,
    private readonly max: number,
  ) {}

  private spawn(focus: Vector3) {
    const campus = focus.y > 50 && this.r.chance(0.75);
    let points: [number, number][];
    if (campus)
      points = this.r
        .pick(CAMPUS)
        .map(([x, z]): [number, number] => [x + this.r.range(-1.6, 1.6), z + this.r.range(-1.2, 1.2)]);
    else {
      const q = this.r.pick(ROADS.filter((o) => o.walk > 1.8 && !o.elevated));
      const s = this.r.pick([-1, 1]);
      const i0 = this.r.int(4, q.n - 44);
      points = Array.from({ length: 10 }, (_, n): [number, number] => {
        const i = i0 + n * 4;
        const o = s * (q.hw + q.walk * this.r.range(0.35, 0.8));
        return [q.x[i] - q.tz[i] * o, q.z[i] + q.tx[i] * o];
      });
      points.push(...points.slice(1, -1).toReversed());
    }
    const at = this.r.int(0, points.length - 1);
    const [x, z] = points[at];
    const d = Math.hypot(x - focus.x, z - focus.z);
    if (d < 26 || d > 105 || Math.abs(groundY(x, z) - focus.y) > 22) return;
    const look = this.looks.get(this.r.pick(CROWD));
    if (!look) return;
    const path = new Path();
    path.loop = true;
    for (let n = 0; n < points.length; n++) {
      const [px, pz] = points[(at + n) % points.length];
      path.add(new YVector(px, 0, pz));
    }
    const agent = new Agent();
    agent.maxSpeed = this.r.range(1.15, 1.6);
    agent.maxForce = 9;
    agent.position.set(x, 0, z);
    agent.updateNeighborhood = true;
    agent.neighborhoodRadius = 2.2;
    const flee = new FleeBehavior(new YVector(), 9);
    flee.active = false;
    flee.weight = 6;
    const apart = new SeparationBehavior();
    apart.weight = 0.35;
    agent.steering.add(new FollowPathBehavior(path, 1.1)).add(flee).add(apart);
    this.manager.add(agent);
    const person = new Person(look);
    this.scene.add(person.root);
    this.walks.push({
      agent,
      person,
      flee,
      y: groundY(x, z),
      heading: 0,
      still: this.r.chance(0.2) ? this.r.range(4, 16) : 0,
      down: 0,
      campus,
    });
  }
  private remove(i: number) {
    const [w] = this.walks.splice(i, 1);
    this.manager.remove(w.agent);
    w.person.dispose();
  }

  update(dt: number, focus: Vector3, cars: Iterable<Vehicle>, driven: Vehicle | null, storm: number) {
    this.timer -= dt;
    if (this.timer < 0) {
      this.timer = 0.1;
      if (this.walks.length < this.max * (1 - storm * 0.7)) this.spawn(focus);
    }
    const threats = Array.from(cars).filter((c) => Math.abs(c.speed) > 4 && (c.simulated || c === driven));
    for (const w of this.walks) {
      const p = w.agent.position;
      const danger = threats.find(
        (c) =>
          Math.hypot(c.position.x + c.forward.x * 4 - p.x, c.position.z + c.forward.z * 4 - p.z) <
            5 + Math.abs(c.speed) * 0.4 && Math.abs(c.position.y - w.y) < 3,
      );
      w.flee.active = danger !== undefined;
      if (danger) {
        w.flee.target.set(danger.position.x, 0, danger.position.z);
        w.agent.maxSpeed = 5.4;
        w.still = 0;
        const [dx, dz] = [p.x - danger.position.x, p.z - danger.position.z];
        const along = dx * danger.forward.x + dz * danger.forward.z;
        const across = Math.abs(dx * danger.forward.z - dz * danger.forward.x);
        if (w.down <= 0 && Math.abs(along) < danger.model.half[2] + 0.4 && across < danger.model.half[0] + 0.35) {
          w.down = 2.6;
          w.person.play('knock', 1, 0.05);
          if (danger === driven) this.onBump();
        }
      } else w.agent.maxSpeed = damp(w.agent.maxSpeed, 1.4 + storm * 1.6, 0.6, dt);
    }
    this.manager.update(dt);
    for (let i = this.walks.length - 1; i >= 0; i--) {
      const w = this.walks[i];
      const p = w.agent.position;
      if (Math.hypot(p.x - focus.x, p.z - focus.z) > 130) {
        this.remove(i);
        continue;
      }
      w.down -= dt;
      w.still -= dt;
      const v = w.agent.velocity;
      if (w.down > 0 || w.still > 0) v.set(0, 0, 0);
      if (occupiedByBuilding(p.x, p.z) && !isFree(p.x, p.z)) {
        p.x -= v.x * dt * 1.5;
        p.z -= v.z * dt * 1.5;
      }
      const speed = Math.hypot(v.x, v.z);
      if (speed > 0.2) w.heading += wrapPi(Math.atan2(v.x, v.z) - w.heading) * Math.min(1, dt * 7);
      w.y = damp(w.y, w.campus ? Math.max(groundY(p.x, p.z), w.y - 0.4) : groundY(p.x, p.z), 12, dt);
      w.person.root.position.set(p.x, w.y + 0.02, p.z);
      w.person.root.rotation.y = w.heading;
      if (w.down <= 0) {
        if (w.still > 0) w.person.play(w.person.look.female ? 'talkF' : i % 2 ? 'phone' : 'look', 1, 0.3);
        else w.person.move(speed);
      }
      const near = Math.hypot(p.x - focus.x, p.z - focus.z);
      if (near < 55 || i % 3 === Math.floor(performance.now() / 33) % 3) w.person.update(near < 55 ? dt : dt * 3);
    }
  }
}
