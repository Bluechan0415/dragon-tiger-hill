/** Rules for moving bodies and two-wheelers believably, kept apart from the engine so they can be tested. */
import { clamp, lerp } from './math';

/**
 * Takes the distance travelled out of a looping hip track (x, y, z per frame), leaving the sway and bounce.
 * The game moves the body along the ground itself, so a clip that also walks away snaps back on every loop.
 */
export function inPlace(hip: Float32Array): Float32Array {
  const last = hip.length - 3;
  return hip.map((v, i) => v - (hip[last + (i % 3)] - hip[i % 3]) * (Math.floor(i / 3) / (last / 3)));
}

/** Hardest cornering a scooter is allowed, in m/s². More than a real one could hold, because these streets are narrow. */
const CORNERING = 13;
/** Furthest it tips over, as rise over run. Leaning also pulls it into the turn, so this limits that as well. */
const LEAN = 0.6;
/**
 * Largest front wheel angle at a speed, in radians. Cars narrow it steadily towards their top speed. A scooter is half
 * as long, so the same angle turns it twice as fast; its angle comes from how hard it may corner instead.
 */
export function steerLimit(speed: number, top: number, wheelbase: number, wheels: number): number {
  const car = lerp(0.6, 0.11, clamp((Math.abs(speed) / top) * 1.15));
  return wheels === 2 ? Math.min(0.5, Math.atan((wheelbase * CORNERING) / Math.max(speed * speed, 0.01))) : car;
}
/** Sideways tilt that balances a turn, as rise over run, towards the side the front wheel points to. */
export const lean = (speed: number, steer: number, wheelbase: number): number =>
  clamp((speed * speed * Math.tan(steer)) / (wheelbase * 9.81), -LEAN, LEAN);
