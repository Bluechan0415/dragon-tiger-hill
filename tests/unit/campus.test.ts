import { beforeAll, expect, it, vi } from 'vitest';

import { GeometryBuilder } from '../../src/core/geometry/geometry-builder';
import { buildCampus, SPOTS } from '../../src/world/buildings/campus';
import { boxes, tri } from '../../src/world/colliders';
import { PLACES } from '../../src/world/layout';

// Survey the generated solids without a browser canvas or GPU.
vi.mock('../../src/world/atmosphere/lightmap', () => ({ addLight: () => undefined }));
beforeAll(() => {
  buildCampus(new GeometryBuilder());
});

const solidAt = (x: number, y: number, z: number) =>
  boxes.some((b) => Math.abs(x - b.x) < b.hx && Math.abs(y - b.y) < b.hy && Math.abs(z - b.z) < b.hz);

it('puts the actual campus buildings at their map pins', () => {
  for (const id of ['hhy', 'library', 'museum']) {
    const p = PLACES.find((place) => place.id === id);
    if (!p) throw new Error(id);
    expect(
      boxes.some((b) => b.x === p.x && b.z === p.z && b.hy >= 2 && b.hx > 4),
      id,
    ).toBe(true);
  }
  expect(SPOTS.museum.z).toBeGreaterThan(0);
});

it('raises Loke Yew Hall above the lobby while leaving room for the two side aisles', () => {
  const landing = boxes.find((b) => b.x === 98 && b.z > -18 && b.z < -15 && b.hx > 2 && b.hx < 3);
  if (!landing) throw new Error('No raised hall landing');
  expect(landing.y + landing.hy).toBeGreaterThan(58);
  const top = tri.v.find(
    (_value, i) =>
      i % 3 === 1 && Math.abs(tri.v[i - 1] - 98) < 3 && Math.abs(tri.v[i + 1] - (landing.z - landing.hz)) < 1e-8,
  );
  expect(top).toBeCloseTo(landing.y + landing.hy, 10);
  for (const x of [94, 102]) expect(solidAt(x, 56, -19)).toBe(false);
});

it('keeps the Centennial glass wall solid all the way to both end columns', () => {
  for (const x of [-276, -213, -150]) expect(solidAt(x, 59, 68)).toBe(true);
});

it('joins the library, Knowles and K.K. Leung terraces to the driveway with walkable stair ramps', () => {
  for (const [x, y, z] of [
    [92, 57.07, 56],
    [144, 59.07, 59],
    [178, 59.07, 59],
  ]) {
    const landing = boxes.find((b) => Math.abs(b.x - x) < b.hx && b.z - b.hz === z);
    if (!landing) throw new Error('Missing landing');
    expect(landing.y + landing.hy).toBeCloseTo(y);
    // the ramp runs half a tread ahead of the noses, from the driveway up to the landing
    const corner = (h: number, along: number) =>
      tri.v.some(
        (v, i) =>
          i % 3 === 0 &&
          Math.abs(v - x - 5) < 1e-6 &&
          Math.abs(tri.v[i + 1] - h) < 1e-6 &&
          Math.abs(tri.v[i + 2] - along) < 0.02,
      );
    const half = (z - 48) / Math.round((y - 55.07) / 0.17) / 2;
    expect(corner(55.07, 48 - half)).toBe(true);
    expect(corner(y, z)).toBe(true);
  }
});

it('ends the museum paving at the foot of the T.T. Tsui entrance stairs', () => {
  const slabs = boxes.filter((b) => b.hx >= 6 && Math.abs(b.y + b.hy - 55.07) < 1e-6);
  const paved = (x: number, z: number) => slabs.some((b) => Math.abs(x - b.x) <= b.hx && Math.abs(z - b.z) <= b.hz);
  expect(paved(SPOTS.museum.x, SPOTS.museum.z)).toBe(true);
  for (const x of [222, 226, 230]) {
    expect(paved(x, 0)).toBe(true);
    expect(paved(x, 3.8)).toBe(false);
  }
});

it('is stone all the way up under the hall stairs, and no higher than their ramp', () => {
  const landing = boxes.find((b) => b.x === 98 && b.z > -18 && b.z < -15 && b.hx > 2 && b.hx < 3);
  if (!landing) throw new Error('No raised hall landing');
  const [foot, head] = [-23.6, landing.z - landing.hz];
  for (const z of [-22, -20, -18]) {
    const ramp = 55 + (3.6 * (z - foot)) / (head - foot);
    for (const x of [96, 100]) {
      expect(solidAt(x, ramp - 0.25, z), `under ${z}`).toBe(true);
      expect(solidAt(x, ramp + 0.02, z), `over ${z}`).toBe(false);
    }
  }
  // and the panelled sides of the stair well above, which the camera must not get into
  for (const x of [95.52, 100.48]) expect(solidAt(x, 61, -20)).toBe(true);
});
