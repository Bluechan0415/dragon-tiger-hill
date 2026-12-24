import { describe, expect, it } from 'vitest';

import { clearance } from '../../src/logic/footprint';

describe('the room around a building', () => {
  const house = { x: 10, z: 20, ry: 0, w: 8, d: 4 };
  it('is measured from the nearest wall', () => {
    expect(clearance(house, 17, 20)).toBeCloseTo(3);
    expect(clearance(house, 10, 23)).toBeCloseTo(1);
  });
  it('is negative inside', () => {
    expect(clearance(house, 10, 20)).toBeCloseTo(-2);
  });
  it('turns with the building', () => {
    expect(clearance({ ...house, ry: Math.PI / 2 }, 10, 23)).toBeCloseTo(-1);
    // a quarter of the way round, the long side runs from the near left to the far right
    expect(clearance({ ...house, ry: Math.PI / 4 }, 12, 18)).toBeLessThan(0);
    expect(clearance({ ...house, ry: Math.PI / 4 }, 12, 22)).toBeGreaterThan(0);
  });
});
