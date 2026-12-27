import * as fc from 'fast-check';
import { expect, it } from 'vitest';

import { nerve } from '../../src/logic/difficulty';

it.each([
  [0, 0, 1],
  [0, 3, 1.15],
  [0, 5, 1.25],
  [0, 9, 1.25],
  [1, 5, 0.85],
  [2, 0, 0.7],
  [9, 5, 0.7],
])('after %s falls in chapter %s they shoot at %s of their skill', (falls, chapter, share) => {
  expect(nerve(falls, chapter)).toBeCloseTo(share);
});
it('never gets harder with another fall', async () => {
  await fc.assert(
    fc.property(fc.nat(20), fc.nat(5), (falls, chapter) => nerve(falls + 1, chapter) <= nerve(falls, chapter)),
  );
});
