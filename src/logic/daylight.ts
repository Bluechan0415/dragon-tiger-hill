/** Pure colour script for the day: maps the sun's real altitude to sky, light and fog values. */
import { clamp, lerp, smooth } from './math';

export type Rgb = readonly [number, number, number];
export interface Daylight {
  zenith: Rgb;
  horizon: Rgb;
  glow: Rgb;
  key: Rgb;
  keyIntensity: number;
  ambient: number;
  night: number;
  exposure: number;
}
interface Stop extends Omit<Daylight, 'night'> {
  altitude: number;
}
const rgb = (hex: number): Rgb => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

/** Ordered from deep night to high sun. */
export const STOPS: readonly Stop[] = [
  {
    altitude: -16,
    zenith: rgb(0x060b1c),
    horizon: rgb(0x1b2440),
    glow: rgb(0x2a2f55),
    key: rgb(0x8fa8ff),
    keyIntensity: 0.62,
    ambient: 0.62,
    exposure: 1.32,
  },
  {
    altitude: -7,
    zenith: rgb(0x111b46),
    horizon: rgb(0x4d4476),
    glow: rgb(0xa04c6c),
    key: rgb(0x8c9cf0),
    keyIntensity: 0.55,
    ambient: 0.74,
    exposure: 1.25,
  },
  {
    altitude: -1.5,
    zenith: rgb(0x2f3f7c),
    horizon: rgb(0xd9777a),
    glow: rgb(0xff6b3d),
    key: rgb(0xff9a6a),
    keyIntensity: 1.05,
    ambient: 0.86,
    exposure: 1.14,
  },
  {
    altitude: 5,
    zenith: rgb(0x4a6f9c),
    horizon: rgb(0xf6bd8e),
    glow: rgb(0xffa04d),
    key: rgb(0xffb877),
    keyIntensity: 3.6,
    ambient: 0.72,
    exposure: 1.1,
  },
  {
    altitude: 16,
    zenith: rgb(0x4a7db4),
    horizon: rgb(0xcfdfe4),
    glow: rgb(0xffe0b0),
    key: rgb(0xffe6c4),
    keyIntensity: 4.2,
    ambient: 0.84,
    exposure: 1.02,
  },
  {
    altitude: 45,
    zenith: rgb(0x2467bd),
    horizon: rgb(0xb9d4e4),
    glow: rgb(0xfff3d8),
    key: rgb(0xfff6e6),
    keyIntensity: 4.2,
    ambient: 1,
    exposure: 0.92,
  },
];
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** @param altitude sun altitude in degrees @param storm 0 (clear) to 1 (hurricane) */
export function daylight(altitude: number, storm: number): Daylight {
  const hi = STOPS.findIndex((s) => s.altitude >= altitude);
  const b = STOPS[hi === -1 ? STOPS.length - 1 : hi];
  const a = STOPS[Math.max(0, (hi === -1 ? STOPS.length : hi) - 1)];
  const t = a === b ? 0 : clamp((altitude - a.altitude) / (b.altitude - a.altitude));
  const night = smooth(5, -5, altitude);
  const cloud = clamp(storm);
  const murk: Rgb = mixRgb([0.3, 0.34, 0.36], [0.06, 0.074, 0.1], night);
  return {
    zenith: mixRgb(mixRgb(a.zenith, b.zenith, t), mixRgb(murk, [0, 0, 0], 0.35), cloud * 0.85),
    horizon: mixRgb(mixRgb(a.horizon, b.horizon, t), murk, cloud * 0.78),
    glow: mixRgb(mixRgb(a.glow, b.glow, t), murk, cloud * 0.8),
    key: mixRgb(a.key, b.key, t),
    keyIntensity: lerp(a.keyIntensity, b.keyIntensity, t) * lerp(1, 0.22, cloud),
    ambient: lerp(a.ambient, b.ambient, t) * lerp(1, 0.72, cloud),
    night: Math.max(night, cloud * 0.72),
    exposure: lerp(a.exposure, b.exposure, t) * lerp(1, 1.1, cloud),
  };
}

/** Formats minutes since midnight as HH:MM. */
export function clock(minutes: number): string {
  const m = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
