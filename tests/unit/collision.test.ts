import { describe, expect, it } from 'vitest';

import { meet } from '../../src/logic/collision';

const CAR = [0.9, 0.5, 2.3] as const;

describe('a vehicle and somebody on foot', () => {
  it.each([
    ['knocks over whoever it touches at speed', 2.6, 0, 9, 'hit'],
    ['does so in reverse too', -2.6, 0, -9, 'hit'],
    ['catches people with its corner', 2.6, 1.2, 9, 'hit'],
    ['only nudges at walking pace', 2.6, 0, 3, 'dodge'],
    ['still nudges at 5 m/s', 2.6, 0, 5, 'dodge'],
    ['nudges somebody already beside the door', -1, 1.2, 3, 'dodge'],
    ['is noticed a few metres ahead', 6.7, 0, 9, 'dodge'],
    ['is not noticed sooner for going faster', 6.9, 0, 30, null],
    ['scatters people beside the road', 4, 4, 9, 'dodge'],
    ['leaves them alone when it crawls past', 2.8, 2, 3, null],
    ['is noticed late when it crawls', 5.2, 0, 2, null],
    ['but in time to step aside', 5, 0, 2, 'dodge'],
    ['is no danger from behind', -4, 0, 9, null],
    ['is no danger behind a reversing car', 4, 0, -9, null],
    ['is seen coming in reverse', -4, 0, -9, 'dodge'],
    ['misses at the front by a hand', 2.71, 0, 9, 'dodge'],
    ['misses at the side by a hand', 0, 1.26, 9, null],
  ] as const)('%s', (_, along, across, speed, what) => {
    expect(meet(along, across, speed, CAR)).toBe(what);
  });
});
