import { expect, it, vi } from 'vitest';

import { GeometryBuilder } from '../../src/core/geometry/geometry-builder';
import { buildCity } from '../../src/world/buildings/city';
import { roofHut } from '../../src/world/buildings/facade';
import { boxes } from '../../src/world/colliders';

vi.mock('../../src/world/atmosphere/lightmap', () => ({ addLight: () => undefined }));

it('has something solid wherever a hut is drawn on a roof', () => {
  const huts: number[][] = [];
  // Build all collision shapes. Only the huts need their vertex buffers
  // for this survey, so leave the other decorative geometry unallocated.
  class RoofSurvey extends GeometryBuilder {
    override box(...args: Parameters<GeometryBuilder['box']>) {
      const [st, x, y, z] = args;
      if (st !== roofHut) return;
      huts.push(this.world(x, y + 1, z));
      super.box(...args);
    }
  }
  buildCity(new RoofSurvey(0), 0);
  expect(huts.length).toBeGreaterThan(100);
  const bare = huts.filter(
    ([x, y, z]) =>
      !boxes.some((b) => Math.abs(x - b.x) < 0.01 && Math.hypot(x - b.x, z - b.z) < 0.01 && Math.abs(y - b.y) < b.hy),
  );
  expect(bare).toEqual([]);
});
