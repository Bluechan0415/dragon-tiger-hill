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
/** Damage from hitting the ground at a given fall speed; below ~11 m/s you roll it off. */
export const fallDamage = (speed: number): number => Math.max(0, Math.round((speed - 11) * 7.5));
