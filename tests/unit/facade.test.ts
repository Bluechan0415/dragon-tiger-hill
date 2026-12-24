import { expect, it } from 'vitest';

import { fac } from '../../src/world/buildings/facade';

it('never gives a window a seed that the shader could round either way', () => {
  // the two that flickered beside the Hung Hing Ying portico, and both signs of a half
  for (const seed of [7.5, 5.5, 1.5, -1.5, 0.37]) {
    const stored = Math.fround(fac([1, 1, 1], seed, 0.5, 3, 1, 1, 1, 1).a?.[0] ?? Number.NaN);
    const rounded = [-0.01, 0, 0.01].map((noise) => Math.floor(stored * 997 + noise + 0.5));
    expect(new Set(rounded).size, `seed ${seed}`).toBe(1);
  }
});
