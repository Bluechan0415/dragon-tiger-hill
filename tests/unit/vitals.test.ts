import { describe, expect, it } from 'vitest';

import { absorb, ARMOUR, mend, patch } from '../../src/logic/vitals';

/** Health after so many seconds of rest from 20. */
const after = (seconds: number) => {
  let health = 20;
  for (let t = 0; t < seconds; t += 1 / 60) health = mend(health, 10, 1 / 60, false);
  return health;
};

describe('health', () => {
  it('comes back by itself until it is full', () => {
    expect(mend(40, 10, 1, false)).toBeCloseTo(43.77, 1);
    expect(mend(99.99, 10, 1, false)).toBe(100);
    expect(mend(100, 10, 1, false)).toBe(100);
  });
  it('waits after a wound, and twice as long while the fight goes on', () => {
    expect(mend(40, 5, 1, false)).toBe(40);
    expect(mend(40, 10, 1, true)).toBe(40);
    expect(mend(40, 7.5, 1, false) - 40).toBeCloseTo((mend(40, 10, 1, false) - 40) / 2);
    expect(mend(40, 15, 1, true)).toBeCloseTo(mend(40, 7.5, 1, false));
    expect(mend(40, 20, 1, true)).toBe(mend(40, 99, 1, false));
  });
  it('comes ever more slowly, without a step on the way, but gets there', () => {
    const gains = Array.from({ length: 100 }, (_, health) => mend(health, 10, 0.01, false) - health);
    for (const [i, gain] of gains.entries()) {
      expect(gain).toBeLessThan(gains[i - 1] ?? Infinity);
      expect((gains[i - 1] ?? gain) - gain, `step at ${i}`).toBeLessThan(0.002);
    }
    expect(after(7.8)).toBeCloseTo(50, 0);
    expect(after(27.6)).toBeCloseTo(80, 0);
    expect(after(71)).toBeLessThan(100);
    expect(after(74)).toBe(100);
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
