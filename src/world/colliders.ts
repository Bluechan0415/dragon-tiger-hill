import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';

/** Collects static collision while the world is being drawn, then hands it to Rapier in one go. */
import type { Kit } from '../core/geometry-builder';

export interface BoxC {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  ry: number;
  soft?: boolean;
}
export const boxes: BoxC[] = [];
export const tri = { v: [] as number[], i: [] as number[] };
const p = new Vector3(),
  q = new Quaternion(),
  s = new Vector3(),
  m = new Matrix4();

/** Solid box in the kit's current local space (y is the base, like Kit.box). */
export function solid(k: Kit, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) {
  m.makeRotationY(ry)
    .setPosition(x, y + sy / 2, z)
    .premultiply(k.m)
    .decompose(p, q, s);
  boxes.push({
    x: p.x,
    y: p.y,
    z: p.z,
    hx: (sx / 2) * s.x,
    hy: (sy / 2) * s.y,
    hz: (sz / 2) * s.z,
    ry: 2 * Math.atan2(q.y, q.w),
  });
}
export function triQuad(a: number[], b: number[], c: number[], d: number[]) {
  const o = tri.v.length / 3;
  tri.v.push(...a, ...b, ...c, ...d);
  tri.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
}
/** Makes a flat shape solid, corner by corner. */
export function triFan(corners: readonly number[][]) {
  const o = tri.v.length / 3;
  for (const c of corners) tri.v.push(...c);
  for (let n = 2; n < corners.length; n++) tri.i.push(o, o + n - 1, o + n);
}
/** Ramp from (x0,y0,z0) to (x1,y1,z1) with a given half-width — used under every staircase. */
export function ramp(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hw: number) {
  const dx = x1 - x0,
    dz = z1 - z0,
    l = Math.hypot(dx, dz),
    nx = (-dz / l) * hw,
    nz = (dx / l) * hw;
  triQuad([x0 - nx, y0, z0 - nz], [x0 + nx, y0, z0 + nz], [x1 + nx, y1, z1 + nz], [x1 - nx, y1, z1 - nz]);
}
