/** Umbrella flight. In a typhoon an umbrella is a terrible idea, which is why it is the best way down a hill. */
import { damp } from './math';

export interface Flight {
  vx: number;
  vy: number;
  vz: number;
}
export interface Air {
  heading: number;
  pull: number;
  windX: number;
  windZ: number;
  storm: number;
  lift: number;
}

/** @param a.pull -1 (flare: slow and float) to 1 (dive: fast and sink) */
export function glide(f: Flight, a: Air, dt: number): Flight {
  const cruise = 11.5 + a.pull * 5.5;
  const gust = a.storm * 5.5;
  const sink = -2.6 - Math.max(0, a.pull) * 3.2 + Math.max(0, -a.pull) * 1.2 + a.storm * 0.9 + a.lift;
  return {
    vx: damp(f.vx, Math.sin(a.heading) * cruise + a.windX * gust, 1.9, dt),
    vz: damp(f.vz, Math.cos(a.heading) * cruise + a.windZ * gust, 1.9, dt),
    vy: damp(f.vy, sink, f.vy < sink ? 5 : 2.4, dt),
  };
}
/** How fast the umbrella turns, in radians a second: a propeller on the way up, and slowly the other way round on the way down. */
export const spin = (vy: number): number => (vy > 0 ? 9 + vy * 4 : vy * 1.2);
/** Damage from hitting the ground at a given fall speed; below ~11 m/s you roll it off. */
export const fallDamage = (speed: number): number => Math.max(0, Math.round((speed - 11) * 7.5));
/** From this speed on, in m/s, nobody steps out of a vehicle: they are thrown clear of it. */
export const THROWN = 9;
/** Damage from jumping out of a moving vehicle. It hurts at any speed a vehicle can reach, and never kills somebody unhurt. */
export const jumpDamage = (speed: number): number => Math.max(0, Math.round((Math.abs(speed) - THROWN) * 2));
