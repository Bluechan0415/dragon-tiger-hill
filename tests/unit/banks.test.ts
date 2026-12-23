import { describe, expect, it } from 'vitest';

import { banks } from '../../src/logic/banks';

const flat = (n: number, h: number | null) => Array.from({ length: n }, () => h);
const kinds = (rise: (number | null)[]) =>
  banks(rise)
    .map((b) => (b === null ? '.' : b.kind === 'wall' ? 'W' : 'r'))
    .join('');

describe('hillside banks', () => {
  it('puts walls uphill, rails downhill and nothing on the level', () => {
    expect(kinds(flat(12, 4))).toBe('W'.repeat(12));
    expect(kinds(flat(12, -4))).toBe('r'.repeat(12));
    expect(kinds(flat(12, 0.5))).toBe('.'.repeat(12));
  });
  it('leaves out pieces too short to look built', () => {
    expect(kinds([...flat(5, 4), null, ...flat(5, 0)])).toBe('.'.repeat(11));
    expect(kinds([...flat(6, 4), null, ...flat(5, 0)])).toBe(`${'W'.repeat(6)}${'.'.repeat(6)}`);
  });
  it('bridges a short dip in the hillside but never a junction', () => {
    expect(kinds([...flat(10, 4), ...flat(6, 0), ...flat(10, 4)])).toBe('W'.repeat(26));
    expect(kinds([...flat(10, 4), ...flat(14, 0), ...flat(10, 4)])).toContain('W.');
    expect(kinds([...flat(10, 4), null, ...flat(10, 4)])).toBe(`${'W'.repeat(10)}.${'W'.repeat(10)}`);
    expect(kinds([...flat(10, 4), ...flat(4, 0), ...flat(10, -4)])).toMatch(/^W+\.+r+$/u);
  });
  it('slopes a wall down to a stub at both ends', () => {
    const heights = banks(flat(12, 4)).map((b) => b?.height ?? 0);
    expect(heights[0]).toBeCloseTo(0.5);
    expect(heights[1]).toBeCloseTo(1.8);
    expect(heights[6]).toBeCloseTo(4.75);
    expect(heights.toReversed()).toEqual(heights);
  });
  it('gives every rail the same height', () => {
    expect(new Set(banks(flat(9, -3)).map((b) => b?.height))).toEqual(new Set([1.05]));
  });
  it('smooths the hillside before measuring it', () => {
    const jagged = Array.from({ length: 20 }, (_, i) => (i % 2 ? 6 : 2));
    const middle = banks(jagged)
      .slice(6, 14)
      .map((b) => b?.height ?? 0);
    expect(Math.max(...middle) - Math.min(...middle)).toBeLessThan(1);
  });
});
