import { expect, it, vi } from 'vitest';

import { NET } from '../../src/actors/vehicles/road-network';
import { onward } from '../../src/actors/vehicles/runner';

vi.mock('../../src/world/atmosphere/lightmap', () => ({ addLight: () => undefined }));

it('gives the van a way on at the end of every street it can reach', () => {
  const reached = new Set(NET.edges().filter((e) => NET.getEdgeAttribute(e, 'road') === 'PFL'));
  const stranded: string[] = [];
  // a set visits what is added to it on the way
  for (const edge of reached) {
    const next = onward(edge);
    if (!next.length) stranded.push(edge);
    for (const e of next) reached.add(e);
  }
  expect(reached.size).toBeGreaterThan(100);
  expect(stranded.map((e) => NET.getEdgeAttribute(e, 'road'))).toEqual([]);
});
