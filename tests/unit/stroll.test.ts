import { describe, expect, it } from 'vitest';

import { stroll, ways } from '../../src/logic/stroll';

const at = (x: number, z: number, y = 0) => ({ x, y, z });
const always = () => true;
const links = (list: ReturnType<typeof ways>) => list.map((w) => w.next);

describe('the web of places', () => {
  it('joins every nearby place on open ground', () => {
    expect(links(ways([[at(0, 0), at(20, 0), at(40, 0)]], always))).toEqual([
      [1, 2],
      [0, 2],
      [0, 1],
    ]);
  });
  it('makes people pass every point along a street', () => {
    expect(links(ways([[], [at(0, 0), at(20, 0), at(40, 0)]], always))).toEqual([[1], [0, 2], [1]]);
  });
  it('joins streets only where they come close', () => {
    expect(links(ways([[], [at(0, 0)], [at(26, 0)], [at(0, 27)]], always))).toEqual([[1], [0], []]);
  });
  it('leaves out places that are too far, too near, too steep or walled off', () => {
    expect(links(ways([[at(0, 0), at(47, 0)]], always))).toEqual([[], []]);
    expect(links(ways([[at(0, 0), at(0.5, 0)]], always))).toEqual([[], []]);
    expect(links(ways([[at(0, 0), at(20, 0, 6)]], always))).toEqual([[], []]);
    expect(links(ways([[at(0, 0), at(20, 0)]], () => false))).toEqual([[], []]);
  });
  it('keeps where each place is', () => {
    expect(ways([[at(1, 2, 3)]], always)).toEqual([{ x: 1, y: 3, z: 2, next: [] }]);
  });
});

describe('choosing the next place', () => {
  // arriving at 1 from 0, with 2 straight ahead, 3 off to the side and 4 almost behind
  const map = [
    { ...at(0, 0), next: [1] },
    { ...at(10, 0), next: [0, 2, 3, 4] },
    { ...at(20, 0), next: [1] },
    { ...at(10, 10), next: [1] },
    { ...at(1, 1), next: [1] },
    { ...at(9, 9), next: [] },
  ];
  it('carries on ahead most of the time', () => {
    const picks = Array.from({ length: 100 }, (_, i) => stroll(map, 1, 0, i / 100));
    const count = (n: number) => picks.filter((p) => p === n).length;
    expect(count(2)).toBeGreaterThan(55);
    expect(count(3)).toBeGreaterThan(25);
    expect(count(4)).toBeLessThan(8);
    expect(count(0)).toBe(0);
  });
  it('turns back only at a dead end, and stays put with nowhere to go', () => {
    expect(stroll(map, 2, 1, 0.5)).toBe(1);
    expect(stroll(map, 5, 1, 0.5)).toBe(5);
  });
  it('copes with a first step, when there is no direction yet', () => {
    expect([2, 3, 4]).toContain(stroll([...map.slice(0, 1), { ...map[1], next: [2, 3, 4] }, ...map.slice(2)], 1, 1, 1));
  });
});
