import { expect, it } from 'vitest';

import { FENCE, rammed } from '../../src/logic/fences';

const hits = (speed: number, wheels = 4) => Math.ceil(FENCE.health / rammed(speed, wheels));

it('breaks a section of railing in one fast hit, a few slower ones, and never at parking speed', () => {
  expect(rammed(4, 4)).toBe(0);
  expect(hits(22)).toBe(1);
  expect(hits(13)).toBe(2);
  expect(hits(22, 2)).toBeGreaterThan(1);
  expect(hits(22, 2)).toBeLessThan(4);
  expect(FENCE.health / FENCE.bullet).toBeGreaterThan(30);
});
