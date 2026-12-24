import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { cover, exposure, HEADROOM, lay, OPEN } from '../../src/logic/shelter';

/** A flat square of two triangles. */
const slab = (x0: number, x1: number, z0: number, z1: number, y: number) =>
  [
    [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1],
    [0, 2, 1, 0, 3, 2],
  ] as const;
const field = () => cover(-10, -10, 20, 20, 0.5);

describe('shelter', () => {
  it('lets the rain in where nothing is overhead', () => {
    expect(exposure(field(), 0, 0, 0)).toBe(1);
    expect(exposure(field(), 500, 0, 0)).toBe(1);
    expect(exposure(field(), 0, 0, -500)).toBe(1);
  });
  it('keeps you dry under a roof, wet on top of it and half wet at its edge', () => {
    const c = field();
    lay(c, ...slab(-4, 4, -4, 4, 3));
    expect(exposure(c, 0, 0, 0)).toBe(0);
    expect(exposure(c, 0, 3, 0)).toBe(1);
    expect(exposure(c, 4, 0, 0)).toBe(0.5);
    expect(exposure(c, 7, 0, 0)).toBe(1);
  });
  it('does not count a bench, but does count a ceiling just over your head', () => {
    const c = field();
    lay(c, ...slab(-4, 4, -4, 4, 1));
    expect(exposure(c, 0, 0, 0)).toBe(1);
    expect(exposure(c, 0, 1 - HEADROOM, 0)).toBe(0);
  });
  it('remembers the highest of several roofs, in any order', () => {
    const [a, b] = [field(), field()];
    for (const y of [3, 9]) lay(a, ...slab(-4, 4, -4, 4, y));
    for (const y of [9, 3]) lay(b, ...slab(-4, 4, -4, 4, y));
    expect(a.top).toEqual(b.top);
    expect(Math.max(...a.top)).toBe(9);
  });
  it('covers exactly the area of a slab, whichever way its triangles wind', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: -9, max: 0 }), fc.integer({ min: 1, max: 9 }), fc.boolean(), (from, to, turn) => {
        const c = field();
        const [p, index] = slab(from, to, from, to, 2);
        lay(c, p, turn ? index.toReversed() : index);
        expect(c.top.filter((y) => y > OPEN)).toHaveLength(((to - from) * 2) ** 2);
      }),
    );
  });
  it('follows a slope, and stops at the edge of the map', () => {
    const c = field();
    lay(c, [-99, 0, -99, 99, 0, -99, 0, 99, 99], [0, 1, 2]);
    expect(c.top.every((y) => y > 0)).toBe(true);
    expect(c.top[0]).toBeLessThan(c.top[c.top.length - 1]);
  });
  it('takes no notice of walls', () => {
    const c = field();
    lay(c, [-9, 0, -9, 9, 0, 9, 9, 9, 9], [0, 1, 2]);
    expect(c.top.every((y) => y === OPEN)).toBe(true);
  });
});
