import { expect, it } from 'vitest';

import { type Box, freeSpot } from '../../src/ui/labels';

const edges = { minX: 0, maxX: 100, minZ: 0, maxZ: 100 };

it('pulls a name inside the edges, shifts it off another, and drops it when nowhere is free', () => {
  const taken: Box[] = [];
  const name = { x: 50, z: 0, w: 40, h: 10 };
  expect(freeSpot([name], taken, edges)).toMatchObject({ x: 50, z: 5 });
  expect(freeSpot([name, { ...name, z: 20 }], taken, edges)).toMatchObject({ z: 20 });
  expect(freeSpot([name, { ...name, z: 20 }], taken, edges)).toBeUndefined();
  expect(taken).toHaveLength(2);
});
