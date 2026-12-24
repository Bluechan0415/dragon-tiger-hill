import { guessTier } from '../../logic/hardware';

/** Graphics tiers. `auto` picks one from the device and the frame-rate governor adjusts resolution from there. */
export type Tier = 'low' | 'medium' | 'high' | 'ultra';
export interface Quality {
  /** The phone renderer: one short shader per surface, straight to the canvas, with level of detail everywhere. */
  lite: boolean;
  dpr: number;
  /** Size of the sharp shadow map around the player, and how far it reaches, in metres. */
  shadows: number;
  close: number;
  /** Size of the shadow map for everything beyond that. */
  wide: number;
  /** Size of the second shadow map, for people and vehicles. Without it they only get a soft patch at their feet. */
  movers: number;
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
    close: 34,
    wide: 1024,
    movers: 0,
    msaa: 0,
    bloom: false,
    ao: false,
    trees: 0.6,
    rain: 4000,
    splash: 700,
    debris: 60,
    reflect: 3,
    interiors: false,
    tex: 256,
    cars: 12,
    people: 20,
  },
  medium: {
    lite: true,
    dpr: 2,
    shadows: 2048,
    close: 40,
    wide: 2048,
    movers: 1024,
    msaa: 4,
    bloom: false,
    ao: false,
    trees: 0.6,
    rain: 12000,
    splash: 2400,
    debris: 120,
    reflect: 4,
    interiors: true,
    tex: 512,
    cars: 18,
    people: 32,
  },
  high: {
    lite: false,
    dpr: 1.75,
    shadows: 4096,
    close: 55,
    wide: 2048,
    movers: 2048,
    msaa: 4,
    bloom: true,
    ao: false,
    trees: 1,
    rain: 18000,
    splash: 3200,
    debris: 260,
    reflect: 6,
    interiors: true,
    tex: 1024,
    cars: 26,
    people: 56,
  },
  ultra: {
    lite: false,
    dpr: 2,
    shadows: 4096,
    close: 55,
    wide: 2048,
    movers: 2048,
    msaa: 0,
    bloom: true,
    ao: true,
    trees: 1.35,
    rain: 24000,
    splash: 4000,
    debris: 420,
    reflect: 9,
    interiors: true,
    tex: 1024,
    cars: 32,
    people: 72,
  },
};
let chip: string | null = null;
/** What the browser calls the graphics chip, or nothing if it will not say. Asked once, because it takes a canvas. */
export const chipName = (): string => (chip ??= askChip());
function askChip(): string {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return '';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}
export const detectTier = (): Tier =>
  guessTier(chipName(), navigator.hardwareConcurrency || 4, matchMedia('(pointer: coarse)').matches);
