import { expect, it, vi } from 'vitest';

import { GeometryBuilder } from '../../src/core/geometry/geometry-builder';
import { clearance } from '../../src/logic/footprint';
import { buildCity, FOOTPRINTS } from '../../src/world/buildings/city';
import { roadsNear, verge } from '../../src/world/layout';
import { buildFurniture, shelters } from '../../src/world/streets/furniture';
import { buildLitter, SMOKING } from '../../src/world/streets/litter';

vi.mock('../../src/world/atmosphere/lightmap', () => ({ addLight: () => undefined }));
vi.mock('../../src/i18n', () => ({ m: {} }));

buildCity(new GeometryBuilder(), 1);
buildFurniture(new GeometryBuilder());
const k = new GeometryBuilder(0);
buildLitter(k);
const corners = Array.from(k.drawn()).flatMap(([, g]) =>
  Array.from({ length: g.count }, (_, i) => ({ x: g.p[i * 3], y: g.p[i * 3 + 1], z: g.p[i * 3 + 2] })),
);
const dropped = [...new Map(corners.map((c) => [`${c.x.toFixed(1)} ${c.z.toFixed(1)}`, c])).values()];
// the campus and its drives lie south of Bonham Road; west of it Smithfield and Pokfield Road climb as far
const onCampus = ({ x, z }: { x: number; z: number }) =>
  (x > -330 && z > -50) || ['UD', 'EGD', 'HAT'].includes(roadsNear(x, z, 30)[0]?.road.id ?? '');
// only a building within reach can have it inside: asking all of them of every spot runs out of time under mutation testing
const inside = ({ x, z }: { x: number; z: number }) =>
  FOOTPRINTS.some((f) => Math.abs(f.x - x) < f.w + f.d && Math.abs(f.z - z) < f.w + f.d && clearance(f, x, z) < 0);

const streets = ({ x, z }: { x: number; z: number }) =>
  roadsNear(x, z, 22).filter((n) => n.d < verge(n.road) + 2.1).length;

it('keeps litter off the campus and out of the walls', () => {
  expect(dropped.length).toBeGreaterThan(5000);
  expect(dropped.filter(onCampus)).toEqual([]);
  expect(dropped.filter(inside)).toEqual([]);
});

// the paving there slopes to meet the other street, and a sheet of paper would hover over it
it('drops nothing where the paving of one street runs into another', () => {
  expect(dropped.filter((c) => streets(c) > 1)).toEqual([]);
});

it('gives smokers places out in the open, off the campus and away from the stops', () => {
  expect(SMOKING.length).toBeGreaterThan(40);
  for (const { x, z } of SMOKING) {
    expect(onCampus({ x, z })).toBe(false);
    expect(FOOTPRINTS.every((f) => clearance(f, x, z) > 0.25)).toBe(true);
    expect(shelters.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > 7)).toBe(true);
  }
});
