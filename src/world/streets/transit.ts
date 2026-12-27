/** What the streets are known by: Route 4 overhead, the tram wires and depot, and the escalators of Centre Street. */
import { CatmullRomCurve3, CylinderGeometry, Matrix4, Vector3 } from 'three/webgpu';

import { hex, type GeometryBuilder, type Style, type V3 } from '../../core/geometry/geometry-builder';
import { clamp } from '../../core/rng';
import { HORIZONTAL, signUV } from '../buildings/signs';
import { railing, roundPost, solid, triQuad } from '../colliders';
import { CENTRE_MARKET, KERB, road, roadsNear, type Road } from '../layout';
import { beside, inDepotMouth } from './beside';

const concrete: Style = { mat: 'concrete', c: hex('#bdbaae') };
const steel: Style = { mat: 'prop', c: hex('#4b5555'), a: [0.35, 0.7, 0, 0] };
const turquoise: Style = { mat: 'prop', c: hex('#33796e'), a: [0.5, 0.4, 0, 0] };
const yellow: Style = { mat: 'prop', c: hex('#e2af2d') };
const red: Style = { mat: 'prop', c: hex('#944d3b') };
const pale: Style = { mat: 'prop', c: hex('#959792') };
const trim: Style = { mat: 'prop', c: hex('#9da6a5'), a: [0.39, 0.5, 0, 0] };
const rubber: Style = { mat: 'prop', c: hex('#282927') };

/** The elevated road above Connaught Road West. Piers stay clear of side streets and the Hill Road ramp. */
export function routeFour(k: GeometryBuilder) {
  const r = road('CRW');
  // Sweep the deck with the road. Each joint shares its vertices with
  // the next span, including the inside of the Shing Sai Road bend.
  const section = (i: number, offset: number, height: number) => beside(r, i, offset, 9.8 + height);
  for (let i = 0; i < r.n - 1; i += 3) {
    const end = Math.min(i + 3, r.n - 1);
    const strip = (style: Style, a: number, b: number, y: number, top: number) => {
      const p = section(i, a, y),
        q = section(i, b, top),
        s = section(end, b, top),
        t = section(end, a, y);
      k.sheet(style, p, q, s, t);
      triQuad(p, q, s, t);
    };
    strip(concrete, 6.4, -6.4, 0, 0);
    strip(steel, -7.6, 7.6, 1.95, 1.95);
    for (const side of [-1, 1]) {
      strip(concrete, side * 6.4, side * 7.6, 0, 1.4);
      strip(concrete, side * 7.6, side * 7.6, 1.4, 2.95);
      strip(steel, side * 7.6, side * 7.6, 2.95, 3.09);
    }
  }
  const shaft = new CylinderGeometry(0.75, 0.75, 8.2, 10);
  const capital = new CylinderGeometry(1.8, 0.75, 1.4, 10);
  for (let i = 14; i < r.n - 12; i += 16) {
    const [x, base, z] = beside(r, i, 0);
    if (inDepotMouth(x, 4)) continue;
    if (roadsNear(x, z, 20).some((n) => n.road !== r && n.d < n.road.hw + 12) || roadsNear(x, z, 17, true).length)
      continue;
    k.at(x, base, z, Math.atan2(-r.tz[i], r.tx[i]), () => {
      k.box(concrete, 0, -0.3, 0, 5, 0.55, 1.8);
      solid(k, 0, -0.3, 0, 5, 0.55, 1.8);
      k.add(concrete, shaft, new Matrix4().makeTranslation(0, 4.35, 0));
      k.add(concrete, capital, new Matrix4().makeTranslation(0, 9.1, 0));
      roundPost(k, 0, 0.25, 0, 0.75, 9.55);
      k.box(concrete, 0, 9.4, 0, 3.8, 0.4, 7.6);
      for (const s of [-1, 1]) k.box(turquoise, s * 0.76, 0.25, 0, 0.09, 9.2, 0.17);
    });
  }
}
/** Height of the overhead line, in metres above the rails. */
const WIRE = 5.65;
const raised = ([x, y, z]: V3): V3 => [x, y + 0.04, z];
function wire(k: GeometryBuilder, a: V3, b: V3) {
  k.sheet(steel, a, b, raised(b), raised(a));
}

function siding(k: GeometryBuilder, points: number[][]) {
  const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)));
  const n = 112;
  const track = Array.from({ length: n + 1 }, (_, i) => {
    const [v, t] = [curve.getPointAt(i / n), curve.getTangentAt(i / n)];
    // Cross Shing Sai at grade before climbing onto the yard.
    const near = roadsNear(v.x, v.z, 14)[0];
    const y = 4.4 + KERB * (near ? clamp((near.d - near.road.hw + 0.9) / 0.9) : 1);
    return (offset: number, height: number): V3 => [v.x - t.z * offset, y + height, v.z + t.x * offset];
  });
  for (const [i, a] of track.entries()) {
    const b = track.at(i + 1);
    if (!b) break;
    for (const s of [-1, 1]) {
      const d = s * 0.53;
      k.quad(steel, a(d - 0.055, 0.025), a(d + 0.055, 0.025), b(d + 0.055, 0.025), b(d - 0.055, 0.025));
    }
    wire(k, a(0, WIRE), b(0, WIRE));
  }
}

/** The main line bends with Des Voeux Road West. Depot tracks branch north and fan out to the east. */
export function tramway(k: GeometryBuilder) {
  const r = road('DVR');
  for (let i = 0; i < r.n - 1; i += 4) {
    const next = Math.min(r.n - 1, i + 4);
    for (const lane of [-1.5, 1.5]) wire(k, beside(r, i, lane, WIRE), beside(r, next, lane, WIRE));
  }
  for (let i = 10; i < r.n - 8; i += 16) {
    if (roadsNear(r.x[i], r.z[i], 18).some((n) => n.road !== r && n.d < n.road.hw + 5)) continue;
    if (inDepotMouth(r.x[i])) continue;
    for (const s of [-1, 1]) {
      const off = s * (r.hw + 1.5);
      const [x, y, z] = beside(r, i, off, KERB);
      k.box(steel, x, y, z, 0.095, 6.25, 0.095);
      roundPost(k, x, y, z, 0.055, 6.25, true);
      wire(k, beside(r, i, off, 6.3), beside(r, i, 0, WIRE));
    }
  }
  depot(k);
}

function depot(k: GeometryBuilder) {
  // The through line and the yard tracks separate near OSM 205674767.
  k.box(concrete, -248, 2.8, -294.5, 84, 1.76, 15);
  solid(k, -248, 2.8, -294.5, 84, 1.76, 15);
  k.box(turquoise, -226, 10.7, -294.5, 38, 0.55, 14);
  solid(k, -226, 10.7, -294.5, 38, 0.55, 14);
  for (const x of [-244, -226, -208])
    for (const z of [-301, -288]) {
      k.box(steel, x, 4.56, z, 0.35, 6.14, 0.35);
      solid(k, x, 4.56, z, 0.35, 6.14, 0.35);
    }
  siding(k, [
    [-273, -249.5],
    [-255, -246],
    [-247, -249],
    [-242, -264],
    [-239, -279],
    [-232, -290],
    [-222, -292],
    [-209, -292],
  ]);
  siding(k, [
    [-218, -234.5],
    [-237, -239],
    [-244, -246],
    [-245, -262],
    [-243, -280],
    [-235, -294],
    [-222, -297],
    [-209, -297],
  ]);
}

/** Two metres of Centre Street climb by more than this where it is steep enough for an escalator. */
const STEEP = 0.18;
/** The escalators of Centre Street, in flights separated by level cross streets. */
export function escalators(k: GeometryBuilder) {
  const r = road('CEN');
  const climbs = (i: number) =>
    i >= 0 &&
    i + 1 < r.n &&
    r.z[i] > CENTRE_MARKET &&
    r.y[i + 1] - r.y[i] > STEEP &&
    !roadsNear(r.x[i], r.z[i] + 1, 13).some((n) => n.road !== r && n.d < n.road.hw + n.road.walk + 1.5);
  for (let i = 0; i < r.n - 1; i++) if (climbs(i)) flight(k, r, i, climbs(i - 1), climbs(i + 1));
}

/** A point of a flight: `t` of the way up, `x` metres to the east of the middle of the street and `h` above it. */
type Slope = (t: number, x: number, h: number) => V3;
/** A blade on the crossing side of the first canopy post, visible
 * looking both up and down the Centre Street stair. */
function crossingName(k: GeometryBuilder, at: Slope) {
  const [x, y, z] = at(0.05, 1.07, 0);
  const cross = roadsNear(x, z, 12).find((n) => ['FIR', 'SEC', 'THI', 'HIG'].includes(n.road.id));
  if (!cross) return;
  const id = HORIZONTAL.findIndex((s) => s.zh === cross.road.zh);
  k.box(steel, x - 0.09, y + 2.56, z - 0.08, 0.18, 0.08, 0.18);
  k.at(
    x - 1,
    y + 2.38,
    z - 0.15,
    0,
    () => {
      k.box(rubber, 0, 0, 0, 2.18, 0.53, 0.064);
      for (const side of [-1, 1]) {
        const name: Style = { mat: 'sign' };
        const d = 0.034 * side;
        k.quad(
          name,
          [-side * 0.94, 0.024, d],
          [side * 0.94, 0.024, d],
          [side * 0.94, 0.506, d],
          [-side * 0.94, 0.506, d],
          signUV('h', id),
        );
        for (const tip of [-1, 1]) {
          const u = tip * 0.94,
            v = tip * 1.066;
          k.sheet({ mat: 'prop', c: hex('#f3f3ee') }, [u, 0.024, d], [v, 0.235, d], [v, 0.295, d], [u, 0.506, d]);
        }
      }
    },
    0.88,
  );
}

/** Two metres of the flight. `below` and `above` say whether it carries on there. */
function flight(k: GeometryBuilder, r: Road, i: number, below: boolean, above: boolean) {
  const [rise, run] = [r.y[i + 1] - r.y[i], r.z[i + 1] - r.z[i]];
  const at: Slope = (t, x, h) => [r.x[i] + (r.x[i + 1] - r.x[i]) * t + x, r.y[i] + rise * t + h, r.z[i] + run * t];
  treads(k, at, rise, run);
  for (const x of [1.07, RAIL]) {
    railing(at(0, x, 0), at(1, x, 0), 0.2);
    k.sheet(turquoise, at(0, x, 0.05), at(1, x, 0.05), at(1, x, 0.87), at(0, x, 0.87));
    k.sheet(trim, at(0, x, 0.87), at(1, x, 0.87), at(1, x, 1.02), at(0, x, 1.02));
    k.sheet(rubber, at(0, x, 1.02), at(1, x, 1.02), at(1, x, 1.08), at(0, x, 1.08));
    k.sheet(rubber, at(0, x - 0.07, 1.08), at(1, x - 0.07, 1.08), at(1, x + 0.07, 1.08), at(0, x + 0.07, 1.08));
  }
  const support = (t: number) => {
    for (const pos of [1.07, RAIL]) {
      const [x, y, z] = at(t, pos, 0);
      k.box(steel, x, y, z, 0.14, 3.15, 0.14, 'tb');
      k.box(turquoise, x, y + 1.18, z, 0.155, 0.97, 0.155, 'tb');
      k.box(trim, x, y + 2.98, z, 0.2, 0.14, 0.22, 'tb');
    }
  };
  if (!below || i % 3 === 0) support(0.05);
  if (!above) support(0.95);
  if (!below) crossingName(k, at);
  vault(k, at, above ? [0] : [0, 1]);
}
/** Where the outer handrail and the posts of the roof stand. */
const RAIL = 3.61;
/** Stairs on the west side and the escalator on the east side. People walk a ramp through the middle of the treads. */
function treads(k: GeometryBuilder, at: Slope, rise: number, run: number) {
  const count = Math.ceil(rise / 0.17);
  const depth = run / count;
  const up = 0.035 + rise / (2 * count);
  triQuad(at(0, -4.4, up), at(1, -4.4, up), at(1, 3.58, up), at(0, 3.58, up));
  for (let j = 0; j < count; j++) {
    const [x, y, z] = at((j + 0.5) / count, 0, 0.035 + rise / (2 * count));
    k.box(concrete, x - 1.65, y - 0.32, z, 5.5, 0.32, depth, 'b');
    k.box(steel, x + 2.35, y - 0.32, z, 2.45, 0.32, depth, 'b');
    const [left, right, top, lip] = [x + 1.19, x + 3.5, y + 0.018, z - depth / 2];
    k.quad(yellow, [left, top, lip + 0.05], [right, top, lip + 0.05], [right, top, lip], [left, top, lip]);
  }
}
/** A shallow barrel vault, with red ribs at the given places along the flight. */
function vault(k: GeometryBuilder, at: Slope, ribs: readonly number[]) {
  const heights = [2.94, 3.32, 3.44, 3.32, 2.94];
  const width = 0.92;
  for (const x of [0.5, 4.18]) {
    k.sheet(red, at(0, x, 2.77), at(1, x, 2.77), at(1, x, 2.96), at(0, x, 2.96));
  }

  for (let q = 0; q < heights.length - 1; q++) {
    const [x, h, next] = [0.5 + q * width, heights[q], heights[q + 1]];
    k.sheet(pale, at(0, x, h), at(1, x, h), at(1, x + width, next), at(0, x + width, next));
    triQuad(at(0, x, h), at(1, x, h), at(1, x + width, next), at(0, x + width, next));
    for (const t of ribs) {
      k.sheet(
        red,
        at(t, x, h + 0.025),
        at(t, x + width, next + 0.025),
        at(t, x + width, next - 0.15),
        at(t, x, h - 0.15),
      );
      const a = t === 0 ? 0 : 0.975,
        b = a + 0.025;
      k.quad(
        steel,
        at(a, x, h + 0.028),
        at(b, x, h + 0.028),
        at(b, x + width, next + 0.028),
        at(a, x + width, next + 0.028),
      );
    }
  }
}
