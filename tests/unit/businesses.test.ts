import { expect, it, vi } from 'vitest';

import { COURSES } from '../../src/game/story';
import { BUSINESSES } from '../../src/systems/economy/businesses';
import { groundY, roadsNear, verge } from '../../src/world/layout';

vi.mock('../../src/i18n', () => ({ m: {}, blank: () => '' }));
vi.mock('../../src/state/purse', () => ({}));
vi.mock('../../src/world/atmosphere/lightmap', () => ({ addLight: vi.fn<() => void>() }));

it.each(BUSINESSES)('keeps the counter $id on the pavement, facing the road', ({ x, y, z, ry }) => {
  const roads = roadsNear(x, z, 13);
  for (const n of roads) expect(n.d).toBeGreaterThan(n.road.hw + 0.5);
  expect(Math.abs(groundY(x, z) - y)).toBeLessThan(0.5);
  const ahead = roadsNear(x + Math.sin(ry), z + Math.cos(ry), 13);
  // a counter at a corner stands on two pavements and faces one of the streets
  const faced = roads.filter((n) => ahead.some((a) => a.road === n.road && a.d < n.d - 0.9));
  expect(faced.some((n) => n.d <= verge(n.road))).toBe(true);
});

it('hangs the rings of the delivery round over the carriageway', () => {
  for (const [x, , z] of COURSES['drops']) expect(roadsNear(x, z, 12).some((n) => n.d < n.road.hw)).toBe(true);
});
