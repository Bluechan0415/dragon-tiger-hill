import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { elbow } from '../../src/logic/limb';

const O = { x: 0, y: 0, z: 0 };
const DOWN = { x: 0, y: -1, z: 0 };
const apart = (a: typeof O, b: typeof O) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('the elbow', () => {
  it('makes a right angle for a 3-4-5 arm, on the side of the pole', () => {
    const e = elbow(O, { x: 0, y: 0, z: 5 }, DOWN, 3, 4);
    expect(e.x).toBeCloseTo(0);
    expect(e.y).toBeCloseTo(-2.4);
    expect(e.z).toBeCloseTo(1.8);
  });
  it('starts at the shoulder, wherever that is', () => {
    const e = elbow({ x: 1, y: 2, z: 3 }, { x: 1, y: 2, z: 8 }, DOWN, 3, 4);
    expect([e.x, e.y, e.z].map((n) => Number(n.toFixed(6)))).toEqual([1, -0.4, 4.8]);
  });
  it('straightens towards a hand that is out of reach', () => {
    const e = elbow(O, { x: 20, y: 0, z: 0 }, DOWN, 3, 4);
    expect(e.x).toBeCloseTo(3);
    expect(e.y).toBeCloseTo(0);
  });
  it('folds up when the hand is too close', () => {
    expect(elbow(O, { x: 0.1, y: 0, z: 0 }, DOWN, 3, 4).x).toBeCloseTo(-3);
  });
  it('has an answer even for a hand on the shoulder', () => {
    const e = elbow(O, O, DOWN, 3, 3);
    expect(apart(O, e)).toBeCloseTo(3);
    expect(e.y).toBeCloseTo(-3);
  });
  it('keeps both parts their own length for every hand within reach', async () => {
    const side = fc.double({ min: -0.3, max: 0.3, noNaN: true });
    await fc.assert(
      fc.property(side, side, side, (x, y, z) => {
        const hand = { x, y, z: z + 0.01 };
        fc.pre(apart(O, hand) > 0.05 && apart(O, hand) < 0.5);
        const e = elbow(O, hand, { x: 0.3, y: -1, z: 0.2 }, 0.27, 0.25);
        expect(apart(O, e)).toBeCloseTo(0.27, 6);
        expect(apart(e, hand)).toBeCloseTo(0.25, 6);
      }),
    );
  });
});
