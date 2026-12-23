/** Carriageways, kerbs, retaining walls, the flyover, lamps, crossings — all swept from the survey. */
import { CylinderGeometry, Matrix4 } from 'three/webgpu';

import type { Kit, Style, V3, V4 } from '../core/geo';
import { hex } from '../core/geo';
import { rng } from '../core/rng';
import { solid, triQuad } from './colliders';
import type { Road } from './layout';
import { KERB, ROADS, STEP, naturalHeight, road, roadsNear, terrainY, verge } from './layout';
import { addLight } from './lightmap';
import { signUV } from './signs';

const RANK: Record<string, number> = { CRW: 9, DVR: 9, QRW: 8, PFL: 8, UD: 5, THI: 3, EGD: 1, HAT: 1 };
const rank = (r: Road) => RANK[r.id] ?? 2;
const at = (r: Road, i: number, o: number, y = 0): V3 => [r.x[i] - r.tz[i] * o, r.y[i] + y, r.z[i] + r.tx[i] * o];
const other = (r: Road, x: number, z: number, pad: number, higherOnly = false, walks = false) =>
  roadsNear(x, z, 16).some(
    (n) =>
      n.road !== r &&
      (!higherOnly || rank(n.road) > rank(r) || (rank(n.road) === rank(r) && n.road.index < r.index)) &&
      n.d < n.road.hw + (walks ? n.road.walk : 0) + pad,
  );

export interface Junction {
  x: number;
  z: number;
  y: number;
  r: number;
  links: { road: Road; i: number }[];
}
export const JUNCTIONS: Junction[] = [];
for (let a = 0; a < ROADS.length; a++)
  for (let b = a + 1; b < ROADS.length; b++) {
    const A = ROADS[a],
      B = ROADS[b];
    let best = 4.2,
      bi = -1,
      bj = -1;
    for (let i = 0; i < A.n; i++)
      for (let j = 0; j < B.n; j++) {
        const d = Math.hypot(A.x[i] - B.x[j], A.z[i] - B.z[j]);
        if (d < best && Math.abs(A.y[i] - B.y[j]) < 2.6) {
          best = d;
          bi = i;
          bj = j;
        }
      }
    if (bi < 0) continue;
    const x = A.x[bi],
      z = A.z[bi],
      ex = JUNCTIONS.find((q) => Math.hypot(q.x - x, q.z - z) < 9);
    if (ex) {
      for (const l of [
        { road: A, i: bi },
        { road: B, i: bj },
      ])
        if (!ex.links.some((q) => q.road === l.road)) ex.links.push(l);
    } else
      JUNCTIONS.push({
        x,
        z,
        y: A.y[bi],
        r: Math.max(A.hw, B.hw),
        links: [
          { road: A, i: bi },
          { road: B, i: bj },
        ],
      });
  }

const LAMPS: { x: number; y: number; z: number; ry: number; h: number; warm: boolean }[] = [];

/** Height above a crossing's centre as you move along a sloping road. */
const heightOn = (slope: number) => (z: number) => z * slope + 0.02;
const lift = (p: V3, y: number): V3 => [p[0], p[1] + y, p[2]];

export function buildRoads(k: Kit) {
  const r0 = rng(42),
    post: Style = { mat: 'prop', c: hex('#5d6a66'), a: [0.55, 0.6, 0, 0] };
  for (const r of ROADS) {
    const hw = r.hw,
      W = hw + r.walk,
      lay = rank(r) * 0.006,
      surfC: V3 = [1, 1, 1];
    const clear = Array.from({ length: r.n }, (_, i) => {
      let c = 1;
      if (!r.elevated)
        for (const n of roadsNear(r.x[i], r.z[i], 18))
          if (n.road !== r) c = Math.min(c, Math.max(0, Math.min(1, (n.d - n.road.hw - 3.4) / 0.6)));
      return c;
    });
    for (let i = 0; i < r.n - 1; i++) {
      const j = i + 1,
        mx = (r.x[i] + r.x[j]) / 2,
        mz = (r.z[i] + r.z[j]) / 2;
      const covered =
        !r.elevated &&
        other(r, mx - r.tz[i] * hw * 0.92, mz + r.tx[i] * hw * 0.92, -0.6, true) &&
        other(r, mx + r.tz[i] * hw * 0.92, mz - r.tx[i] * hw * 0.92, -0.6, true) &&
        other(r, mx, mz, -0.6, true);
      if (!covered) {
        const st = (o0: number, o1: number) => {
          const g = k.geo('road', mx, mz),
            o = g.count,
            vert = (ii: number, off: number) => {
              const p = at(r, ii, off, lay);
              g.vert(p[0], p[1], p[2], 0, 1, 0, off, r.s[ii], surfC, [hw, r.lanes, r.tram ? 1 : 0, clear[ii]], [
                r.elevated ? 1 : 0,
                0,
                0,
                0,
              ] as V4);
            };
          vert(i, o0);
          vert(i, o1);
          vert(j, o1);
          vert(j, o0);
          g.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
        };
        st(-hw, 0);
        st(0, hw);
        triQuad(at(r, i, -hw), at(r, i, hw), at(r, j, hw), at(r, j, -hw));
      }
      for (const s of [-1, 1]) {
        const quad = (st: Style, a: V3, b: V3, c: V3, d: V3, uv?: V4) =>
          s > 0 ? k.quad(st, a, b, c, d, uv) : k.quad(st, d, c, b, a, uv ? [uv[0], uv[3], uv[2], uv[1]] : undefined);
        if (r.elevated) {
          // parapet + soffit
          const inP = [at(r, i, s * hw), at(r, j, s * hw), at(r, j, s * hw, 1), at(r, i, s * hw, 1)],
            o = s * (hw + 0.35);
          if (
            roadsNear(at(r, i, o)[0], at(r, i, o)[2], 12).some(
              (n) => Math.abs(n.y - r.y[i]) < 2.4 && n.d < n.road.hw + 1,
            )
          )
            continue;
          const c: Style = { mat: 'concrete' };
          quad(c, inP[1], inP[0], inP[3], inP[2], [0, 0, STEP, 1]);
          quad(c, at(r, i, s * hw, 1), at(r, i, o, 1), at(r, j, o, 1), at(r, j, s * hw, 1), [0, 0, 0.35, STEP]);
          quad(c, at(r, i, o, -1.3), at(r, j, o, -1.3), at(r, j, o, 1), at(r, i, o, 1), [r.s[i], 0, r.s[j], 2.3]);
          if (s > 0)
            k.quad(
              c,
              at(r, j, -hw - 0.35, -1.3),
              at(r, j, hw + 0.35, -1.3),
              at(r, i, hw + 0.35, -1.3),
              at(r, i, -hw - 0.35, -1.3),
              [0, r.s[j], 9, r.s[i]],
            );
          triQuad(at(r, i, s * hw), at(r, j, s * hw), at(r, j, s * hw, 1.15), at(r, i, s * hw, 1.15));
          continue;
        }
        const wx = mx - r.tz[i] * s * (hw + r.walk / 2),
          wz = mz + r.tx[i] * s * (hw + r.walk / 2);
        if (r.walk && !other(r, wx, wz, 0.1) && !other(r, wx, wz, -0.2, true, true)) {
          const a = at(r, i, s * hw, KERB),
            b = at(r, j, s * hw, KERB),
            c = at(r, j, s * W, KERB),
            d = at(r, i, s * W, KERB);
          quad({ mat: 'walk' }, d, c, b, a, undefined);
          {
            const g = k.geo('walk', mx, mz),
              o = g.t.length - 8,
              U =
                s > 0
                  ? [
                      [W, r.s[i]],
                      [W, r.s[j]],
                      [hw, r.s[j]],
                      [hw, r.s[i]],
                    ]
                  : [
                      [hw, r.s[i]],
                      [hw, r.s[j]],
                      [W, r.s[j]],
                      [W, r.s[i]],
                    ];
            if (o >= 0)
              U.forEach((u, q) => {
                g.t[o + q * 2] = u[0];
                g.t[o + q * 2 + 1] = u[1];
              });
          }
          const kb: Style = { mat: 'concrete', c: [0.82, 0.8, 0.77] };
          quad(kb, b, a, at(r, i, s * hw, -0.05), at(r, j, s * hw, -0.05));
          quad({ mat: 'concrete' }, d, c, at(r, j, s * W, -2), at(r, i, s * W, -2), [r.s[i], 2, r.s[j], 0]);
          triQuad(a, b, c, d);
          // the pavement runs right up to (and just under) the buildings on built-up streets
          const e = at(r, i, s * (W + 1.9), KERB - 0.01);
          const f = at(r, j, s * (W + 1.9), KERB - 0.01);
          if (
            r.walk > 2.3 &&
            Math.abs(naturalHeight(e[0], e[2]) - r.y[i]) < 1.7 &&
            !other(r, e[0], e[2], 0.2, false, true)
          ) {
            quad({ mat: 'walk' }, e, f, c, d, [r.s[i], W + 1.9, r.s[j], W]);
            triQuad(d, c, f, e);
          }
          triQuad(at(r, i, s * hw, 0), at(r, j, s * hw, 0), b, a);
        }
        // retaining walls: compare the uncut hillside with the cutting
        const e = verge(r) + 0.3,
          probe = (ii: number, o: number) => {
            const p = at(r, ii, s * o);
            return naturalHeight(p[0], p[2]) - r.y[ii];
          };
        const w0 = at(r, i, s * e),
          w1 = at(r, j, s * e);
        if (r.z[i] > -186 && !other(r, w0[0], w0[2], 0.4, false, true) && !other(r, w1[0], w1[2], 0.4, false, true)) {
          const h0 = Math.max(probe(i, e + 6), probe(i, e + 3)),
            h1 = Math.max(probe(j, e + 6), probe(j, e + 3)),
            hm = (h0 + h1) / 2;
          if (hm > 1.3) {
            const A = Math.max(0.6, h0) + 0.75,
              B = Math.max(0.6, h1) + 0.75,
              mat = 'rubble',
              q0 = at(r, i, s * (e + 0.5)),
              q1 = at(r, j, s * (e + 0.5));
            quad(
              { mat },
              w1,
              w0,
              [w0[0], w0[1] + A, w0[2]],
              [w1[0], w1[1] + B, w1[2]],
              [r.s[j], 0, r.s[i], (A + B) / 2],
            );
            quad(
              { mat: 'concrete' },
              [w1[0], w1[1] + B, w1[2]],
              [w0[0], w0[1] + A, w0[2]],
              [q0[0], q0[1] + A, q0[2]],
              [q1[0], q1[1] + B, q1[2]],
              [0, 0, STEP, 0.5],
            );
            quad(
              { mat },
              [q1[0], q1[1] + B, q1[2]],
              [q0[0], q0[1] + A, q0[2]],
              [q0[0], q0[1] + A - 2.4, q0[2]],
              [q1[0], q1[1] + B - 2.4, q1[2]],
              [r.s[j], 2.4, r.s[i], 0],
            );
            triQuad(w0, w1, [w1[0], w1[1] + B, w1[2]], [w0[0], w0[1] + A, w0[2]]);
            triQuad(
              q0.map((v, n) => v + (n === 1 ? A - 2 : 0)),
              q1.map((v, n) => v + (n === 1 ? B - 2 : 0)),
              [q1[0], q1[1] + B, q1[2]],
              [q0[0], q0[1] + A, q0[2]],
            );
          } else if (hm < -1.2) {
            // downhill side: steel rails on a low parapet
            const c: Style = { mat: 'concrete', c: [0.9, 0.88, 0.84] },
              H = 0.42;
            quad(c, w1, w0, [w0[0], w0[1] + H, w0[2]], [w1[0], w1[1] + H, w1[2]]);
            quad(c, w0, w1, [w1[0], w1[1] + H, w1[2]], [w0[0], w0[1] + H, w0[2]]);
            for (const y of [0.72, 1.05]) {
              const R: Style = { mat: 'prop', c: hex('#8f9a94'), a: [0.4, 0.8, 0, 0] };
              const lo0 = lift(w0, y);
              const lo1 = lift(w1, y);
              const hi0 = lift(w0, y + 0.06);
              const hi1 = lift(w1, y + 0.06);
              k.quad(R, lo0, lo1, hi1, hi0);
              k.quad(R, lo1, lo0, hi0, hi1);
            }
            triQuad(w0, w1, [w1[0], w1[1] + 1.15, w1[2]], [w0[0], w0[1] + 1.15, w0[2]]);
          }
        }
      }
    }
    // street lamps
    const gap = r.elevated ? 12 : r.hill ? 17 : r.lanes === 4 ? 14 : 13,
      warm = r.hill || ['PFL', 'UD', 'FLY', 'EGD', 'WES', 'CEN'].includes(r.id);
    for (let i = 6, f = 0; i < r.n - 4; i += gap, f++) {
      const s = f % 2 ? 1 : -1,
        off = s * (hw + (r.walk ? 0.55 : 0.15)),
        p = at(r, i, off);
      if (!r.elevated && other(r, p[0], p[2], 0.8)) continue;
      const ry = Math.atan2(r.tz[i] * s, -r.tx[i] * s),
        h = r.lanes === 4 ? 9 : 7.2; // arm points at the road
      LAMPS.push({ x: p[0], y: p[1], z: p[2], ry, h, warm });
      const l = at(r, i, s * (hw - 1.4));
      addLight(l[0], l[2], r.lanes === 4 ? 19 : 16, warm ? '#ff9a45' : '#d9e4ff', warm ? 0.95 : 0.6);
      k.at(p[0], p[1], p[2], Math.atan2(r.tx[i], r.tz[i]) + (s > 0 ? 0 : Math.PI), () => {
        k.add(post, new CylinderGeometry(0.06, 0.1, h, 8), new Matrix4().makeTranslation(0, h / 2, 0));
        k.add(post, new CylinderGeometry(0.14, 0.16, 0.9, 8), new Matrix4().makeTranslation(0, 0.45, 0));
        k.box(post, 0.95, h - 0.06, 0, 1.9, 0.07, 0.07);
        k.box(post, 1.85, h - 0.1, 0, 0.75, 0.1, 0.3);
        k.quad(
          { mat: 'neon', c: hex(warm ? '#ffb469' : '#eaf1ff'), a: [0, 0, 9, 0] },
          [1.5, h - 0.11, 0.12],
          [1.5, h - 0.11, -0.12],
          [2.2, h - 0.11, -0.12],
          [2.2, h - 0.11, 0.12],
        );
      });
    }
  }
  // crossings with yellow bars and LOOK RIGHT legends
  for (const J of JUNCTIONS)
    for (const { road: r, i } of J.links)
      for (const dir of [-1, 1]) {
        if (r.elevated || r.hill || r.id === 'EGD') continue;
        const reach = Math.max(...J.links.filter((l) => l.road !== r).map((l) => l.road.hw + l.road.walk), 0) + 2.4,
          c = i + dir * Math.round(reach / STEP);
        if (c < 3 || c > r.n - 4 || J.links.some((l) => l.road.elevated)) continue;
        const a = Math.atan2(r.tx[c], r.tz[c]),
          slope = (r.y[c + 1] - r.y[c - 1]) / (2 * STEP);
        k.at(r.x[c], r.y[c] + 0.06, r.z[c], a, () => {
          const Y = heightOn(slope);
          for (let x = -r.hw + 0.5; x < r.hw - 0.6; x += 1.15)
            k.quad(
              { mat: 'decal', c: hex('#e0a315'), a: [0, 0, 0, 0] },
              [x, Y(1.4), 1.4],
              [x + 0.6, Y(1.4), 1.4],
              [x + 0.6, Y(-1.4), -1.4],
              [x, Y(-1.4), -1.4],
            );
          const u = signUV('slow'),
            z0 = dir * 6.4,
            L = 2.1;
          const paint: Style = { mat: 'decal', a: [1, 0, 0, 0] };
          if (r0.chance(0.5)) {
            const X = -dir * r.hw * 0.5;
            const w = -dir * 1.5;
            const near = z0 - dir * L;
            const far = z0 + dir * L;
            k.quad(
              paint,
              [X - w, Y(near), near],
              [X + w, Y(near), near],
              [X + w, Y(far), far],
              [X - w, Y(far), far],
              u,
            );
          }
          // painted at the kerb, read by whoever is stepping off it
          for (const s of [-1, 1]) {
            const x0 = s * (r.hw - 0.25);
            const x1 = s * (r.hw - 1.35);
            const z = s * 1.05;
            const y0 = Y(z) + 0.012;
            const y1 = Y(-z) + 0.012;
            k.quad(paint, [x0, y0, z], [x0, y1, -z], [x1, y1, -z], [x1, y0, z], signUV('look', s > 0 ? 0 : 1));
          }
        });
      }
  // Hill Road Flyover piers: portals straddling Hill Road lower down, single stems on the slope
  const f = road('FLY'),
    con: Style = { mat: 'concrete', c: [0.88, 0.87, 0.85] };
  for (let i = 14; i < f.n - 24; i += 13) {
    const top = f.y[i] - 1.3,
      x = f.x[i],
      z = f.z[i],
      a = Math.atan2(f.tx[i], f.tz[i]),
      near = roadsNear(x, z, 14);
    if (near.some((n) => n.road.id !== 'HIL' && n.d < n.road.hw + 1)) continue;
    k.at(x, 0, z, a, () => {
      if (near.some((n) => n.road.id === 'HIL')) {
        for (const s of [-1, 1]) {
          const X = s * 6.3,
            b = terrainY(x + Math.cos(a) * X, z - Math.sin(a) * X) - 1;
          k.box(con, X, b, 0, 1.3, top - b, 1.5);
          solid(k, X, b, 0, 1.3, top - b, 1.5);
        }
        k.box(con, 0, top - 1.2, 0, 14, 1.2, 1.7);
      } else {
        const b = terrainY(x, z) - 1.5;
        k.add(
          con,
          new CylinderGeometry(0.95, 1.1, top - b, 16),
          new Matrix4().makeTranslation(0, (top + b) / 2, 0),
          (_x, y, _z, u) => [u * 6, y],
        );
        k.box(con, 0, top - 1.1, 0, 7.4, 1.1, 1.9);
        solid(k, 0, b, 0, 2, top - b, 2);
      }
    });
  }
  // map edge: typhoon road closures, so the world ends for a reason
  for (const r of ROADS)
    for (const end of [0, 1]) {
      const i = end ? r.n - 5 : 4;
      if (Math.abs(r.x[i]) < 420 && r.z[i] < 420) continue;
      k.at(r.x[i], r.y[i], r.z[i], Math.atan2(r.tx[i], r.tz[i]) + (end ? Math.PI : 0), () => {
        const n = Math.ceil((r.hw * 2) / 3);
        for (let q = 0; q < n; q++) {
          const x = -r.hw + (q + 0.5) * ((r.hw * 2) / n);
          k.box({ mat: 'prop', c: q % 2 ? hex('#d8452a') : hex('#f1efe8'), a: [0.6, 0, 0, 0] }, x, 0, 0, 2.8, 1.0, 0.7);
        }
        const u = signUV('p', 3);
        k.quad({ mat: 'sign', a: [0, 0, 1.6, 0] }, [-3, 1.5, 0.05], [3, 1.5, 0.05], [3, 3, 0.05], [-3, 3, 0.05], u);
        for (const s of [-2.8, 2.8]) k.box(post, s, 0, 0, 0.1, 3, 0.1);
        solid(k, 0, 0, 0, (r.hw + 4) * 2, 6, 1);
      });
    }
}
