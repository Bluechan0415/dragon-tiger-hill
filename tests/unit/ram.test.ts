import { describe, expect, it } from 'vitest';

import { gap, ramDamage } from '../../src/logic/ram';

const van = (x: number, z: number, heading = 0) => ({
  position: { x, y: 0, z },
  heading,
  model: { half: [1, 1, 2.5] as const },
});

describe('ramming', () => {
  it('measures the daylight between two outlines from any side', () => {
    expect(gap(van(0, 0), van(0, 6))).toBeCloseTo(1);
    expect(gap(van(0, 0), van(3, 0))).toBeCloseTo(1);
    expect(gap(van(0, 0), van(0, 4.5, Math.PI))).toBeLessThan(0);
    expect(gap(van(0, 0), van(3.5, 0, Math.PI / 2))).toBeCloseTo(0);
  });
  it('takes three to five solid rams, and next to nothing from a nudge', () => {
    expect(ramDamage(1.5)).toBe(0);
    expect(ramDamage(3)).toBeLessThan(10);
    expect(100 / ramDamage(6)).toBeLessThanOrEqual(5);
    expect(100 / ramDamage(20)).toBeGreaterThan(2);
  });
});
