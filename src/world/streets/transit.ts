/** What the streets are known by: Route 4 overhead, the tram wires and depot, and the escalators of Centre Street. */
import { CatmullRomCurve3, CylinderGeometry, Matrix4, Vector3 } from 'three/webgpu';

import { hex, type GeometryBuilder, type Style, type V3 } from '../../core/geometry/geometry-builder';
import { clamp, lerp, smooth } from '../../core/rng';
import { nameBoard } from '../buildings/name-board';
import { HORIZONTAL, signUV } from '../buildings/signs';
import { railing, roundPost, solid, triQuad } from '../colliders';
import { CENTRE_MARKET, KERB, road, roadsNear, type Road } from '../layout';
import { beside, inDepotMouth } from './beside';

const concrete: Style = { mat: 'concrete', c: hex('#bdbaae') };
const concreteLight: Style = { mat: 'concrete', c: hex('#d4d2c8') };
const concreteDark: Style = { mat: 'concrete', c: hex('#8a8b83') };
const asphalt: Style = { mat: 'prop', c: hex('#34393b'), a: [0.9, 0.05, 0, 0] };
const steel: Style = { mat: 'prop', c: hex('#4b5555'), a: [0.35, 0.7, 0, 0] };
const silverRail: Style = { mat: 'prop', c: hex('#c3cac8'), a: [0.45, 0.65, 0, 0] };
const turquoise: Style = { mat: 'prop', c: hex('#33796e'), a: [0.5, 0.4, 0, 0] };
const parkRed: Style = { mat: 'prop', c: hex('#b83b32'), a: [0.5, 0.3, 0, 0] };
const gantryBlue: Style = { mat: 'prop', c: hex('#0b589c'), a: [0.45, 0.25, 0, 0] };
const yellow: Style = { mat: 'prop', c: hex('#e2af2d') };
const red: Style = { mat: 'prop', c: hex('#944d3b') };
const pale: Style = { mat: 'prop', c: hex('#959792') };
const shedWall: Style = { mat: 'prop', c: hex('#c9d1d4'), a: [0.6, 0.35, 0, 0] };
const shedRoof: Style = { mat: 'prop', c: hex('#8fa1aa'), a: [0.55, 0.45, 0, 0] };
const trim: Style = { mat: 'prop', c: hex('#9da6a5'), a: [0.39, 0.5, 0, 0] };
const rubber: Style = { mat: 'prop', c: hex('#282927') };
const glassDark: Style = { mat: 'glass', c: hex('#1e3138'), a: [0.18, 0.45, 0, 0] };
const lampGlow: Style = { mat: 'neon', c: hex('#ffe2b0'), a: [0, 0, 6, 0] };

export interface BridgeOpts {
  halfW: number;
  depth?: number;
  steps?: number;
  pierEvery?: number;
  accent?: Style;
  /** Ground elevation under piers/abutments. */
  baseY?: number;
  /** Skip piers whose centre lies inside an active ground carriageway (unless straddling). */
  skipOnRoad?: boolean;
  /** Optional predicate to skip a pier at world (x, z) (e.g. crossing another ramp or ground carriageway). */
  skipPier?: (x: number, z: number) => boolean;
  /** Skip parapet/rail on the left (-s) side for normalized curve parameter t in [0,1]. */
  openLeft?: (t: number) => boolean;
  /** Skip parapet/rail on the right (+s) side for normalized curve parameter t in [0,1]. */
  openRight?: (t: number) => boolean;
  /** Draw sloped solid concrete abutment walls when deck-to-ground < this height. */
  abutmentH?: number;
  /** Close both end caps with concrete bulkheads. */
  capEnds?: boolean;
  /** Optional dashed white lane divider along the centre of the deck. */
  centreDash?: boolean;
  /** Optional overhead twin-arm streetlights along the outer parapet. */
  lamps?: boolean;
}

/** Smooth swept concrete box-girder viaduct/ramp with NJ parapets, silver top rail,
 * exact triQuad deck/soffit colliders, and flared piers / solid abutments. */
export function sweptBridge(k: GeometryBuilder, pts: V3[], opts: BridgeOpts) {
  const {
    halfW,
    depth = 1.35,
    steps = Math.max(12, Math.round(pts.length * 6)),
    pierEvery = 0,
    accent = turquoise,
    baseY = 3.6,
    skipOnRoad = true,
    skipPier,
    openLeft,
    openRight,
    abutmentH = 4.6,
    capEnds = false,
    centreDash = true,
    lamps = false,
  } = opts;
  const curve = new CatmullRomCurve3(pts.map(([x, y, z]) => new Vector3(x, y, z)));
  const outerW = halfW + 0.42;
  const soffitW = Math.max(1.2, halfW - 0.55);
  const parapetH = 1.02;
  const samples = Array.from({ length: steps + 1 }, (_, idx) => {
    const t = idx / steps;
    const p = curve.getPoint(t);
    const tg = curve.getTangent(t);
    const len = Math.hypot(tg.x, tg.z) || 1;
    // Right-hand perpendicular vector in XZ.
    const nx = -tg.z / len;
    const nz = tg.x / len;
    return { p, tx: tg.x / len, tz: tg.z / len, nx, nz };
  });
  const pt = (s: (typeof samples)[number], off: number, dy: number): V3 => [
    s.p.x + s.nx * off,
    s.p.y + dy,
    s.p.z + s.nz * off,
  ];
  const whiteDash: Style = { mat: 'prop', c: hex('#eceae0'), a: [0.8, 0, 0, 0] };
  // Optional white edge lines + dashed divider along the deck.
  for (let i = 0; i < steps; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const dropA = Math.min(depth, Math.max(0.25, a.p.y - baseY + 0.35));
    const dropB = Math.min(depth, Math.max(0.25, b.p.y - baseY + 0.35));
    // Asphalt top deck (double-sided visual + solid collider).
    k.sheet(asphalt, pt(a, -halfW, 0), pt(a, halfW, 0), pt(b, halfW, 0), pt(b, -halfW, 0));
    triQuad(pt(a, -halfW, 0), pt(a, halfW, 0), pt(b, halfW, 0), pt(b, -halfW, 0));
    // Bottom soffit slab.
    k.sheet(concrete, pt(b, -soffitW, -dropB), pt(b, soffitW, -dropB), pt(a, soffitW, -dropA), pt(a, -soffitW, -dropA));
    triQuad(pt(b, -soffitW, -dropB), pt(b, soffitW, -dropB), pt(a, soffitW, -dropA), pt(a, -soffitW, -dropA));
    // Crisp solid white edge lines framing both edges of the carriageway.
    for (const s of [-1, 1]) {
      const e0 = s * (halfW - 0.16);
      const e1 = s * (halfW - 0.3);
      k.sheet(whiteDash, pt(a, e0, 0.018), pt(a, e1, 0.018), pt(b, e1, 0.018), pt(b, e0, 0.018));
    }
    // Sloped box-girder webs + New Jersey parapets + silver top rail.
    for (const s of [-1, 1]) {
      const skipWall = (s < 0 && (openLeft?.(i / steps) ?? false)) || (s > 0 && (openRight?.(i / steps) ?? false));
      const side = (st: Style, o0: number, y0a: number, y0b: number, o1: number, y1a: number, y1b: number) => {
        k.sheet(st, pt(a, s * o0, y0a), pt(b, s * o0, y0b), pt(b, s * o1, y1b), pt(a, s * o1, y1a));
        k.sheet(st, pt(b, s * o0, y0b), pt(a, s * o0, y0a), pt(a, s * o1, y1a), pt(b, s * o1, y1b));
      };
      // Sloped soffit cheek.
      side(concreteDark, soffitW, -dropA, -dropB, outerW, -0.35, -0.35);
      if (!skipWall) {
        // Outer fascia.
        side(concreteLight, outerW, -0.35, -0.35, outerW, parapetH, parapetH);
        // Inner parapet wall.
        side(concrete, halfW, 0, 0, halfW, parapetH, parapetH);
        // Parapet top cap.
        side(concreteLight, halfW, parapetH, parapetH, outerW, parapetH, parapetH);
        triQuad(
          pt(a, s * halfW, parapetH),
          pt(b, s * halfW, parapetH),
          pt(b, s * outerW, parapetH),
          pt(a, s * outerW, parapetH),
        );
        // Single galvanized tubular rail above NJ parapet.
        const railO = halfW + 0.21;
        side(silverRail, railO, parapetH + 0.28, parapetH + 0.28, railO, parapetH + 0.37, parapetH + 0.37);
        // Parapet & top rail colliders.
        const [p0, p1] = [pt(a, s * railO, 0), pt(b, s * railO, 0)];
        railing(p0, p1, 0.42);
        if (i % 2 === 0) {
          k.box(silverRail, p0[0], p0[1] + parapetH, p0[2], 0.08, 0.34, 0.08);
        }
      }
      // Solid abutment retaining wall when close to ground so ramp sits solidly on terrain.
      const hA = a.p.y - baseY;
      const hB = b.p.y - baseY;
      if (abutmentH > 0 && Math.max(hA, hB) < abutmentH) {
        const floorA = Math.min(baseY - 0.6, a.p.y - 0.25);
        const floorB = Math.min(baseY - 0.6, b.p.y - 0.25);
        k.sheet(
          concreteLight,
          pt(a, s * outerW, floorA - a.p.y),
          pt(b, s * outerW, floorB - b.p.y),
          pt(b, s * outerW, -0.35),
          pt(a, s * outerW, -0.35),
        );
        k.sheet(
          concreteLight,
          pt(b, s * outerW, floorB - b.p.y),
          pt(a, s * outerW, floorA - a.p.y),
          pt(a, s * outerW, -0.35),
          pt(b, s * outerW, -0.35),
        );
        triQuad(
          pt(a, s * outerW, floorA - a.p.y),
          pt(b, s * outerW, floorB - b.p.y),
          pt(b, s * outerW, -0.35),
          pt(a, s * outerW, -0.35),
        );
      }
    }
    if (centreDash && i % 2 === 0) {
      k.sheet(whiteDash, pt(a, -0.08, 0.02), pt(a, 0.08, 0.02), pt(b, 0.08, 0.02), pt(b, -0.08, 0.02));
    }
    // Optional flared piers spaced evenly along elevated section.
    if (pierEvery > 0 && i > 0 && i < steps && i % pierEvery === 0) {
      const clearH = a.p.y - depth - baseY;
      if (clearH >= abutmentH - depth - 0.2) {
        const hitRoad =
          (skipPier?.(a.p.x, a.p.z) ?? false) ||
          (skipOnRoad &&
            (roadsNear(a.p.x, a.p.z, 10).some((n) => n.d < n.road.hw + 1.4 && Math.abs(n.y - baseY) < 2.2) ||
              roadsNear(a.p.x, a.p.z, 10, true).some((n) => n.d < n.road.hw + 1.4 && n.y < a.p.y - 0.5)));
        if (!hitRoad) {
          const yaw = Math.atan2(a.tx, a.tz);
          const colH = Math.max(0.5, a.p.y - dropA - (baseY - 0.6));
          k.at(a.p.x, baseY - 0.6, a.p.z, yaw, () => {
            k.box(concreteLight, 0, 0, 0, 1.45, colH, 1.45);
            solid(k, 0, 0, 0, 1.45, colH, 1.45);
            k.box(concreteLight, 0, colH - 0.65, 0, Math.min(outerW * 1.65, 6.4), 0.65, 1.85);
            solid(k, 0, colH - 0.65, 0, Math.min(outerW * 1.65, 6.4), 0.65, 1.85);
            for (const s of [-1, 1]) {
              k.box(accent, s * 0.74, 0.4, 0, 0.06, Math.max(0.4, colH - 1.1), 0.34);
            }
          });
        }
      }
    }
    if (lamps && i % 6 === 3 && i < steps - 1) {
      const lp = pt(a, outerW - 0.1, parapetH);
      const arm = Math.atan2(a.nx, a.nz);
      k.at(lp[0], lp[1], lp[2], arm, () => {
        k.box(silverRail, 0, 0, 0, 0.11, 5.2, 0.11);
        k.box(silverRail, 0, 5.15, -0.8, 0.1, 0.09, 1.6);
        k.box(lampGlow, 0, 5.08, -1.5, 0.24, 0.1, 0.55);
      });
    }
  }
  if (capEnds) {
    for (const s of [samples[0], samples[samples.length - 1]]) {
      const drop = Math.min(depth, Math.max(0.3, s.p.y - baseY + 0.35));
      k.sheet(concrete, pt(s, -soffitW, -drop), pt(s, soffitW, -drop), pt(s, outerW, 0), pt(s, -outerW, 0));
      k.sheet(concrete, pt(s, soffitW, -drop), pt(s, -soffitW, -drop), pt(s, -outerW, 0), pt(s, outerW, 0));
    }
  }
}

export interface GoreOpts {
  tip: V3;
  noseSouth: V3;
  noseNorth: V3;
  depth?: number;
  steps?: number;
}

const lerpV = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const shiftY = (p: V3, dy: number): V3 => [p[0], p[1] + dy, p[2]];
/** Collision quad guaranteed to wind with a +Y upward normal regardless of gore side. */
const upTriQuad = (a: V3, b: V3, c: V3, d: V3) => {
  const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  if (ny >= 0) triQuad(a, b, c, d);
  else triQuad(d, c, b, a);
};
/** Collision quad guaranteed to wind with a -Y downward normal for soffits. */
const downTriQuad = (a: V3, b: V3, c: V3, d: V3) => {
  const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  if (ny <= 0) triQuad(a, b, c, d);
  else triQuad(d, c, b, a);
};

/** Flush tapered elevated gore apron joining a sweptBridge bifurcation nose seamlessly
 * to Route 4's north or south carriageway edge with zero parapet intrusion, zero overlap,
 * and a solid concrete V-bullnose cap where the main and ramp parapets split. */
export function goreApron(k: GeometryBuilder, opts: GoreOpts) {
  const { tip, noseSouth, noseNorth, depth = 1.15, steps = 8 } = opts;
  const parapetH = 1.02;
  const whiteDash: Style = { mat: 'prop', c: hex('#eceae0'), a: [0.8, 0, 0, 0] };
  // Outward unit vector from noseSouth (main edge) toward noseNorth (ramp outer edge) for parapet thickness.
  const ndx = noseNorth[0] - noseSouth[0];
  const ndz = noseNorth[2] - noseSouth[2];
  const nLen = Math.hypot(ndx, ndz) || 1;
  const ox = (ndx / nLen) * 0.42;
  const oz = (ndz / nLen) * 0.42;
  const out = (p: V3, dy = 0): V3 => [p[0] + ox, p[1] + dy, p[2] + oz];
  const tipN: V3 = [tip[0] + (ndx / nLen) * 0.08, tip[1], tip[2] + (ndz / nLen) * 0.08];

  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const s0 = lerpV(tip, noseSouth, t0);
    const s1 = lerpV(tip, noseSouth, t1);
    const n0 = lerpV(tipN, noseNorth, t0);
    const n1 = lerpV(tipN, noseNorth, t1);

    // Asphalt top deck + upward-wound physics mesh.
    k.sheet(asphalt, s0, n0, n1, s1);
    upTriQuad(s0, n0, n1, s1);
    // Soffit underside slab.
    k.sheet(concrete, shiftY(s1, -depth), shiftY(n1, -depth), shiftY(n0, -depth), shiftY(s0, -depth));
    downTriQuad(shiftY(s1, -depth), shiftY(n1, -depth), shiftY(n0, -depth), shiftY(s0, -depth));
    // Dashed white merge/diverge line along flush inner seam (y + 0.014, strictly < 3 cm).
    if (i % 2 === 0) {
      const m0a = lerpV(s0, n0, 0.05);
      const m0b = lerpV(s0, n0, 0.14);
      const m1a = lerpV(s1, n1, 0.05);
      const m1b = lerpV(s1, n1, 0.14);
      k.sheet(whiteDash, shiftY(m0a, 0.014), shiftY(m0b, 0.014), shiftY(m1b, 0.014), shiftY(m1a, 0.014));
    }
    // Sloped outer soffit cheek + NJ parapet + silver top rail strictly OUTSIDE n0..n1.
    k.sheet(concreteDark, shiftY(n0, -depth), shiftY(n1, -depth), out(n1, -0.35), out(n0, -0.35));
    triQuad(shiftY(n0, -depth), shiftY(n1, -depth), out(n1, -0.35), out(n0, -0.35));
    k.sheet(concreteLight, out(n0, -0.35), out(n1, -0.35), out(n1, parapetH), out(n0, parapetH));
    k.sheet(concrete, n0, n1, shiftY(n1, parapetH), shiftY(n0, parapetH));
    k.sheet(concreteLight, shiftY(n0, parapetH), shiftY(n1, parapetH), out(n1, parapetH), out(n0, parapetH));
    upTriQuad(shiftY(n0, parapetH), shiftY(n1, parapetH), out(n1, parapetH), out(n0, parapetH));
    const rail0: V3 = [n0[0] + ox * 0.5, n0[1], n0[2] + oz * 0.5];
    const rail1: V3 = [n1[0] + ox * 0.5, n1[1], n1[2] + oz * 0.5];
    k.sheet(
      silverRail,
      shiftY(rail0, parapetH + 0.28),
      shiftY(rail1, parapetH + 0.28),
      shiftY(rail1, parapetH + 0.37),
      shiftY(rail0, parapetH + 0.37),
    );
    railing(rail0, rail1, 0.42);
  }
  // Solid concrete V-bullnose cap placed cleanly at noseSouth (shifted outward by half parapet thickness).
  const yaw = Math.atan2(ndx, ndz);
  k.at(noseSouth[0] + ox * 0.5, noseSouth[1], noseSouth[2] + oz * 0.5, yaw, () => {
    k.box(concreteLight, 0, -0.35, 0, 0.56, parapetH + 0.35, 0.42);
    solid(k, 0, -0.35, 0, 0.56, parapetH + 0.35, 0.42);
    k.box(yellow, 0, 0.2, 0.23, 0.48, 0.56, 0.05);
    k.box(yellow, 0, 0.2, -0.23, 0.48, 0.56, 0.05);
  });
}

/** Hill Road Flyover (FLY) -> Route 4 EB / Route 3 elevated branch, peeling seamlessly
 * off FLY's opened left parapet (i=89..99) via a curved sloped gore apron, staying west of
 * FLY's lower deck, clearing both Route 4 touchdown ramps by >= 5.2 m with zero V-dip. */
function hillRoadToRoute3(k: GeometryBuilder) {
  const fly = road('FLY');
  const iStart = 89;
  const iEnd = 99;
  const depth = 1.1;
  const parapetH = 1.02;
  const whiteDash: Style = { mat: 'prop', c: hex('#eceae0'), a: [0.8, 0, 0, 0] };

  for (let i = iStart; i < iEnd; i++) {
    const t0 = (i - iStart) / (iEnd - iStart);
    const t1 = (i + 1 - iStart) / (iEnd - iStart);
    const w0 = lerp(0.05, 4.1, t0);
    const w1 = lerp(0.05, 4.1, t1);
    const s0 = beside(fly, i, -fly.hw, 0);
    const s1 = beside(fly, i + 1, -fly.hw, 0);
    const n0 = beside(fly, i, -fly.hw - w0, 0);
    const n1 = beside(fly, i + 1, -fly.hw - w1, 0);
    const o0 = beside(fly, i, -fly.hw - w0 - 0.42, 0);
    const o1 = beside(fly, i + 1, -fly.hw - w1 - 0.42, 0);

    k.sheet(asphalt, s0, n0, n1, s1);
    upTriQuad(s0, n0, n1, s1);
    k.sheet(concrete, shiftY(s1, -depth), shiftY(n1, -depth), shiftY(n0, -depth), shiftY(s0, -depth));
    downTriQuad(shiftY(s1, -depth), shiftY(n1, -depth), shiftY(n0, -depth), shiftY(s0, -depth));
    if (i % 2 === 0) {
      const m0a = beside(fly, i, -fly.hw - 0.25, 0.014);
      const m0b = beside(fly, i, -fly.hw - 0.42, 0.014);
      const m1a = beside(fly, i + 1, -fly.hw - 0.25, 0.014);
      const m1b = beside(fly, i + 1, -fly.hw - 0.42, 0.014);
      k.sheet(whiteDash, m0a, m0b, m1b, m1a);
    }
    k.sheet(concreteDark, shiftY(n0, -depth), shiftY(n1, -depth), shiftY(o1, -0.35), shiftY(o0, -0.35));
    triQuad(shiftY(n0, -depth), shiftY(n1, -depth), shiftY(o1, -0.35), shiftY(o0, -0.35));
    k.sheet(concreteLight, shiftY(o0, -0.35), shiftY(o1, -0.35), shiftY(o1, parapetH), shiftY(o0, parapetH));
    k.sheet(concrete, n0, n1, shiftY(n1, parapetH), shiftY(n0, parapetH));
    k.sheet(concreteLight, shiftY(n0, parapetH), shiftY(n1, parapetH), shiftY(o1, parapetH), shiftY(o0, parapetH));
    upTriQuad(shiftY(n0, parapetH), shiftY(n1, parapetH), shiftY(o1, parapetH), shiftY(o0, parapetH));
    const rail0 = beside(fly, i, -fly.hw - w0 - 0.21, 0);
    const rail1 = beside(fly, i + 1, -fly.hw - w1 - 0.21, 0);
    k.sheet(
      silverRail,
      shiftY(rail0, parapetH + 0.28),
      shiftY(rail1, parapetH + 0.28),
      shiftY(rail1, parapetH + 0.37),
      shiftY(rail0, parapetH + 0.37),
    );
    railing(rail0, rail1, 0.42);
  }
  const bull = beside(fly, iEnd, -fly.hw - 0.21, 0);
  k.at(bull[0], bull[1], bull[2], Math.atan2(-fly.tx[iEnd], -fly.tz[iEnd]), () => {
    k.box(concreteLight, 0, -0.35, 0, 0.56, parapetH + 0.35, 0.42);
    solid(k, 0, -0.35, 0, 0.56, parapetH + 0.35, 0.42);
    k.box(yellow, 0, 0.2, 0.23, 0.48, 0.56, 0.05);
    k.box(yellow, 0, 0.2, -0.23, 0.48, 0.56, 0.05);
  });

  const branchStart = beside(fly, iEnd, -fly.hw - 2.05, 0);
  sweptBridge(
    k,
    [
      branchStart,
      [-150.2, 19.6, -242.0],
      [-148.5, 19.6, -272.0],
      [-144.0, 19.6, -298.0],
      [-134.0, 19.0, -316.0],
      [-110.0, 17.6, -323.0],
      [-64.0, 16.4, -323.0],
      [-24.0, 15.7, -321.8],
      [4.0, 15.35, -321.25],
    ],
    {
      halfW: 2.05,
      depth,
      steps: 44,
      pierEvery: 6,
      accent: turquoise,
      baseY: 3.6,
      abutmentH: 0,
      skipPier: (x, z) => x > -164 && x < -120 && z > -314,
    },
  );
  goreApron(k, {
    tip: [32, 15.35, -319.2],
    noseSouth: [4, 15.35, -319.2],
    noseNorth: [4, 15.35, -323.3],
  });
}

/** Blue Hong Kong trunk-road overhead A-frame gantry spanning a carriageway along local x. */
function trunkGantry(k: GeometryBuilder, x: number, y: number, z: number, yaw: number, span: number, board: string) {
  k.at(x, y, z, yaw, () => {
    for (const s of [-1, 1]) {
      k.box(silverRail, s * (span / 2), 0, 0, 0.42, 6.2, 0.42);
      solid(k, s * (span / 2), 0, 0, 0.42, 6.2, 0.42);
    }
    k.box(silverRail, 0, 5.55, 0, span + 0.5, 0.52, 0.46);
    k.box(gantryBlue, 0, 4.45, -0.28, Math.min(span - 1.2, 11.4), 1.9, 0.16);
    k.at(0, 5.4, -0.38, Math.PI, () => nameBoard(k, board, 0, 0, 0, Math.min(span - 1.6, 10.8), 1.6));
  });
}

const openNorth = (x: number) =>
  (x >= 4 && x <= 32) ||
  (x >= 104 && x <= 130) ||
  (x >= 334 && x <= 362) ||
  (x >= 548 && x <= 574) ||
  (x >= 768 && x <= 793);
const openSouth = (x: number) => (x >= 12 && x <= 38) || (x >= 436 && x <= 464);

/** The elevated road above Connaught Road West (Route 4), swept as a main 4-lane viaduct
 * splitting into twin parallel western touchdown ramps inserted into their respective
 * north (EB) and south (WB) sides of CRW, with open merge/diverge gores on both sides. */
export function routeFour(k: GeometryBuilder) {
  const r = road('CRW');
  const rampStart = r.x.findIndex((x) => x > -274);
  const start = r.x.findIndex((x) => x > -68);
  const whiteLine: Style = { mat: 'prop', c: hex('#eceae0'), a: [0.8, 0, 0, 0] };

  // Twin parallel western touchdown ramps (side = -1 north EB, +1 south WB) inserted inside CRW.
  const rampProfile = (i: number) => {
    const u = clamp((i - rampStart) / Math.max(1, start - rampStart));
    const deckY = 0.025 + 11.725 * smooth(0, 0.85, u);
    const boxD = lerp(0.32, 1.95, smooth(0.15, 0.65, u));
    const spread = smooth(0.28, 1.0, u);
    const latMag = lerp(6.2, 3.74, spread);
    const hw = lerp(1.55, 3.46, spread);
    const sofW = Math.max(0.5, hw - 0.8 * smooth(0.15, 0.65, u));
    const wallT = lerp(0.25, 0.4, smooth(0.2, 0.6, u));
    const wallH = lerp(0, 1.0, clamp(u / 0.08));
    const innerH = lerp(wallH, 0.85, smooth(0.8, 1.0, u));
    return { u, deckY, soffitY: deckY - boxD, latMag, hw, sofW, wallT, wallH, innerH };
  };

  for (const side of [-1, 1] as const) {
    const pAtR = (i: number, off: number, y: number) => beside(r, i, side * rampProfile(i).latMag + off, y);
    for (let i = rampStart; i < start; i++) {
      const pa = rampProfile(i);
      const pb = rampProfile(i + 1);
      const deckQuad = (style: Style, o0a: number, o1a: number, o0b: number, o1b: number, ya: number, yb: number) => {
        k.sheet(style, pAtR(i, o0a, ya), pAtR(i + 1, o0b, yb), pAtR(i + 1, o1b, yb), pAtR(i, o1a, ya));
      };
      deckQuad(concrete, -pa.sofW, pa.sofW, -pb.sofW, pb.sofW, pa.soffitY, pb.soffitY);
      deckQuad(asphalt, -pa.hw, pa.hw, -pb.hw, pb.hw, pa.deckY, pb.deckY);
      upTriQuad(
        pAtR(i, -pa.hw, pa.deckY),
        pAtR(i, pa.hw, pa.deckY),
        pAtR(i + 1, pb.hw, pb.deckY),
        pAtR(i + 1, -pb.hw, pb.deckY),
      );
      downTriQuad(
        pAtR(i, -pa.sofW, pa.soffitY),
        pAtR(i + 1, -pb.sofW, pb.soffitY),
        pAtR(i + 1, pb.sofW, pb.soffitY),
        pAtR(i, pa.sofW, pa.soffitY),
      );
      for (const e of [-1, 1]) {
        deckQuad(
          whiteLine,
          e * (pa.hw - 0.14),
          e * (pa.hw - 0.28),
          e * (pb.hw - 0.14),
          e * (pb.hw - 0.28),
          pa.deckY + 0.02,
          pb.deckY + 0.02,
        );
        const isInner = e === -side;
        const wTa = isInner ? Math.min(pa.wallT, 0.28) : pa.wallT;
        const wTb = isInner ? Math.min(pb.wallT, 0.28) : pb.wallT;
        const hA = isInner ? pa.innerH : pa.wallH;
        const hB = isInner ? pb.innerH : pb.wallH;
        const outA = pa.hw + wTa;
        const outB = pb.hw + wTb;
        // Sloped soffit cheek closing the box girder cleanly.
        k.sheet(
          concreteDark,
          pAtR(i, e * pa.sofW, pa.soffitY),
          pAtR(i + 1, e * pb.sofW, pb.soffitY),
          pAtR(i + 1, e * outB, pb.deckY - 0.55),
          pAtR(i, e * outA, pa.deckY - 0.55),
        );
        triQuad(
          pAtR(i, e * pa.sofW, pa.soffitY),
          pAtR(i + 1, e * pb.sofW, pb.soffitY),
          pAtR(i + 1, e * outB, pb.deckY - 0.55),
          pAtR(i, e * outA, pa.deckY - 0.55),
        );
        if (Math.max(pa.deckY, pb.deckY) >= 0.35) {
          const cap = (
            o0a: number,
            o0b: number,
            y0a: number,
            y0b: number,
            o1a: number,
            o1b: number,
            y1a: number,
            y1b: number,
          ) => {
            k.sheet(
              concreteLight,
              pAtR(i, e * o0a, y0a),
              pAtR(i + 1, e * o0b, y0b),
              pAtR(i + 1, e * o1b, y1b),
              pAtR(i, e * o1a, y1a),
            );
            triQuad(pAtR(i, e * o0a, y0a), pAtR(i + 1, e * o0b, y0b), pAtR(i + 1, e * o1b, y1b), pAtR(i, e * o1a, y1a));
          };
          cap(outA, outB, pa.deckY - 0.55, pb.deckY - 0.55, outA, outB, pa.deckY + hA, pb.deckY + hB);
          cap(pa.hw, pb.hw, pa.deckY, pb.deckY, pa.hw, pb.hw, pa.deckY + hA, pb.deckY + hB);
          cap(pa.hw, pb.hw, pa.deckY + hA, pb.deckY + hB, outA, outB, pa.deckY + hA, pb.deckY + hB);
          if (!isInner) {
            k.sheet(
              silverRail,
              pAtR(i, e * (pa.hw + wTa * 0.5), pa.deckY + hA + 0.31),
              pAtR(i + 1, e * (pb.hw + wTb * 0.5), pb.deckY + hB + 0.31),
              pAtR(i + 1, e * (pb.hw + wTb * 0.5), pb.deckY + hB + 0.39),
              pAtR(i, e * (pa.hw + wTa * 0.5), pa.deckY + hA + 0.39),
            );
            railing(pAtR(i, e * (pa.hw + wTa * 0.5), pa.deckY), pAtR(i + 1, e * (pb.hw + wTb * 0.5), pb.deckY), 0.42);
          } else {
            railing(pAtR(i, e * (pa.hw + wTa * 0.5), pa.deckY), pAtR(i + 1, e * (pb.hw + wTb * 0.5), pb.deckY), 0.3);
          }
          // Solid abutment retaining walls under the low touchdown ramp (0.35 <= deckY < 5.0 m).
          if (Math.max(pa.deckY, pb.deckY) < 5.0) {
            cap(outA, outB, -0.6, -0.6, outA, outB, pa.deckY - 0.55, pb.deckY - 0.55);
          }
        }
      }
    }
    // Flush ground-level asphalt transition apron blending each ramp seamlessly into CRW's carriageway.
    const apronEnd = Math.max(4, rampStart - 8);
    for (let i = apronEnd; i < rampStart; i++) {
      const t0 = (i - apronEnd) / (rampStart - apronEnd);
      const t1 = (i + 1 - apronEnd) / (rampStart - apronEnd);
      const i0 = side * lerp(4.5, 4.65, t0);
      const o0 = side * lerp(7.8, 7.75, t0);
      const i1 = side * lerp(4.5, 4.65, t1);
      const o1 = side * lerp(7.8, 7.75, t1);
      k.sheet(
        asphalt,
        beside(r, i, Math.min(i0, o0), 0.025),
        beside(r, i, Math.max(i0, o0), 0.025),
        beside(r, i + 1, Math.max(i1, o1), 0.025),
        beside(r, i + 1, Math.min(i1, o1), 0.025),
      );
    }
  }

  // Shared central hammerhead piers between CRW's traffic lanes supporting the twin western ramps.
  for (let i = rampStart + 10; i < start - 4; i += 14) {
    const pa = rampProfile(i);
    if (pa.deckY < 5.0) continue;
    const x = r.x[i];
    const z = r.z[i];
    if (roadsNear(x, z, 18).some((n) => n.road !== r && n.d < n.road.hw + 8) || roadsNear(x, z, 6.5, true).length)
      continue;
    const colH = Math.max(0.6, pa.soffitY + 0.3);
    const beamW = Math.min(13.8, 2 * (pa.latMag + pa.hw * 0.35));
    k.at(x, r.y[i] - 0.3, z, Math.atan2(-r.tz[i], r.tx[i]), () => {
      k.box(concreteLight, 0, 0, 0, 1.35, colH, 1.35);
      solid(k, 0, 0, 0, 1.35, colH, 1.35);
      k.box(concreteLight, 0, colH - 0.65, 0, 1.75, 0.65, beamW);
      solid(k, 0, colH - 0.65, 0, 1.75, 0.65, beamW);
      for (const s of [-1, 1]) k.box(turquoise, s * 0.69, 0.4, 0, 0.09, Math.max(0.4, colH - 1.1), 0.28);
    });
  }

  // Main elevated 4-lane viaduct east of the western split (i >= start).
  const deckY = 11.75;
  const soffitY = deckY - 1.95;
  const hw = 7.2;
  const sofW = hw - 0.8;
  const outW = hw + 0.4;
  const pAt = (i: number, off: number, y: number) => beside(r, i, off, y);

  for (let i = start; i < r.n - 1; i++) {
    const strip = (style: Style, oa: number, ya: number, ob: number, yb: number) => {
      k.sheet(style, pAt(i, oa, ya), pAt(i + 1, oa, yb), pAt(i + 1, ob, yb), pAt(i, ob, ya));
    };
    const deckQuad = (style: Style, o0: number, o1: number, y: number) => {
      k.sheet(style, pAt(i, o0, y), pAt(i + 1, o0, y), pAt(i + 1, o1, y), pAt(i, o1, y));
    };
    // Continuous bottom soffit + asphalt top deck.
    deckQuad(concrete, -sofW, sofW, soffitY);
    deckQuad(asphalt, -hw, hw, deckY);
    upTriQuad(pAt(i, -hw, deckY), pAt(i, hw, deckY), pAt(i + 1, hw, deckY), pAt(i + 1, -hw, deckY));
    downTriQuad(pAt(i, -sofW, soffitY), pAt(i + 1, -sofW, soffitY), pAt(i + 1, sofW, soffitY), pAt(i, sofW, soffitY));
    // White edge lines + central concrete Jersey median divider on the main 4-lane viaduct.
    for (const s of [-1, 1]) deckQuad(whiteLine, s * (hw - 0.16), s * (hw - 0.32), deckY + 0.02);
    k.sheet(
      concreteLight,
      pAt(i, -0.28, deckY),
      pAt(i + 1, -0.28, deckY),
      pAt(i + 1, -0.28, deckY + 0.85),
      pAt(i, -0.28, deckY + 0.85),
    );
    k.sheet(
      concreteLight,
      pAt(i, 0.28, deckY),
      pAt(i + 1, 0.28, deckY),
      pAt(i + 1, 0.28, deckY + 0.85),
      pAt(i, 0.28, deckY + 0.85),
    );
    k.sheet(
      concreteLight,
      pAt(i, -0.28, deckY + 0.85),
      pAt(i + 1, -0.28, deckY + 0.85),
      pAt(i + 1, 0.28, deckY + 0.85),
      pAt(i, 0.28, deckY + 0.85),
    );
    upTriQuad(
      pAt(i, -0.28, deckY + 0.85),
      pAt(i + 1, -0.28, deckY + 0.85),
      pAt(i + 1, 0.28, deckY + 0.85),
      pAt(i, 0.28, deckY + 0.85),
    );
    triQuad(
      pAt(i, -0.28, deckY),
      pAt(i + 1, -0.28, deckY),
      pAt(i + 1, -0.28, deckY + 0.85),
      pAt(i, -0.28, deckY + 0.85),
    );
    triQuad(pAt(i, 0.28, deckY), pAt(i + 1, 0.28, deckY), pAt(i + 1, 0.28, deckY + 0.85), pAt(i, 0.28, deckY + 0.85));
    // Sloped box-girder webs + concrete NJ parapets + silver top rails (open at north & south gores).
    for (const s of [-1, 1]) {
      const skipWall = (s < 0 && openNorth(r.x[i])) || (s > 0 && openSouth(r.x[i]));
      const cap = (o0: number, y0: number, o1: number, y1: number) => {
        k.sheet(concreteLight, pAt(i, s * o0, y0), pAt(i + 1, s * o0, y0), pAt(i + 1, s * o1, y1), pAt(i, s * o1, y1));
        triQuad(pAt(i, s * o0, y0), pAt(i + 1, s * o0, y0), pAt(i + 1, s * o1, y1), pAt(i, s * o1, y1));
      };
      k.sheet(
        concreteDark,
        pAt(i, s * sofW, soffitY),
        pAt(i + 1, s * sofW, soffitY),
        pAt(i + 1, s * outW, deckY - 0.55),
        pAt(i, s * outW, deckY - 0.55),
      );
      triQuad(
        pAt(i, s * sofW, soffitY),
        pAt(i + 1, s * sofW, soffitY),
        pAt(i + 1, s * outW, deckY - 0.55),
        pAt(i, s * outW, deckY - 0.55),
      );
      if (!skipWall) {
        cap(outW, deckY - 0.55, outW, deckY + 1.0);
        cap(hw, deckY, hw, deckY + 1.0);
        cap(hw, deckY + 1.0, outW, deckY + 1.0);
        strip(silverRail, s * (hw + 0.2), deckY + 1.31, s * (hw + 0.2), deckY + 1.39);
        railing(pAt(i, s * (hw + 0.2), deckY), pAt(i + 1, s * (hw + 0.2), deckY), 0.42);
      }
    }
    // Periodic twin-arm median streetlights on top deck (skip beneath Arc 2/3 overpasses).
    if (i % 14 === 4 && Math.abs(r.x[i] - 116) > 10 && Math.abs(r.x[i] - 368) > 10) {
      const p = pAt(i, 0, deckY + 0.85);
      k.at(p[0], p[1], p[2], Math.atan2(-r.tz[i], r.tx[i]), () => {
        k.box(silverRail, 0, 0, 0, 0.12, 5.4, 0.12);
        k.box(silverRail, 0, 5.34, 0, 0.1, 0.09, 3.6);
        for (const s of [-1, 1]) k.box(lampGlow, 0, 5.26, s * 1.75, 0.25, 0.09, 0.55);
      });
    }
  }
  const shaft = new CylinderGeometry(0.75, 0.75, 8.2, 10);
  const capital = new CylinderGeometry(1.8, 0.75, 1.4, 10);
  for (let i = start + 8; i < r.n - 3; i += 15) {
    const x = r.x[i],
      z = r.z[i];
    if (roadsNear(x, z, 20).some((n) => n.road !== r && n.d < n.road.hw + 12) || roadsNear(x, z, 6.5, true).length)
      continue;
    // Teal stripes west of Eastern St; red vertical accent stripes along Sun Yat Sen Memorial Park.
    const stripe = x >= 360 && x <= 580 ? parkRed : turquoise;
    k.at(x, r.y[i], z, Math.atan2(-r.tz[i], r.tx[i]), () => {
      k.box(concrete, 0, -0.3, 0, 5, 0.55, 1.8);
      solid(k, 0, -0.3, 0, 5, 0.55, 1.8);
      k.add(concreteLight, shaft, new Matrix4().makeTranslation(0, 4.35, 0));
      k.add(concreteLight, capital, new Matrix4().makeTranslation(0, 9.1, 0));
      roundPost(k, 0, 0.25, 0, 0.75, 9.55);
      k.box(concrete, 0, 9.4, 0, 3.8, 0.4, 7.6);
      k.box(stripe, 0, 8.55, 0, 1.65, 0.34, 1.65);
      for (const s of [-1, 1]) k.box(stripe, s * 0.76, 0.25, 0, 0.09, 9.2, 0.17);
    });
  }
  // Straddling concrete portal bents where Hill Road Flyover passes under Route 4 (solid boxes, not roundPost).
  for (const bx of [-128, -76]) {
    let bi = start;
    for (let i = 0; i < r.n; i++) if (Math.abs(r.x[i] - bx) < Math.abs(r.x[bi] - bx)) bi = i;
    const tx = r.tx[bi];
    const tz = r.tz[bi];
    const legClear = (ox: number) => {
      const lx = r.x[bi] + tz * ox;
      const lz = r.z[bi] - tx * ox;
      return !roadsNear(lx, lz, 9).some((n) => n.d < n.road.hw + 1.4) && !roadsNear(lx, lz, 7, true).length;
    };
    if (!legClear(-13.2) || !legClear(13.2)) continue;
    k.at(r.x[bi], r.y[bi], r.z[bi], Math.atan2(tx, tz), () => {
      for (const s of [-1, 1]) {
        const ox = s * 13.2;
        k.box(concreteLight, ox, -0.4, 0, 1.5, 10.2, 1.8);
        solid(k, ox, -0.4, 0, 1.5, 10.2, 1.8);
        k.box(turquoise, ox, 0.4, s * 0.76, 0.34, 8.8, 0.08);
      }
      k.box(concreteLight, 0, 8.85, 0, 28.0, 1.05, 1.9);
      solid(k, 0, 8.85, 0, 28.0, 1.05, 1.9);
    });
  }
  // Hill Road Flyover -> Route 4 EB / Route 3 elevated branch merging at gore x=4..32.
  hillRoadToRoute3(k);
  // Route 4 Eastbound Exit 8A off-ramp snapped seamlessly to Route 4's curved north edge (x=548..664).
  const iTip = r.x.findIndex((x) => x >= 548);
  const iNose = r.x.findIndex((x) => x >= 574);
  const eTip = beside(r, iTip, -7.2, 11.75);
  const eNoseS = beside(r, iNose, -7.2, 11.75);
  const eNoseN = beside(r, iNose, -12.2, 11.75);
  const eMid: V3 = [(eNoseS[0] + eNoseN[0]) / 2, eNoseS[1], (eNoseS[2] + eNoseN[2]) / 2];
  goreApron(k, { tip: eTip, noseSouth: eNoseS, noseNorth: eNoseN, depth: 1.15 });
  sweptBridge(k, [eMid, [594, 11.6, -335.5], [618, 6.4, -342.5], [644, 3.64, -342.0], [664, 3.64, -337.5]], {
    halfW: 2.5,
    depth: 1.15,
    steps: 24,
    pierEvery: 6,
    accent: parkRed,
    baseY: 3.6,
    abutmentH: 4.2,
  });
  // Waterfront slip road linking Exit 8A touchdown (x=664) smoothly into Rumsey St Flyover EB on-ramp (x=696).
  k.sheet(asphalt, [662, 3.63, -340.5], [700, 3.63, -337.0], [700, 3.63, -331.0], [662, 3.63, -334.5]);
  triQuad([662, 3.63, -340.5], [700, 3.63, -337.0], [700, 3.63, -331.0], [662, 3.63, -334.5]);

  // Rumsey Street Flyover Eastbound On-Ramp (林士街天橋上橋位, x=696..793) merging onto Route 4 north edge.
  const riNose = r.x.findIndex((x) => x >= 768);
  const riTip = r.x.findIndex((x) => x >= 793);
  const rNoseS = beside(r, riNose, -7.2, 11.75);
  const rNoseN = beside(r, riNose, -12.2, 11.75);
  const rTip = beside(r, riTip, -7.2, 11.75);
  const rMid: V3 = [(rNoseS[0] + rNoseN[0]) / 2, rNoseS[1], (rNoseS[2] + rNoseN[2]) / 2];
  goreApron(k, { tip: rTip, noseSouth: rNoseS, noseNorth: rNoseN, depth: 1.15 });
  sweptBridge(k, [[696, 3.64, -334.0], [718, 5.2, -327.0], [742, 11.4, -318.2], rMid], {
    halfW: 2.5,
    depth: 1.15,
    steps: 24,
    pierEvery: 6,
    accent: turquoise,
    baseY: 3.6,
    abutmentH: 4.2,
    skipPier: (x, z) => (x > 756 && x < 772) || z > -312,
  });

  // Closed concrete bulkhead cap + red/white water-filled barriers at eastern end of Route 4 (x~858).
  const endI = r.x.findIndex((x) => x >= 858);
  if (endI > start) {
    const capP = beside(r, endI, 0, deckY);
    const capYaw = Math.atan2(r.tx[endI], r.tz[endI]);
    k.at(capP[0], capP[1], capP[2], capYaw, () => {
      k.box(concreteLight, 0, -1.95, 0, hw * 2 + 0.8, 2.95, 0.7);
      solid(k, 0, -1.95, 0, hw * 2 + 0.8, 2.95, 0.7);
      const redBarrier: Style = { mat: 'prop', c: hex('#d9461f'), a: [0.45, 0, 0, 0] };
      const whiteBarrier: Style = { mat: 'prop', c: hex('#e9e7de'), a: [0.45, 0, 0, 0] };
      for (let b = -6; b <= 6; b += 1.5) {
        k.box(Math.round(b / 1.5) % 2 === 0 ? redBarrier : whiteBarrier, b, 0, -0.8, 1.38, 0.9, 0.45);
      }
      solid(k, 0, 0, -0.8, hw * 2, 1.0, 0.6);
    });
  }

  // Overhead blue HK trunk-road A-frame gantries snapped squarely at 90 degrees across Route 4.
  for (const [gx, board] of [
    [-42, '中區 [4] 九龍(西) [3]'],
    [180, '中區 [4] 九龍(西) [3]'],
    [320, '中區 [4] 九龍(西) [3]'],
    [490, '中區 [4] 九龍(西) [3]'],
    [720, '林士街天橋 [4] 中區'],
  ] as const) {
    let bi = start;
    for (let i = 0; i < r.n; i++) if (Math.abs(r.x[i] - gx) < Math.abs(r.x[bi] - gx)) bi = i;
    trunkGantry(k, r.x[bi], r.y[bi] + 11.75, r.z[bi], Math.atan2(r.tx[bi], r.tz[bi]), 14.8, board);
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
  const n = 48;
  const track = Array.from({ length: n + 1 }, (_, i) => {
    const [v, t] = [curve.getPointAt(i / n), curve.getTangentAt(i / n)];
    // the yard is as high as the pavement, so the track climbs a kerb on its way in
    const y = 4.4 + KERB * clamp((-v.z - 255) / 3);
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

/** Double-decker Hong Kong tram silhouette parked on a stabling yard track along local x. */
export function parkedTram(k: GeometryBuilder, x: number, y: number, z: number, liveryHex: string) {
  const body: Style = { mat: 'prop', c: hex(liveryHex), a: [0.45, 0.2, 0, 0] };
  const cream: Style = { mat: 'prop', c: hex('#ece8dc'), a: [0.6, 0.1, 0, 0] };
  k.at(x, y, z, 0, () => {
    k.box(rubber, 0, 0, 0, 8.6, 0.52, 1.86);
    k.box(body, 0, 0.48, 0, 9.2, 1.75, 2.02);
    k.box(cream, 0, 2.23, 0, 9.26, 0.22, 2.08);
    k.box(body, 0, 2.45, 0, 9.0, 1.62, 1.98);
    k.box(cream, 0, 4.07, 0, 9.15, 0.24, 2.06);
    // Recessed side windows on both decks.
    for (const s of [-1, 1]) {
      for (const wx of [-3.2, -1.6, 0, 1.6, 3.2]) {
        k.box(glassDark, wx, 0.92, s * 1.02, 1.25, 0.92, 0.06);
        k.box(glassDark, wx, 2.75, s * 1.0, 1.25, 0.9, 0.06);
      }
    }
    // Roof pantograph frame.
    k.box(steel, 0, 4.31, 0, 1.1, 0.12, 0.9);
    k.box(steel, 0, 4.43, 0, 0.12, 1.1, 0.65);
    solid(k, 0, 0, 0, 9.2, 4.3, 2.05);
    solid(k, 0, 4.31, 0, 1.1, 0.12, 0.9);
  });
}

function depot(k: GeometryBuilder) {
  // Keep yard slab matching tests/unit/transit.test.ts (hx > 40, z+hz < -259, x+hx < -205).
  k.box(concrete, -247, 3, -270.5, 82, 1.56, 14);
  solid(k, -247, 3, -270.5, 82, 1.56, 14);
  k.box(concrete, -229, 3, -280, 46, 1.56, 12);
  solid(k, -229, 3, -280, 46, 1.56, 12);
  const deck = 4.56;

  // Double-height light blue-grey corrugated main tram shed (east half, x=-248..-208, z=-285.5..-264.5).
  k.box(concreteLight, -228, deck, -285.5, 40, 2.8, 0.55);
  solid(k, -228, deck, -285.5, 40, 2.8, 0.55);
  k.box(shedWall, -228, deck + 2.8, -285.5, 40, 5.4, 0.45);
  solid(k, -228, deck + 2.8, -285.5, 40, 5.4, 0.45);
  // Shed roof deck with clerestory sawtooth glazing bays and reddish fascia trim.
  k.box(shedRoof, -228, deck + 8.2, -275, 41, 0.55, 22);
  solid(k, -228, deck + 8.2, -275, 41, 0.55, 22);
  k.box(red, -228, deck + 8.05, -264.0, 41.2, 0.36, 0.35);
  k.box(red, -228, deck + 8.05, -286.0, 41.2, 0.36, 0.35);
  for (let bx = -242; bx <= -214; bx += 7) {
    k.box(glassDark, bx, deck + 8.75, -275, 3.6, 0.95, 19.6);
    solid(k, bx, deck + 8.75, -275, 3.6, 0.95, 19.6);
    k.box(shedRoof, bx + 1.9, deck + 9.2, -275, 1.2, 0.45, 20.0);
    solid(k, bx + 1.9, deck + 9.2, -275, 1.2, 0.45, 20.0);
  }
  // Exposed structural steel trusses & shed columns along south and north edges.
  for (const x of [-246, -234, -222, -210]) {
    for (const z of [-284, -265.5]) {
      k.box(steel, x, deck, z, 0.42, 8.2, 0.42);
      solid(k, x, deck, z, 0.42, 8.2, 0.42);
    }
    k.box(steel, x, deck + 7.6, -274.75, 0.25, 0.42, 18.8);
  }
  // Giant HONGKONG TRAMWAYS LIMITED fascia boards on both south (CRW) and north (Fung Mat) sides.
  k.at(-228, deck + 5.7, -263.8, 0, () => nameBoard(k, '香港電車有限公司', 0, 0, 0, 14.5, 1.8));
  k.at(-228, deck + 5.7, -286.2, Math.PI, () => nameBoard(k, '香港電車有限公司', 0, 0, 0, 14.5, 1.8));

  // 2-storey white/grey Tramways Admin Office Wing at east end (x=-209..-205, z=-281..-269).
  k.box(concreteLight, -208.5, deck, -275, 5.2, 7.2, 12.2);
  solid(k, -208.5, deck, -275, 5.2, 7.2, 12.2);
  k.box(glassDark, -205.8, deck + 4.1, -275, 0.14, 1.85, 10.0);
  k.box(glassDark, -205.8, deck + 1.3, -275, 0.14, 1.55, 6.2);

  // Open-air concrete stabling yard (west half, x=-286..-248, z=-277..-264) with perimeter walls & catenary.
  k.box(concreteLight, -267, deck, -277.3, 38, 2.35, 0.42);
  solid(k, -267, deck, -277.3, 38, 2.35, 0.42);
  for (const x of [-282, -266, -250]) {
    for (const z of [-276.5, -264.5]) {
      k.box(steel, x, deck, z, 0.16, 5.8, 0.16);
      solid(k, x, deck, z, 0.16, 5.8, 0.16);
    }
    k.box(steel, x, deck + 5.65, -270.5, 0.12, 0.12, 12.2);
  }
  // 5 parallel steel stabling tracks + 4 classic HK double-decker trams parked in the yard.
  for (const tz of [-267.0, -269.6, -272.2, -274.8]) {
    for (const s of [-0.53, 0.53]) {
      k.box(steel, -266, deck + 0.02, tz + s, 38, 0.04, 0.09);
    }
    wire(k, [-284, deck + 5.5, tz], [-248, deck + 5.5, tz]);
  }
  parkedTram(k, -274, deck, -267.0, '#1e5b42');
  parkedTram(k, -259, deck, -269.6, '#b02e26');
  parkedTram(k, -272, deck, -272.2, '#285a8e');
  parkedTram(k, -260, deck, -274.8, '#c99722');

  // Whitty Street Tram Terminus regulator kiosk & green shelter along the north kerb of DVR.
  k.at(-179.4, 4.4, -240.5, -0.447, () => {
    k.box(concreteLight, 0, 0, 0, 4, 2.7, 1.7);
    solid(k, 0, 0, 0, 4, 2.7, 1.7);
    k.box(turquoise, 0, 2.7, 0, 4.4, 0.25, 2.1);
    solid(k, 0, 2.7, 0, 4.4, 0.25, 2.1);
    k.box(glassDark, 0, 1.1, 0.87, 2.8, 1.1, 0.12);
    // Adjacent green tramways waiting shelter.
    k.box(turquoise, 6, 2.55, 0, 7, 0.22, 1.6);
    solid(k, 6, 2.55, 0, 7, 0.22, 1.6);
    for (const sx of [2.8, 6, 9.2]) {
      k.box(turquoise, sx, 0, 0, 0.14, 2.55, 0.14);
      solid(k, sx, 0, 0, 0.14, 2.55, 0.14);
    }
  });

  // a short ramp from the road up to the yard
  k.quad(concrete, [-290, 4.435, -262.2], [-264, 4.435, -262.2], [-264, 4.595, -263.5], [-290, 4.595, -263.5]);
  triQuad([-290, 4.435, -262.2], [-264, 4.435, -262.2], [-264, 4.595, -263.5], [-290, 4.595, -263.5]);
  k.box(concrete, -277, 4.4, -264, 26, 0.195, 1);
  solid(k, -277, 4.4, -264, 26, 0.195, 1);
  siding(k, [
    [-258, -251.5],
    [-272, -254],
    [-280, -263],
    [-270, -270],
    [-255, -271],
    [-248, -271],
  ]);
  siding(k, [
    [-268, -249.5],
    [-282, -253],
    [-286, -264],
    [-276, -274],
    [-255, -275],
    [-248, -275],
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
