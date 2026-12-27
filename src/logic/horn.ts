/** Who takes notice of the horn, and where a car gets to when asked to move. */
import { clamp } from './math';

/** Metres ahead the horn is meant for. */
const HORN = 25;

/** Whether someone at `x`, `z` from a vehicle heading `fx`, `fz` is in the cone ahead of it. */
export function heard(x: number, z: number, fx: number, fz: number): boolean {
  const along = x * fx + z * fz;
  return along > 0 && along < HORN && Math.abs(x * fz - z * fx) < 3 + along * 0.3;
}

/**
 * How far from the middle of the road a car half `half` wide can pull over, on the side of its `lane`, in a road half `hw`
 * wide. Null if that would hardly move it.
 */
export function pullOver(lane: number, half: number, hw: number): number | null {
  const to = Math.sign(lane) * clamp(Math.abs(lane) + 2, 0, hw - half - 0.2);
  return Math.abs(to - lane) > 0.8 ? to : null;
}
