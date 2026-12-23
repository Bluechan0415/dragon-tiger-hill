/** Graphics tiers. `auto` picks one from the device and the frame-rate governor adjusts resolution from there. */
export type Tier = 'low' | 'medium' | 'high' | 'ultra';
export interface Quality {
  /** The phone renderer: one short shader per surface, straight to the canvas, with level of detail everywhere. */
  lite: boolean;
  dpr: number;
  shadows: number;
  msaa: number;
  bloom: boolean;
  ao: boolean;
  trees: number;
  rain: number;
  splash: number;
  debris: number;
  reflect: number;
  interiors: boolean;
  tex: number;
  cars: number;
  people: number;
}
export const TIERS: Record<Tier, Quality> = {
  low: {
    lite: true,
    dpr: 1.5,
    shadows: 1024,
    msaa: 4,
    bloom: false,
    ao: false,
    trees: 0.6,
    rain: 1400,
    splash: 120,
    debris: 60,
    reflect: 3,
    interiors: false,
    tex: 256,
    cars: 12,
    people: 10,
  },
  medium: {
    lite: true,
    dpr: 2,
    shadows: 2048,
    msaa: 4,
    bloom: false,
    ao: false,
    trees: 0.6,
    rain: 2400,
    splash: 320,
    debris: 120,
    reflect: 4,
    interiors: true,
    tex: 512,
    cars: 18,
    people: 16,
  },
  high: {
    lite: false,
    dpr: 1.75,
    shadows: 2048,
    msaa: 4,
    bloom: true,
    ao: false,
    trees: 1,
    rain: 7000,
    splash: 800,
    debris: 260,
    reflect: 6,
    interiors: true,
    tex: 1024,
    cars: 26,
    people: 28,
  },
  ultra: {
    lite: false,
    dpr: 2,
    shadows: 4096,
    msaa: 0,
    bloom: true,
    ao: true,
    trees: 1.35,
    rain: 12000,
    splash: 1400,
    debris: 420,
    reflect: 9,
    interiors: true,
    tex: 1024,
    cars: 32,
    people: 36,
  },
};
export function detectTier(): Tier {
  const touch = matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  if (touch) return cores >= 6 ? 'medium' : 'low';
  return cores >= 8 ? 'high' : 'medium';
}
