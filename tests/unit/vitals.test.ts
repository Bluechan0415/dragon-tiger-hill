import { describe, expect, it } from 'vitest';

import { absorb, ARMOUR, mend, MENDS } from '../../src/logic/vitals';

describe('health', () => {
  it('comes back by itself up to the limit and no further', () => {
    expect(mend(40, 6, 1)).toBe(49);
    expect(mend(MENDS - 1, 6, 1)).toBe(MENDS);
    expect(mend(MENDS, 6, 1)).toBe(MENDS);
  });
  it('waits five seconds after a wound', () => {
    expect(mend(40, 5, 1)).toBe(40);
  });
  it('is never taken away above the limit', () => {
    expect(mend(93, 60, 1)).toBe(93);
    expect(mend(100, 60, 1)).toBe(100);
  });
});

describe('armour', () => {
  it('takes the first 50, and health the rest', () => {
    expect(absorb(ARMOUR, 100, 12)).toEqual({ armour: 38, health: 100 });
    expect(absorb(ARMOUR, 100, 60)).toEqual({ armour: 0, health: 90 });
    expect(absorb(5, 80, 9)).toEqual({ armour: 0, health: 76 });
  });
  it('leaves everything to health when there is none, which stops at nothing', () => {
    expect(absorb(0, 80, 9)).toEqual({ armour: 0, health: 71 });
    expect(absorb(10, 20, 99)).toEqual({ armour: 0, health: 0 });
  });
});
