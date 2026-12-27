import { describe, expect, it } from 'vitest';

import { TRIP, tripStrength } from '../../src/logic/trip';

describe('an ecstasy pill', () => {
  it('lasts thirty seconds', () => {
    expect(TRIP).toBe(30);
  });
  it('comes on within a second, holds, and is gone at thirty seconds', () => {
    expect(tripStrength(TRIP)).toBe(0);
    expect(tripStrength(TRIP - 0.1)).toBeCloseTo(0.125);
    expect(tripStrength(TRIP - 0.4)).toBeCloseTo(0.5);
    expect(tripStrength(TRIP - 1)).toBe(1);
    expect(tripStrength(TRIP - 0.8)).toBe(1);
    expect(tripStrength(TRIP / 2)).toBe(1);
    expect(tripStrength(2)).toBe(1);
    expect(tripStrength(1)).toBe(0.5);
    expect(tripStrength(0.5)).toBe(0.25);
    expect(tripStrength(0)).toBe(0);
  });
  it('stays between nothing and full strength, and never lasts past zero', () => {
    for (let left = -2; left <= TRIP + 2; left += 0.05) {
      const strength = tripStrength(left);
      expect(strength, `at ${left}`).toBeGreaterThanOrEqual(0);
      expect(strength, `at ${left}`).toBeLessThanOrEqual(1);
    }
    for (const left of [-2, -1, -0.5, 0]) expect(tripStrength(left), `at ${left}`).toBe(0);
    expect(tripStrength(Number.NaN)).toBe(0);
    expect(tripStrength(Number.POSITIVE_INFINITY)).toBe(0);
  });
});
