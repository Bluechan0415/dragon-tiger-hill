import { describe, expect, it } from 'vitest';

import motion from '../../src/assets/people/motion.json';
import { inPlace, lean, steerLimit, thumbDrive } from '../../src/logic/gait';

const hips = Object.entries(motion).map(([name, c]) => ({
  name,
  loop: c.loop,
  hip: Float32Array.from(new Int16Array(Uint8Array.from(Buffer.from(c.hip, 'base64')).buffer), (v) => v / 10_000),
}));
const jump = (hip: Float32Array) =>
  Math.hypot(hip[hip.length - 3] - hip[0], hip[hip.length - 2] - hip[1], hip[hip.length - 1] - hip[2]);

describe('looping clips', () => {
  it('end where they started, so nobody walks ahead of themselves and snaps back', () => {
    const loops = hips.filter((c) => c.loop);
    expect(loops.length).toBeGreaterThan(5);
    for (const { name, hip } of loops) expect(jump(inPlace(hip)), name).toBeLessThan(0.001);
  });
  it('keep the sway between the first and last frame', () => {
    const track = inPlace(Float32Array.from([0, 1, 0, 0.1, 1.2, 1, 0, 1, 2]));
    expect([...track].map((v) => Number(v.toFixed(3)))).toEqual([0, 1, 0, 0.1, 1.2, 0, 0, 1, 0]);
  });
});

const at = (degrees: number, speed: number) => {
  const angle = (degrees * Math.PI) / 180;
  return thumbDrive({ x: Math.sin(angle), y: -Math.cos(angle) }, speed);
};
describe('a thumb on the stick of a phone', () => {
  it('steers as hard as two keys do when it is slanted, with the gas still on', () => {
    expect(at(45, 5).x).toBeGreaterThan(0.98);
    expect(at(45, 5).y).toBeLessThan(-0.98);
    expect(at(0, 40)).toEqual({ x: 0, y: -1 });
  });
  it('turns the vehicle round when it points straight to the side, on either side', () => {
    expect(at(90, 0)).toEqual({ x: 1, y: -0.5 });
    expect(at(-90, 0)).toEqual({ x: -1, y: -0.5 });
  });
  it('slows down for a hard turn, but not for a gentle one', () => {
    expect(at(45, 20).y).toBeGreaterThan(0);
    expect(at(20, 28).y).toBe(-1);
  });
  it('still brakes and reverses while it steers', () => {
    expect(at(135, 0).y).toBeGreaterThan(0.98);
  });
});

const turn = (v: number, wheelbase: number, wheels: number) =>
  (v * Math.tan(steerLimit(v, 25, wheelbase, wheels))) / wheelbase;
describe('steering', () => {
  it('never spins a scooter round faster than a rider could hold', () => {
    for (const v of [4, 8, 12, 20, 25]) expect(turn(v, 1.3, 2) * v, `${v} m/s`).toBeLessThanOrEqual(13.01);
    expect(turn(10, 1.3, 2)).toBeCloseTo(1.3, 2);
  });
  it('still lets a scooter turn tightly at walking pace, and in reverse', () => {
    expect(steerLimit(0, 25, 1.3, 2)).toBe(0.5);
    expect(steerLimit(-10, 25, 1.3, 2)).toBe(steerLimit(10, 25, 1.3, 2));
  });
  it('leaves cars as they were', () => {
    expect(steerLimit(0, 25, 2.6, 4)).toBeCloseTo(0.6, 5);
    expect(steerLimit(-25, 25, 2.6, 4)).toBeCloseTo(0.11, 5);
  });
  it('leans a scooter into the turn', () => {
    const v = 12;
    expect(lean(5, 0.1, 1.3)).toBeCloseTo((25 * Math.tan(0.1)) / (1.3 * 9.81), 5);
    expect(lean(v, steerLimit(v, 25, 1.3, 2), 1.3)).toBe(0.6);
    expect(lean(v, -steerLimit(v, 25, 1.3, 2), 1.3)).toBe(-0.6);
    expect(lean(v, -0.05, 1.3)).toBeLessThan(0);
    // backing up with the wheel turned the same way circles round the same side
    expect(lean(-v, 0.05, 1.3)).toBeGreaterThan(0);
  });
});
