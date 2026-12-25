/** The paints, lamps and small shapes that every vehicle body is made of. */
import { type BufferGeometry, CylinderGeometry, Matrix4, Vector3 } from 'three/webgpu';

import { type GeometryBuilder, hex, type RGB, type Style, type V3 } from '../../core/geometry/geometry-builder';

export const body = (c: string | RGB, rough = 0.3, metal = 0, glow = 0, lamp = 0): Style => ({
  mat: 'body',
  c: typeof c === 'string' ? hex(c) : c,
  a: [rough, metal, glow, lamp],
});
export const GLASS = body('#10181c', 0.08, 0.1);
/** A window to look through: how much it hides, and how much it glows. */
export const PANE: Style = { mat: 'glass', c: hex('#3c474c'), a: [0.4, 0, 0, 0] };
export const TRIM = body('#15181a', 0.75, 0.1);
export const CHROME = body('#c9ced0', 0.18, 0.95);
export const HEAD = body('#fff3d8', 0.2, 0, 7, 4);
export const TAIL = body('#ff1f12', 0.3, 0, 1, 1);
export const PLATE_F = body('#f1efe2', 0.4, 0, 0.25);
export const PLATE_R = body('#f0c419', 0.4, 0, 0.35);

/** Where the hips of whoever drives a saloon go: on the right, as Hong Kong drives on the left. */
export const DRIVER_SEAT: V3 = [-0.36, 0.41, -0.21];

/** Where the bodywork ends at a given distance from the centre line, matching the taper in `hull`. */
export const sweep = (h: number, width: number, nose: number) => (x: number) =>
  h - nose * 0.99 * ((2 * x) / width) ** 2;

export function beam(k: GeometryBuilder, s: Style, a: V3, b: V3, w: number) {
  const [p, q] = [new Vector3(...a), new Vector3(...b)];
  const len = p.distanceTo(q);
  const m = new Matrix4().lookAt(p, q, new Vector3(1, 0, 0)).setPosition(p.clone().add(q).multiplyScalar(0.5));
  const g: BufferGeometry = new CylinderGeometry(w / 2, w / 2, len, 6).rotateX(Math.PI / 2);
  k.add(s, g, m);
}
