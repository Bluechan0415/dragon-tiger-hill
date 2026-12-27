import { expect, it, vi } from 'vitest';

import { MEADOWS } from '../../src/game/herd';
import { groundY, roadsNear, verge } from '../../src/world/layout';

vi.mock('../../src/world/atmosphere/lightmap', () => ({ addLight: () => undefined }));

it.each(MEADOWS)('cows graze on gentle grass on the hill, clear of the roads, at %d, %d', (x, z) => {
  const y = groundY(x, z);
  expect(y).toBeGreaterThan(80);
  for (const [dx, dz] of [
    [4, 0],
    [-4, 0],
    [0, 4],
    [0, -4],
  ])
    expect(Math.abs(groundY(x + dx, z + dz) - y) / 4).toBeLessThan(0.16);
  for (const near of roadsNear(x, z, 20)) expect(near.d).toBeGreaterThan(verge(near.road));
});
