import { expect, it, vi } from 'vitest';

import { unchanged } from '../../src/state/observable-traits';

vi.mock('../../src/i18n', () => ({ m: {}, blank: () => '' }));

it('only calls a state the same when every field written already holds that value', () => {
  const ride = { speed: 20, stuck: false };
  expect(unchanged(ride, { speed: 20 })).toBe(true);
  expect(unchanged(ride, { speed: 20, stuck: true })).toBe(false);
  expect(unchanged(undefined, { speed: 20 })).toBe(false);
});
