import { describe, expect, it } from 'vitest';

import { CLAIM, type Claim, due, waited } from '../../src/logic/accident';

const now = { rested: 200, speed: 5, junction: true, level: 0, busy: false };

describe('somebody stepping out', () => {
  it('happens at a junction, driving slowly, after minutes without one', () => {
    expect(due(now, 1, 0)).toBe(true);
    expect(due(now, 1, 0.5)).toBe(false);
  });
  it('never happens otherwise', () => {
    for (const other of [
      { rested: 100 },
      { speed: 1 },
      { speed: 12 },
      { junction: false },
      { level: 3 },
      { busy: true },
    ])
      expect(due({ ...now, ...other }, 1, 0)).toBe(false);
  });
});

/** Seconds until it ends, and how, standing `distance` off and hooting every `every` seconds. */
const run = (distance: number, every = Infinity) => {
  let claim: Claim = CLAIM;
  for (let t = 1; t <= 120; t++) {
    const next = waited(claim, 1, t % every === 0, distance);
    if (next.end) return [next.end, t];
    claim = next.claim;
  }
  return null;
};

describe('lying there', () => {
  it('ends with them giving up, sooner if hooted at', () => {
    expect(run(3)).toEqual(['quit', 30]);
    expect(run(3, 1)).toEqual(['quit', 4]);
  });
  it('ends with a report once you have driven off', () => {
    expect(run(20)).toEqual(['reported', 6]);
    expect(run(20, 1)).toEqual(['reported', 6]);
  });
  it('forgets that you left if you come back', () => {
    const gone = waited(CLAIM, 5, false, 20).claim;
    expect(waited(gone, 1, false, 3).claim.away).toBe(0);
  });
});
