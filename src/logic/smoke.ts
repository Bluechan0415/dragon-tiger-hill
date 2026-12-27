/** Smoke grenades. A cloud is an upright cylinder of smoke that stands where it landed until its time runs out. */

import { GUNS } from './arms';

/** A cloud of smoke; `(x, y, z)` is the centre of its base on the ground. */
export interface SmokeCloud {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  /** Seconds left before the smoke clears. */
  left: number;
}

// Even throwing continuously at the dealer cannot displace a cloud before its forty seconds are up.
const seconds = 40;
export const SMOKE = {
  seconds,
  radius: 3.5,
  height: 4.6,
  fuse: 1.2,
  limit: Math.ceil(seconds / GUNS.smoke.interval),
} as const;

/** A fresh cloud at full life, standing on the ground at `(x, y, z)`. */
export const cloudAt = (x: number, y: number, z: number): SmokeCloud => ({
  x,
  y,
  z,
  radius: SMOKE.radius,
  height: SMOKE.height,
  left: SMOKE.seconds,
});

/** Ages every cloud by `dt` seconds and drops the ones that have cleared, without touching `clouds`. */
export function aged(clouds: readonly SmokeCloud[], dt: number): SmokeCloud[] {
  // A zero step keeps even a cloud that was handed over with no time left.
  if (dt === 0) return clouds.map((cloud) => ({ ...cloud }));
  const left: SmokeCloud[] = [];
  for (const cloud of clouds) {
    const remaining = cloud.left - dt;
    // Forty seconds in small steps can leave a rounding crumb far under a nanosecond; that cloud has cleared.
    if (remaining > 1e-9) left.push({ ...cloud, left: remaining });
  }
  return left;
}

type Point = { x: number; y: number; z: number };

/** Whether the straight line from `from` to `to` passes through the cloud's upright cylinder. */
export function blocks(cloud: SmokeCloud, from: Point, to: Point): boolean {
  const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
  let [lo, hi] = [0, 1];

  // Height: the part of the segment inside the slab y..y+height.
  if (dy === 0) {
    if (from.y < cloud.y || from.y > cloud.y + cloud.height) return false;
  } else {
    const bottom = (cloud.y - from.y) / dy;
    const top = (cloud.y + cloud.height - from.y) / dy;
    lo = Math.max(lo, Math.min(bottom, top));
    hi = Math.min(hi, Math.max(bottom, top));
    if (lo > hi) return false;
  }

  // Find the closest point to the axis on just the part of the line within the cloud's height.
  const [ox, oz] = [from.x - cloud.x, from.z - cloud.z];
  const length2 = dx * dx + dz * dz;
  const t = length2 === 0 ? lo : Math.max(lo, Math.min(hi, -(ox * dx + oz * dz) / length2));
  // A line grazing the rim counts, including the rounding error of a rotated tangent.
  return (ox + t * dx) ** 2 + (oz + t * dz) ** 2 <= cloud.radius ** 2 + 1e-12;
}

/** Whether any of the clouds hides the straight line from `from` to `to`. */
export function obscured(from: Point, to: Point, clouds: readonly SmokeCloud[]): boolean {
  return clouds.some((cloud) => blocks(cloud, from, to));
}
