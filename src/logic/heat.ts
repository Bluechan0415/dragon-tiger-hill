/**
 * Heat is weather. Hong Kong's tropical cyclone signals run 1, 3, 8, 9, 10 — so does the trouble you are in.
 * Every notch raises both the pursuit and the storm.
 */
import { clamp, lerp } from './math';

export const SIGNALS = [0, 1, 3, 8, 9, 10] as const;
export type Signal = (typeof SIGNALS)[number];
const THRESHOLDS = [0, 8, 26, 48, 70, 90] as const;
const STORM = [0, 0.14, 0.4, 0.68, 0.86, 1] as const;
/** Officers dispatched on foot and by car at each level, and how well they shoot. Below signal 8 that is only at the gang. */
const FORCE = [
  { foot: 0, cars: 0, skill: 0.42 },
  { foot: 2, cars: 0, skill: 0.42 },
  { foot: 2, cars: 1, skill: 0.42 },
  { foot: 3, cars: 2, skill: 0.55 },
  { foot: 3, cars: 3, skill: 0.65 },
  { foot: 4, cars: 4, skill: 0.65 },
] as const;

export const CRIMES = {
  bump: 9,
  joyride: 9,
  shove: 7,
  wreck: 12,
  ram: 14,
  gunfire: 11,
  officer: 24,
  assault: 18,
  murder: 30,
  till: 30,
  safe: 40,
  vault: 50,
  bribe: 14,
  claim: 9,
} as const;
export type Crime = keyof typeof CRIMES;

/** From this many notches up, officers draw their guns. */
const ARMED_FROM = 3;

export interface Heat {
  points: number;
  /** Seconds since anyone in uniform last saw you. */
  unseen: number;
}
export const COLD: Heat = { points: 0, unseen: 0 };
/** Seconds out of sight before heat begins to fall. */
export const COOL_DELAY = 12;
const COOL_RATE = 4.5;

export const heatLevel = (points: number): number => THRESHOLDS.findLastIndex((t) => points >= t);
export const signalFor = (points: number): Signal => SIGNALS[heatLevel(points)];
export const forceFor = (points: number) => {
  const level = heatLevel(points);
  return { ...FORCE[level], armed: level >= ARMED_FROM };
};

export function offend(h: Heat, crime: Crime): Heat {
  return { points: clamp(h.points + CRIMES[crime], 0, 100), unseen: 0 };
}
export function cool(h: Heat, dt: number, seen: boolean): Heat {
  if (h.points <= 0) return COLD;
  if (seen) return { points: h.points, unseen: 0 };
  const unseen = h.unseen + dt;
  return { unseen, points: unseen > COOL_DELAY ? Math.max(0, h.points - COOL_RATE * dt) : h.points };
}
/** The signal one notch lower, as when the officers have been paid. */
export const eased = (h: Heat): Heat => ({ points: THRESHOLDS[Math.max(0, heatLevel(h.points) - 1)], unseen: 0 });
/** Storm strength 0–1: whichever is worse, the forecast the story demands or the one you earned. */
export function stormFor(points: number, forecast: number): number {
  const i = heatLevel(points);
  const next = Math.min(i + 1, STORM.length - 1);
  const [lo, hi] = [THRESHOLDS[i], i === next ? 100 : THRESHOLDS[next]];
  return Math.max(forecast, lerp(STORM[i], STORM[next], clamp((points - lo) / (hi - lo)) * 0.5));
}
/** Metres from which an officer can take hold of you. */
export const GRAB = 1.9;
/** Seconds of being held that make an arrest. Getting you out of a car takes longer. */
const HELD = { foot: 4.5, riding: 7 };
/** Metres a second from which nobody can hold you. Unarmed officers also stop someone jogging, though not in a vehicle. */
const AWAY = { armed: 2.2, unarmed: 5 };
/** The arrest meter: fills while an officer has hold of you and you are slow, and empties fast once you break away. */
export function arrest(
  meter: number,
  dt: number,
  how: { distance: number; speed: number; riding: boolean; armed: boolean },
): number {
  const caught = how.distance < GRAB && how.speed < (how.armed || how.riding ? AWAY.armed : AWAY.unarmed);
  return clamp(meter + (caught ? dt / (how.riding ? HELD.riding : HELD.foot) : -dt / 1.1));
}
