/** The rectangle a building stands on, turned by `ry`. */
interface Rectangle {
  x: number;
  z: number;
  ry: number;
  w: number;
  d: number;
}
/** How far a spot is outside a building's walls, in metres, or how far inside as a negative number. */
export function clearance(h: Rectangle, x: number, z: number): number {
  const [dx, dz, c, s] = [x - h.x, z - h.z, Math.cos(h.ry), Math.sin(h.ry)];
  return Math.max(Math.abs(dx * c - dz * s) - h.w / 2, Math.abs(dx * s + dz * c) - h.d / 2);
}
