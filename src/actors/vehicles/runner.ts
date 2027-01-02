import { rng } from '../../core/rng';
import { clamp, wrapPi } from '../../logic/math';
import { turns } from '../../logic/network';
import { STEP } from '../../world/layout';
import { NET, onRoad } from './road-network';
/** The van that does not want to be caught: drives the street graph under full physics, picking its own turns. */
import type { Controls, Vehicle } from './vehicle';

const open = (id: string) => !['HAT', 'EGD', 'THI', 'UD'].includes(id);
const stays = (edge: string) => NET.getNodeAttribute(NET.target(edge), 'open');

/** The streets to choose from at the end of one: none that leaves the map, nor one that leads only to such a street. */
export function onward(edge: string): string[] {
  const options = turns(NET, edge, open).filter((o) => stays(o) && NET.outEdges(NET.target(o)).some((e) => stays(e)));
  return options.length ? options : NET.outEdges(NET.target(edge));
}

export class Runner {
  private edge: string;
  private s: number;
  private stuck = 0;
  private reverse = 0;
  private readonly r = rng(88);

  constructor(
    readonly car: Vehicle,
    road: string,
    at: number,
  ) {
    const e = NET.edges().find((q) => {
      const a = NET.getEdgeAttributes(q);
      return a.road === road && a.to > a.from && a.from <= at && a.to >= at;
    });
    if (!e) throw new Error('Runner has no street');
    this.edge = e;
    this.s = at;
  }

  update(dt: number, inputs: Map<Vehicle, Controls>, chaser: number) {
    const { car } = this;
    let e = NET.getEdgeAttributes(this.edge);
    let dir = e.to > e.from ? 1 : -1;
    // advance along the street to stay level with where the van really is
    for (let k = 0; k < 12; k++) {
      const [a, b] = [onRoad(e.road, this.s, 0), onRoad(e.road, this.s + dir, 0)];
      const d = (q: { x: number; z: number }) => Math.hypot(q.x - car.position.x, q.z - car.position.z);
      if (d(b) >= d(a)) break;
      this.s += dir;
      if ((e.to - this.s) * dir <= 5) {
        this.edge = this.r.pick(onward(this.edge));
        e = NET.getEdgeAttributes(this.edge);
        this.s = e.from;
        dir = e.to > e.from ? 1 : -1;
      }
    }
    const look = 7 + car.speed * 0.45;
    const t = onRoad(e.road, this.s + (dir * look) / STEP, -dir * 2);
    const aim = wrapPi(Math.atan2(t.x - car.position.x, t.z - car.position.z) - car.heading);
    const cruise = (chaser < 30 ? 17.5 : chaser < 70 ? 14 : 9.5) * (0.55 + car.health / 220);
    const want = Math.abs(aim) > 0.55 ? 6.5 : cruise;
    this.stuck = Math.abs(car.speed) < 0.7 ? this.stuck + dt : 0;
    if (this.stuck > 1.5) {
      this.reverse = 1.2;
      this.stuck = 0;
    }
    this.reverse -= dt;
    const steer = clamp(aim * 1.8, -1, 1);
    inputs.set(
      car,
      this.reverse > 0
        ? { throttle: -1, steer: -steer, handbrake: false }
        : { throttle: clamp((want - car.speed) * 0.4, -1, 1), steer, handbrake: false },
    );
  }
}
