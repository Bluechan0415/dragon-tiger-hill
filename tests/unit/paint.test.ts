import { expect, it, vi } from 'vitest';

import { GeometryBuilder } from '../../src/core/geometry/geometry-builder';
import { signUV } from '../../src/world/buildings/signs';
import { roadsNear } from '../../src/world/layout';
import { buildRoads } from '../../src/world/streets/roads';

vi.mock('../../src/world/atmosphere/lightmap', () => ({ addLight: () => undefined }));

const k = new GeometryBuilder(0);
const painted: { uv: number[]; corners: number[][] }[] = [];
const quad = k.quad.bind(k);
vi.spyOn(k, 'quad').mockImplementation((st, a, b, c, d, uv, normals) => {
  if (st.mat === 'decal' && uv) painted.push({ uv, corners: [a, b, c, d].map((p) => k.world(...p)) });
  quad(st, a, b, c, d, uv, normals);
});
buildRoads(k);
/** The pieces painted from one cell of the sign atlas, however they were cut up along the road. */
const legends = (cell: number[]) => painted.filter((p) => p.uv[0] === cell[0] && p.uv[2] === cell[2]);

/** Where a legend lies on the street it is lettered along, and whether its foot-to-head runs up that street or down. */
function lie([a, , c, d]: number[][]) {
  const [x, z] = [(a[0] + c[0]) / 2, (a[2] + c[2]) / 2];
  const up = [d[0] - a[0], d[2] - a[2]];
  const run = (n: { road: { tx: Float32Array; tz: Float32Array }; i: number }) =>
    (up[0] * n.road.tx[n.i] + up[1] * n.road.tz[n.i]) / Math.hypot(...up);
  const near = roadsNear(x, z, 16).find((n) => Math.abs(run(n)) > 0.7);
  if (!near) throw new Error(`Lettering across every street at ${x}, ${z}`);
  const { road, i } = near;
  // the side traffic keeps to going up the road is the negative one
  const out = (z - road.z[i]) * road.tx[i] - (x - road.x[i]) * road.tz[i];
  return { side: Math.sign(out), along: run(near), out: Math.abs(out), hw: road.hw, lanes: road.lanes };
}

it('paints SLOW upright for the driver who comes to it, inside one lane', () => {
  const slow = legends(signUV('slow'));
  expect(slow.length).toBeGreaterThan(10);
  for (const s of slow.map((p) => lie(p.corners))) {
    expect(s.along * s.side).toBeLessThan(0);
    // the lettering is three metres wide, and clear of the kerb, the middle and any lane line
    expect(s.out - 1.5).toBeGreaterThan(s.lanes === 4 ? s.hw / 2 : 0);
    expect(s.out + 1.5).toBeLessThan(s.hw);
  }
});

it('tells both kerbs of a two-way street to look right', () => {
  const look = legends(signUV('look'));
  expect(look.length).toBeGreaterThan(20);
});
