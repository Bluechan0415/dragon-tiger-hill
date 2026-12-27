import { expect, it } from 'vitest';

import { TRIP, tripStrength } from '../../src/logic/trip';

it('comes on within a second, holds, and has let go of the picture by the end', () => {
  expect(tripStrength(TRIP)).toBe(0);
  expect(tripStrength(TRIP - 0.4)).toBeCloseTo(0.5);
  for (const left of [TRIP - 1, TRIP / 2, 2]) expect(tripStrength(left)).toBe(1);
  expect(tripStrength(1)).toBe(0.5);
  expect(tripStrength(0)).toBe(0);
});
