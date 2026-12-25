/** How a police car gets past whatever stands or drives between it and you. */

interface Body {
  x: number;
  z: number;
  /** Which way it faces, its speed that way in m/s, and half its width and length. */
  fx: number;
  fz: number;
  speed: number;
  hx: number;
  hz: number;
}
/** Room left between the two, in metres, and seconds that a driver looks ahead. */
const [ROOM, LOOK] = [0.9, 1.6];

/**
 * Where to drive instead of straight to `x`, `z`: past the nearest vehicle in the way, on the side `free` says is open
 * and nearer the line, and no faster than lets the driver get round it.
 */
export function swerve(
  me: Body,
  [x, z]: readonly [number, number],
  others: readonly Body[],
  free: (x: number, z: number) => boolean,
): { x: number; z: number; most: number } {
  const far = Math.hypot(x - me.x, z - me.z) || 1;
  const [ax, az] = [(x - me.x) / far, (z - me.z) / far];
  let way = { x, z, most: Infinity };
  let nearest = Math.min(far, 9 + Math.max(0, me.speed) * LOOK);
  for (const o of others) {
    const [dx, dz] = [o.x - me.x, o.z - me.z];
    // its half width across the way there, however it is turned
    const across = Math.abs(o.fx * az - o.fz * ax) * o.hz + Math.abs(o.fx * ax + o.fz * az) * o.hx + me.hx + ROOM;
    const [ahead, aside] = [dx * ax + dz * az, dx * az - dz * ax];
    if (ahead < 0.5 || ahead > nearest || Math.abs(aside) > across) continue;
    nearest = ahead;
    const past = [-across, across]
      .map((s) => [o.x + az * s, o.z - ax * s] as const)
      .toSorted(
        (a, b) => Math.abs((a[0] - me.x) * az - (a[1] - me.z) * ax) - Math.abs((b[0] - me.x) * az - (b[1] - me.z) * ax),
      );
    const open = past.find(([px, pz]) => free(px, pz));
    const gap = Math.max(0, ahead - me.hz - o.hz);
    const along = Math.max(0, (o.fx * ax + o.fz * az) * o.speed);
    // nothing to do but stay behind it, where there is no way round
    way = open ? { x: open[0], z: open[1], most: along + 4 + gap * 1.2 } : { x, z, most: along + gap * 0.9 };
  }
  return way;
}
