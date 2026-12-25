/** The ways over the junctions: an arc from lane to lane that each kind of vehicle can drive. */
import { clamp, lerp, smooth, wrapPi } from '../../logic/math';
import { road, STEP } from '../../world/layout';
import { NET, onRoad } from './road-network';
import type { Vehicle } from './vehicle';

/** Comfortable braking before a bend, in m/s². */
const BRAKE = 3;
/** How hard a vehicle goes round a corner, in m/s²: brisk for a car, and gentle for whoever has people standing. */
export const cornering = (car: Vehicle) => (car.kind === 'bus' ? 1.8 : car.kind === 'minibus' ? 2.8 : 3.6);
/** Metres between two points of a way. */
const FINE = 0.5;
/** Furthest the front wheels of traffic turn, in radians. */
export const LOCK = 0.7;

export interface Way {
  /** Where the middle of the vehicle is on either road at the start and at the end, in samples. */
  from: number;
  to: number;
  length: number;
  /** Metres from the start to where one road becomes the other. */
  middle: number;
  /** The line to drive, every half metre, or nothing where that is the lane itself. */
  points: { x: number; z: number }[];
  /** The most speed at each of those points that leaves room to brake for the rest. */
  pace: number[];
}

/** Metres before the middle of a junction where a road is clear of the other streets there. */
const mouth = (node: string, id: string) =>
  Math.max(
    0,
    ...NET.edges(node)
      .map((e) => road(NET.getEdgeAttribute(e, 'road')))
      .filter((r) => r.id !== id)
      // a ramp comes down across the lanes beside it long before it ends
      .map((r) => (r.elevated || road(id).elevated ? 27 : r.hw + r.walk)),
  );
/** Where vehicles stop, short of the crossing, and where they are clear of the junction they came from. */
export const LINES = Object.fromEntries(
  NET.edges().map((e) => {
    const id = NET.getEdgeAttribute(e, 'road');
    return [e, { stop: mouth(NET.target(e), id) + 5, clear: mouth(NET.source(e), id) }] as const;
  }),
);

/** The lane a vehicle takes in the street `edge`. */
export function laneOf(edge: string) {
  const { from, to, road: id } = NET.getEdgeAttributes(edge);
  const q = road(id);
  const lane = Math.sign(from - to) * (id === 'DVR' ? 5.7 : q.lanes === 4 ? 0.74 * q.hw : q.hw * 0.48);
  return q.elevated ? -Math.abs(lane) : lane;
}

const ways = new Map<string, Way>();
/** The way of a vehicle in `lane` from one street into the next. */
export function wayOver(car: Vehicle, edge: string, turn: string, lane: number): Way {
  const id = `${car.kind} ${edge} ${turn} ${lane}`;
  let way = ways.get(id);
  if (!way) ways.set(id, (way = survey(car, edge, turn, lane)));
  return way;
}

/** How far out both lanes have to move for a corner `a` by `b` metres from the middle of the arc to be out of reach. */
const widen = (a: number, b: number, reach: number) =>
  // the smaller solution of (a - s)² + (b - s)² = reach²
  clamp((a + b - Math.sqrt(Math.max(0, 2 * reach ** 2 - (a - b) ** 2))) / 2, 0, 4);

function survey(car: Vehicle, edge: string, turn: string, lane: number): Way {
  const [a, b] = [NET.getEdgeAttributes(edge), NET.getEdgeAttributes(turn)];
  const [da, db] = [Math.sign(a.to - a.from), Math.sign(b.to - b.from)];
  const [hx, , hz] = car.model.half;
  const axles = car.wheelbase / 2;
  const straight = a.road === b.road;
  const onto = straight ? lane : laneOf(turn);
  /** Points `u` metres past the middle of the junction, in the lane of either road. */
  const [first, second] = [
    (u: number, o = lane) => onRoad(a.road, a.to + (da * u) / STEP, o),
    (u: number, o = onto) => onRoad(b.road, b.from + (db * u) / STEP, o),
  ];
  let start = -LINES[edge].stop - hz;
  let end = LINES[turn].clear + hz;
  let corner = 0;
  const points: { x: number; z: number }[] = [];
  if (!straight) {
    const [p, q] = [first(0), second(0)];
    const [ax, az, bx, bz] = [p.tx * da, p.tz * da, q.tx * db, q.tz * db];
    const cross = ax * bz - az * bx;
    const angle = Math.abs(wrapPi(Math.atan2(bx, bz) - Math.atan2(ax, az)));
    // a corner on the near side is tighter than one across the oncoming lanes
    const near = cross < 0;
    const lock = (car.wheelbase / Math.tan(LOCK)) * (car.kind === 'bus' ? 1.3 : 1.65);
    const radius = near ? lock : Math.max(lock, 8);
    // a long vehicle swings out into the street, or its side would go over the pavement
    const inside = hx + 0.2 + car.wheelbase ** 2 / (8 * radius);
    const [ka, kb] = [road(a.road).hw - Math.abs(lane), road(b.road).hw - Math.abs(onto)];
    const swing = near && angle > 1 ? widen(radius - ka, radius - kb, radius - inside) : 0;
    const [wide, narrow] = [lane - Math.sign(lane) * swing, onto - Math.sign(onto) * swing];
    // where the two lanes would meet, from the middle of the junction along each of them
    const [out, into] = [first(0, wide), second(0, narrow)];
    const [dx, dz] = [into.x - out.x, into.z - out.z];
    const merging = Math.abs(cross) < 0.2;
    const [ea, eb] = merging ? [0, 0] : [(dx * bz - dz * bx) / cross, (dx * az - dz * ax) / cross];
    const reach = Math.min(merging ? 15 : Math.max(4, radius * Math.tan(angle / 2)), ea - start - axles);
    // out and back in arcs that it can steer
    const drift = Math.sqrt(6 * swing * lock);
    start = Math.min(start, ea - reach - drift - axles);
    const [s, t] = [first(ea - reach, wide), second(eb + reach, narrow)];
    const k = merging ? reach * 0.7 : ((4 / 3) * Math.tan(angle / 4) * reach) / Math.tan(angle / 2);
    end = Math.max(end, eb + reach + drift + axles);
    for (let u = start; u < ea - reach; u += FINE)
      points.push(first(u, lerp(wide, lane, smooth(0, drift, ea - reach - u))));
    for (let i = 0, n = Math.ceil((angle * reach) / Math.tan(angle / 2) / FINE); i <= n; i++) {
      const w = i / n;
      const [c0, c1, c2, c3] = [(1 - w) ** 3, 3 * w * (1 - w) ** 2, 3 * w * w * (1 - w), w ** 3];
      points.push({
        x: c0 * s.x + c1 * (s.x + s.tx * da * k) + c2 * (t.x - t.tx * db * k) + c3 * t.x,
        z: c0 * s.z + c1 * (s.z + s.tz * da * k) + c2 * (t.z - t.tz * db * k) + c3 * t.z,
      });
      if (i === n >> 1) corner = points.length * FINE;
    }
    for (let u = eb + reach + FINE; u <= end; u += FINE) {
      points.push(second(u, lerp(narrow, onto, smooth(0, drift, u - eb - reach))));
    }
    end = eb + reach + FINE * Math.floor((end - eb - reach) / FINE);
  }
  const middle = straight ? -start : corner;
  const length = straight ? end - start : (points.length - 1) * FINE;
  const at = (u: number) => {
    if (straight) return u < middle ? first(start + u) : second(u - middle);
    if (u < 0) return first(start + u);
    if (u > length) return second(end + u - length);
    return pointOn({ points }, u);
  };
  const facing = (u: number) => {
    const [f, r] = [at(u + axles), at(u - axles)];
    return Math.atan2(f.x - r.x, f.z - r.z);
  };
  const pace = points.map((_, i) => {
    const bend = Math.abs(wrapPi(facing(i * FINE + 1) - facing(i * FINE - 1))) / 2;
    return Math.sqrt(cornering(car) / Math.max(bend, 0.001));
  });
  for (let i = pace.length - 2; i >= 0; i--)
    pace[i] = Math.min(pace[i], Math.sqrt(pace[i + 1] ** 2 + 2 * BRAKE * FINE));
  const [from, to] = [a.to + (da * start) / STEP, b.from + (db * end) / STEP];
  return { from, to, length, middle, points, pace };
}

/** The point `u` metres along the arc of a way. */
export function pointOn({ points }: Pick<Way, 'points'>, u: number) {
  const i = clamp(Math.floor(u / FINE), 0, points.length - 2);
  const [p, q, w] = [points[i], points[i + 1], u / FINE - i];
  return { x: p.x + (q.x - p.x) * w, z: p.z + (q.z - p.z) * w };
}
/** The most speed that leaves room to brake for the bend, from `u` metres along a way, or from before it. */
export const paceAt = (way: Way, u: number) =>
  way.points.length
    ? Math.sqrt(way.pace[clamp(Math.ceil(u / FINE), 0, way.pace.length - 1)] ** 2 + 2 * BRAKE * Math.max(0, -u))
    : Infinity;

const bends = new Map<string, number[]>();
/** The most speed that leaves room to brake for the bends of a street ahead of sample `s`. */
export function paceOn(id: string, s: number, dir: number, sideways: number) {
  const r = road(id);
  let list = bends.get(id);
  if (!list) {
    // over a few samples, because the survey is not smooth to the metre
    const turn = (i: number) => {
      const [p, q] = [Math.max(0, i - 2), Math.min(r.n - 1, i + 2)];
      return Math.abs(r.tx[p] * r.tz[q] - r.tz[p] * r.tx[q]) / ((q - p) * STEP);
    };
    bends.set(id, (list = Array.from({ length: r.n }, (_, k) => turn(k))));
  }
  let most = Infinity;
  for (let k = 0; k < 20; k++) {
    const bend = list[Math.round(s) + dir * k] ?? 0;
    if (bend > 0.004) most = Math.min(most, Math.sqrt(sideways / bend + 2 * BRAKE * k * STEP));
  }
  return most;
}
