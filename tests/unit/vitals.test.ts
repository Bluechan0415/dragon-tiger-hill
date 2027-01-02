import { describe, expect, it } from 'vitest';

import { absorb, ARMOUR, mend, patch } from '../../src/logic/vitals';

/** Health after so many seconds of rest from 20. */
const after = (seconds: number) => {
  let health = 20;
  for (let t = 0; t < seconds; t += 1 / 60) health = mend(health, 8, 1 / 60, false);
  return health;
};

describe('health', () => {
  it('comes back by itself until it is full', () => {
    expect(mend(40, 8, 1, false)).toBeCloseTo(43.6);
    expect(mend(99.99, 8, 1, false)).toBe(100);
    expect(mend(100, 8, 1, false)).toBe(100);
  });
  it('waits after a wound, and twice as long while the fight goes on', () => {
    expect(mend(40, 7.5, 1, false)).toBe(40);
    expect(mend(40, 15, 1, true)).toBe(40);
    expect(mend(40, 15.1, 1, true)).toBeGreaterThan(40);
  });
  it('comes ever more slowly from halfway up, but gets there', () => {
    expect(mend(50, 8, 1, false)).toBeCloseTo(53.6);
    expect(mend(70, 8, 1, false)).toBeCloseTo(70.49);
    expect(after(62)).toBeCloseTo(80, 0);
    expect(after(158)).toBeCloseTo(90, 0);
    expect(after(415)).toBeLessThan(100);
    expect(after(422)).toBe(100);
  });
});

describe('armour', () => {
  it('stops four fifths of a wound until it is worn out', () => {
    expect(absorb(ARMOUR, 100, 10)).toEqual({ armour: 92, health: 98 });
    expect(absorb(ARMOUR, 100, 100)).toEqual({ armour: 20, health: 80 });
    expect(absorb(5, 80, 9)).toEqual({ armour: 0, health: 76 });
  });
  it('recovers a point at a time until it is whole, unless it is worn out', () => {
    expect([0, 0.5, 40, ARMOUR - 0.5, ARMOUR].map(patch)).toEqual([0, 1.5, 41, ARMOUR, ARMOUR]);
  });
  it('leaves everything to health when there is none, which stops at nothing', () => {
    expect(absorb(0, 80, 9)).toEqual({ armour: 0, health: 71 });
    expect(absorb(10, 20, 99)).toEqual({ armour: 0, health: 0 });
  });
});
