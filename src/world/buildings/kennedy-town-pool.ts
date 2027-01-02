/** Kennedy Town Swimming Pool. The wide end faces Sai Cheung Street North.
 * The zinc skin opens over the outdoor pools and narrows to a sheltered seating area. */
import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, Vector3 } from 'three/webgpu';

import { hex, type GeometryBuilder, type RGB, type V3 } from '../../core/geometry/geometry-builder';
import { lerp, smooth } from '../../core/rng';
import { roundPost, solid, triShape } from '../colliders';
import { fromPraya, PRAYA } from '../praya';
import { move, paint } from './arch';
import type { Footprint } from './city';
import { metal } from './facade';
import { nameBoard } from './name-board';

const START = 72;
const END = 78;
const DECK = 7.2;
const SOFFIT = 4.95;
const north = (x: number) => -45 - 0.105 * x;
const south = (x: number) => -15.9 - 0.374 * x;

export function inPoolSite(x: number, z: number) {
  const { u, v } = fromPraya(x, z);
  const t = u - START;
  return t >= -8 && t <= END + 5 && v >= north(t) - 4 && v <= south(t) + 4;
}

const zinc = hex('#829096');
const shade = hex('#435561');
const skylight = hex('#c4dfe3');
const windowTint = hex('#337389');
const coping = hex('#d3dcd6');
const silver = metal('#c7d1d2', 0.35, 0.48);
const seam = metal('#55626c');
const dark = metal('#293841', 0.62, 0.26);
const glow = paint('#ffebbd', 0.4, 0, 1.3);
const arch = (x: number) => Math.sin(Math.PI * Math.pow(Math.max(0, (x - 30) / (END - 30)), 0.82));

/** The first and last stations roll in at the corners. A single shared profile
 * runs through the glazing so neither the mullions nor the seams close a gap. */
function section(x: number): V3[] {
  const inset = Math.max(0, 4 - Math.min(x, END - x));
  const turn = 0.8 * (4 - Math.sqrt(16 - inset * inset));
  const n = north(x) + turn;
  const s = south(x) - turn;
  const mid = (s + n) / 2;
  const rise = arch(x);
  const crown = 9.4 + rise * 9.7 - 2.2 * smooth(57, 78, x);
  const lip = lerp(8.45, crown - 0.8, smooth(30, 41, x));
  const high = lerp(9.3 + 1.8 * Math.sin(Math.PI * Math.min(x / 30, 1)), crown - 0.8, smooth(30, 41, x));
  const a = Math.min(2.3, (s - n) * 0.23);
  const edge = (z: number, h: number, f: number): V3[] => [
    [x, SOFFIT, z + f * a * 0.85],
    [x, 5.25, z + f * a * 0.25],
    [x, 6.34, z],
    [x, lerp(6.34, h, 0.28), z + f * a * 0.035],
    [x, lerp(6.34, h, 0.84), z + f * a * 0.54],
    [x, h, z + f * a],
  ];
  return [...edge(n, lip, 1), [x, crown, mid], ...edge(s, high, -1).toReversed()];
}

const vector = (p: V3) => new Vector3(...p);
const floor = (p: V3): V3 => [p[0], DECK, p[2]];
const slide = (a: V3, b: V3, f: number): V3 => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];

/** Keep the entire load-bearing skin in the building size class. A row of separate narrow
 * quads would disappear like railings when the camera moves back across the street. */
function shell(k: GeometryBuilder) {
  const points: number[] = [];
  const colours: number[] = [];
  const normals: number[] = [];
  const cuts = [0, 0.4, 1, 2, 3, ...Array.from({ length: 36 }, (_, i) => 4 + 2 * i), 75, 76, 77, 77.6, END];
  const rings = cuts.map(section);
  const surface = rings.map((r, i) =>
    r.map((_, m) => {
      const along = vector(rings[Math.min(i + 1, rings.length - 1)][m]).sub(vector(rings[Math.max(0, i - 1)][m]));
      const across = vector(r[(m + 1) % r.length]).sub(vector(r[(m + r.length - 1) % r.length]));
      return across.cross(along).normalize().toArray();
    }),
  );
  const triangle = (a: V3, b: V3, c: V3, colour: RGB, ns?: V3[]) => {
    points.push(...a, ...b, ...c);
    colours.push(...colour, ...colour, ...colour);
    if (ns) for (const n of ns) normals.push(...n);
    else {
      const n = vector(b)
        .sub(vector(a))
        .cross(vector(c).sub(vector(a)))
        .normalize();
      for (let i = 0; i < 3; i++) normals.push(n.x, n.y, n.z);
    }
  };
  const quad = (a: V3, b: V3, c: V3, d: V3, colour: RGB, ns?: V3[]) => {
    triangle(a, b, c, colour, ns?.slice(0, 3));
    triangle(a, c, d, colour, ns && [ns[0], ns[2], ns[3]]);
  };
  for (let i = 0; i < rings.length - 1; i++) {
    const p = rings[i],
      q = rings[i + 1],
      x = cuts[i];
    const outdoor = x >= 4 && x < 30;
    for (let m = 0; m < p.length; m++) {
      const next = (m + 1) % p.length;
      const roof = m === 5 || m === 6;
      const pane = (m === 3 || m === 8) && x >= 34 && x < 72;
      const light = roof && x >= 36 && x < 68;
      const colour = pane ? windowTint : light ? skylight : m === 12 ? shade : zinc;
      const a = p[m],
        b = p[next],
        c = q[next],
        d = q[m];
      if (outdoor && roof) {
        quad(floor(a), floor(b), floor(c), floor(d), coping);
        if (x === 4) quad(a, b, floor(b), floor(a), shade);
        if (cuts[i + 1] === 30) quad(d, floor(d), floor(c), c, shade);
        continue;
      }
      quad(a, b, c, d, colour, [surface[i][m], surface[i][next], surface[i + 1][next], surface[i + 1][m]]);
      if (m === 12 || x < 4 || x > 74) continue;
      // Offset along the outward normal to keep the ribs on the curved skin.
      const lift = (v: V3, j: number): V3 => vector(v).addScaledVector(vector(surface[i][j]), 0.045).toArray();
      const pa = lift(a, m),
        pb = lift(b, next);
      const f = pane || light ? 0.061 : 0.025;
      k.sheet(pane || light ? silver : seam, pa, pb, slide(pb, c, f), slide(pa, d, f));
      if (pane) {
        for (const t of [0.04, 0.5, 0.96]) {
          const dz = m === 3 ? -0.075 : 0.075;
          const rail = (v: V3): V3 => [v[0], v[1], v[2] + dz];
          k.sheet(
            silver,
            rail(slide(a, b, t)),
            rail(slide(d, c, t)),
            rail(slide(d, c, t + 0.03)),
            rail(slide(a, b, t + 0.03)),
          );
        }
      }
    }
    if (outdoor) {
      quad(p[5], floor(p[5]), floor(q[5]), q[5], shade);
      quad(q[7], floor(q[7]), floor(p[7]), p[7], shade);
    }
  }
  for (const i of [0, rings.length - 1]) {
    const r = rings[i];
    const centre: V3 = [cuts[i], 6.15, r[6][2]];
    for (let j = 0; j < r.length; j++) {
      const a = r[j],
        b = r[(j + 1) % r.length];
      triangle(centre, i === 0 ? b : a, i === 0 ? a : b, zinc);
    }
  }
  // Folded seams continue over the rounded, low canopy on Sai Cheung Street North.
  const lip = rings[0];
  for (let i = 0; i <= 24; i++) {
    const [x, y, z] = i < 12 ? slide(lip[5], lip[6], i / 12) : slide(lip[6], lip[7], (i - 12) / 12);
    k.box(seam, x - 0.018, 5.32, z, 0.044, y - 5.34, 0.046);
  }
  for (let row = 0; row < 4; row++) k.box(dark, -0.045, 5.48 + row * 0.16, lip[6][2], 0.065, 0.088, 17.6);
  const skin = new BufferGeometry();
  skin.setAttribute('position', new Float32BufferAttribute(points, 3));
  skin.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  skin.setAttribute('color', new Float32BufferAttribute(colours, 3));
  k.add(metal('#84939a', 0.42, 0.32), skin);
  triShape(k, skin, move(0, 0, 0));
}

function column(k: GeometryBuilder, x: number, z: number, bottom: number, h: number, r: number) {
  k.add(silver, new CylinderGeometry(r, r * 1.04, h, 12), move(x, bottom + h / 2, z));
  roundPost(k, x, bottom, z, r * 1.04, h);
}

function outdoorPools(k: GeometryBuilder) {
  const tile = paint('#2fb9d8', 0.21, 0.14);
  const white = paint('#f1f5f1');
  // The deck narrows on the street side. The competition lanes remain parallel.
  k.box(tile, 17, DECK + 0.004, -36.5, 22.8, 0.012, 10.6, 'b');
  k.box(tile, 10.65, DECK + 0.004, -27.15, 9.8, 0.012, 5.7, 'b');
  // A mushroom fountain and the smaller leisure pool beside the competition deck.
  column(k, 10.5, -27.2, DECK, 1.6, 0.115);
  const parasol = new CylinderGeometry(0.16, 1.32, 0.45, 16);
  const offset = move(10.5, DECK + 1.68, -27.2);
  k.add(paint('#ed9833'), parasol, offset);
  roundPost(k, 10.5, DECK + 1.45, -27.2, 1.32, 0.45);
  for (const z of [-41.88, -31.12]) {
    k.box(white, 17, DECK + 0.009, z, 22.8, 0.018, 0.16);
  }
  for (const x of [18.2, 21.1, 24]) {
    k.box(white, x, DECK, -28.5, 1.95, 0.22, 0.76);
    solid(k, x, DECK, -28.5, 1.95, 0.22, 0.76);
  }
  for (let i = 0; i < 8; i++) {
    const z = -41.05 + i * 1.3;
    k.box(paint('#17638e'), 17, DECK + 0.021, z, 21.4, 0.007, 0.08);
    for (const x of [5.4, 28.6]) {
      k.box(white, x, DECK, z, 0.62, 0.27, 0.56);
      solid(k, x, DECK, z, 0.62, 0.27, 0.56);
    }
    if (i === 7) continue;
    for (const x of [7.5, 26.5]) k.box(paint('#da453b'), x, DECK + 0.05, z + 0.65, 3.8, 0.065, 0.085);
    k.box(i === 3 ? paint('#f4d252') : white, 17, DECK + 0.05, z + 0.65, 15.2, 0.065, 0.085);
  }
  for (const x of [6, 28])
    for (const z of [-42.38, -30.3]) {
      column(k, x, z, DECK, 5.45, 0.09);
      k.box(silver, x, DECK + 5.4, z, 1.16, 0.46, 0.32);
      k.box(glow, x, DECK + 5.43, z + 0.17, 1.03, 0.35, 0.04);
    }
}

const baseNorth = (x: number) => north(x) + 2.4;
const baseSouth = (x: number) => south(x) - 2.4;
function podium(k: GeometryBuilder) {
  const start = 4,
    finish = 62;
  // Four connected walls. Each local +z points out of the building.
  function wall(x0: number, z0: number, x1: number, z1: number, lobby = false) {
    const w = Math.hypot(x1 - x0, z1 - z0);
    k.at((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(z0 - z1, x1 - x0), () => {
      k.box(dark, 0, -1.3, -0.22, w, SOFFIT + 1.3, 0.44, 'tb');
      solid(k, 0, -1.3, -0.22, w, SOFFIT + 1.3, 0.44);
      k.box(paint('#747c7b'), 0, -1.1, 0, w, 1.76, 0.12, 'nb');
      if (lobby) {
        k.box(paint('#276071', 0.28, 0.34), 0, 0.35, 0.08, w - 1, 4.2, 0.1, 'n');
        for (let i = -6; i <= 6; i++) k.box(silver, (i * (w - 1)) / 12, 0.35, 0.19, 0.09, 4.42, 0.19, 'n');
        for (const y of [0.58, 2.86, 4.5]) k.box(silver, 0, y, 0.19, w - 1, 0.11, 0.21, 'n');
        for (const x of [-1.04, 1.04]) {
          k.box(dark, x, 0.26, 0.19, 1.98, 2.54, 0.15);
          k.box(silver, x * 0.21, 1.05, 0.32, 0.056, 0.74, 0.08);
        }
        nameBoard(k, '堅尼地城游泳池', 0, 3.05, 0.34, 9, 1.34);
        for (const side of [-1, 1]) {
          for (const y of [1.14, 1.27, 2.65]) k.box(silver, side * 6.44, y, 0.14, 8.55, 0.045, 0.045);
          k.box(glow, side * 6.44, 2.97, 0.19, 7.46, 0.06, 0.06);
          for (const x of [3, 4.6]) {
            k.box(silver, side * x, 0.08, 1.07, 0.32, 1.13, 1.26);
            k.box(dark, side * x, 1.21, 1.07, 0.31, 0.09, 1.24);
            solid(k, side * x, -0.23, 1.07, 0.32, 1.53, 1.26);
          }
        }
      } else {
        for (let y = 0.72; y < 4.9; y += 0.31) k.box(seam, 0, y, 0.065, w, 0.115, 0.18, 'n');
        for (let x = 3 - w / 2; x < w / 2; x += 3.6) k.box(dark, x, 0.68, 0.13, 0.085, 4.22, 0.095, 'n');
      }
    });
  }
  wall(start, baseNorth(start), start, baseSouth(start), true);
  wall(finish, baseNorth(finish), start, baseNorth(start));
  wall(start, baseSouth(start), finish, baseSouth(finish));
  wall(finish, baseSouth(finish), finish, baseNorth(finish));
  for (const x of [2.6, 65, 71, 74])
    for (const z of [north(x) + 2.8, south(x) - 2.8]) column(k, x, z, -1, SOFFIT + 1, 0.34);
}

export function kennedyTownPool(k: GeometryBuilder, plots: Footprint[]) {
  k.at(PRAYA.x, 4, PRAYA.z, PRAYA.ry, () => {
    k.at(START, 0, 0, 0, () => {
      shell(k);
      outdoorPools(k);
      podium(k);
      for (const [a, b] of [
        [0, 26],
        [26, 52],
        [52, 78],
      ]) {
        const t = (a + b) / 2;
        const [x, , z] = k.world(t, 0, (south(t) + north(t)) / 2);
        plots.push({
          x,
          z,
          ry: PRAYA.ry,
          w: b - a,
          d: south(t) - north(t),
          h: section(t)[6][1],
          ...(a === 26 ? { surveyId: '3157816340T20110614' } : {}),
        });
      }
    });
  });
}
