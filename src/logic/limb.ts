/** Where a joint has to be for a limb of two rigid parts to reach a point. */
interface Point {
  x: number;
  y: number;
  z: number;
}
const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const along = (a: Point, d: Point, n: number): Point => ({ x: a.x + d.x * n, y: a.y + d.y * n, z: a.z + d.z * n });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y + a.z * b.z;
const unit = (a: Point): Point => {
  const length = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / length, y: a.y / length, z: a.z / length };
};

/**
 * The elbow of an arm from `shoulder` to `hand`, bent towards `pole`. A hand out of reach gets a straight arm in its
 * direction, and one too close gets the tightest bend there is.
 */
export function elbow(shoulder: Point, hand: Point, pole: Point, upper: number, fore: number): Point {
  const way = minus(hand, shoulder);
  const line = unit(way);
  const far = Math.min(upper + fore, Math.max(Math.abs(upper - fore), Math.hypot(way.x, way.y, way.z), 1e-6));
  const on = (upper * upper - fore * fore + far * far) / (2 * far);
  const off = Math.sqrt(Math.max(0, upper * upper - on * on));
  const aside = unit(along(pole, line, -dot(pole, line)));
  return along(along(shoulder, line, on), aside, off);
}
