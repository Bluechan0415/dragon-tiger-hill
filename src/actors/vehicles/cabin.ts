/** What can be seen through the windows of a car: a dark tub let into the bodywork, with seats, a dashboard and a wheel. */
import { BoxGeometry, type BufferGeometry, Matrix4, TorusGeometry } from 'three/webgpu';

import type { GeometryBuilder, V3 } from '../../core/geometry/geometry-builder';
import { body, TRIM } from './coachwork';

export const LINING = body('#1b1d20', 0.9);
const CLOTH = body('#33373a', 0.95);

export interface Cabin {
  /** Half the width of the tub, the height of its floor, and of the sills under the windows. */
  wide: number;
  floor: number;
  sill: number;
  /** Where the tub starts and ends, and how far the dashboard and the rear shelf reach under the sloping screens. */
  front: number;
  rear: number;
  dash: number;
  shelf: number;
  /** The hips of the driver. The seat beside it is its mirror image. */
  seat: V3;
}

/** Takes triangles out of a shell by where their middle is. */
export function cut(g: BufferGeometry, gone: (x: number, y: number, z: number) => boolean): BufferGeometry {
  const whole = g.index ? g.toNonIndexed() : g;
  const p = whole.getAttribute('position');
  const kept: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    const middle = (axis: 'getX' | 'getY' | 'getZ') => (p[axis](i) + p[axis](i + 1) + p[axis](i + 2)) / 3;
    if (!gone(middle('getX'), middle('getY'), middle('getZ'))) kept.push(i, i + 1, i + 2);
  }
  whole.setIndex(kept);
  return whole;
}

/** The top of the bodywork under the windows. A body is closed there, and has to be cut open for the tub. */
export const lid =
  ({ wide, sill, front, rear }: Cabin) =>
  (x: number, y: number, z: number) =>
    Math.abs(x) < wide && y > sill - 0.06 && z < front && z > rear;

export function cabin(k: GeometryBuilder, { wide, floor, sill, front, rear, dash, shelf, seat }: Cabin) {
  const [w, l, h, f, r] = [wide, floor, sill, front, rear];
  k.quad(LINING, [-w, l, f], [w, l, f], [w, l, r], [-w, l, r]);
  k.quad(LINING, [w, l, f], [-w, l, f], [-w, h, f], [w, h, f]);
  k.quad(LINING, [-w, l, r], [w, l, r], [w, h, r], [-w, h, r]);
  k.quad(LINING, [w, l, r], [w, l, f], [w, h, f], [w, h, r]);
  k.quad(LINING, [-w, l, f], [-w, l, r], [-w, h, r], [-w, h, f]);
  k.box(LINING, 0, h - 0.2, (f - 0.2 + dash) / 2, w * 2, 0.23, dash - f + 0.2);
  k.box(LINING, 0, h, (r + shelf) / 2, w * 2, 0.025, r - shelf);
  const [x, y, z] = seat;
  const slab = (at: V3, size: V3, tilt: number) => {
    k.add(CLOTH, new BoxGeometry(...size), new Matrix4().makeRotationX(tilt).setPosition(...at));
  };
  for (const side of [x, -x]) {
    slab([side, y - 0.17, z + 0.16], [0.48, 0.12, 0.5], -0.1);
    slab([side, y + 0.21, z - 0.22], [0.46, 0.62, 0.1], -0.22);
    slab([side, y + 0.6, z - 0.32], [0.24, 0.16, 0.07], -0.22);
  }
  slab([0, y - 0.13, r + 0.24], [w * 1.9, 0.2, 0.44], 0);
  slab([0, y + 0.2, r + 0.07], [w * 1.9, 0.56, 0.1], -0.2);
  steering(k, [x, y + 0.33, z + 0.23], 0.45);
}
/** A steering wheel leaning `tilt` radians away from upright. */
export function steering(k: GeometryBuilder, at: V3, tilt: number) {
  const m = new Matrix4().makeRotationX(tilt).setPosition(...at);
  k.add(TRIM, new TorusGeometry(0.17, 0.013, 6, 18), m);
  k.add(TRIM, new BoxGeometry(0.33, 0.035, 0.02), m);
}
