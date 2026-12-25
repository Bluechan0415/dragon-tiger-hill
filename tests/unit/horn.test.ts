import { describe, expect, it } from 'vitest';

import { heard, pullOver } from '../../src/logic/horn';

describe('the horn', () => {
  it('is heard in a cone ahead, not behind, far off or well to the side', () => {
    expect(heard(0, 10, 0, 1)).toBe(true);
    expect(heard(5, 20, 0, 1)).toBe(true);
    expect(heard(10, 0, 1, 0)).toBe(true);
    expect(heard(0, -3, 0, 1)).toBe(false);
    expect(heard(0, 30, 0, 1)).toBe(false);
    expect(heard(8, 5, 0, 1)).toBe(false);
  });
  it('moves a car to its own side of the road, never past the kerb', () => {
    expect(pullOver(2.2, 0.9, 6.5)).toBeCloseTo(4.2);
    expect(pullOver(-2.2, 0.9, 6.5)).toBeCloseTo(-4.2);
    expect(pullOver(2.2, 0.9, 4.5)).toBeCloseTo(3.4);
  });
  it('leaves a car where it is when there is no room', () => {
    expect(pullOver(2.2, 1.3, 4.5)).toBeNull();
  });
});
