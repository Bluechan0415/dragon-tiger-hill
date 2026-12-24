import { expect, it } from 'vitest';

import { KERB, naturalHeight, ROADS, roadsNear, terrainY, verge } from '../../src/world/layout';

/** The lowest step that stopped a scooter was 0.43 metres. Junctions and sloping streets are left out. */
it('leaves no ledge between a pavement and the open ground beside it', () => {
  const drops = ROADS.filter((r) => r.walk > 0).flatMap((r) =>
    Array.from({ length: r.n - 2 }, (_, i) => i + 1).flatMap((i) => {
      if (Math.abs(r.y[i + 1] - r.y[i - 1]) > 0.1) return [];
      return [-1, 1].flatMap((side) => {
        const off = side * (verge(r) + 1);
        const [x, z] = [r.x[i] - r.tz[i] * off, r.z[i] + r.tx[i] * off];
        // steeper ground has a wall or a railing
        if (Math.abs(naturalHeight(x, z) - r.y[i]) > 1) return [];
        return roadsNear(x, z, 24).some((n) => n.road !== r) ? [] : [r.y[i] + KERB - terrainY(x, z)];
      });
    }),
  );
  expect(drops.length).toBeGreaterThan(500);
  expect(Math.max(...drops)).toBeLessThan(0.3);
});
