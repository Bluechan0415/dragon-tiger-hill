import { describe, expect, it } from 'vitest';

import { ENEMIES, prefer } from '../../src/logic/sides';

describe('sides', () => {
  it('sets the police and the crew against each other, and nobody against their own', () => {
    expect(ENEMIES).toEqual({ officer: ['crew'], crew: ['officer'] });
  });
  it('goes for whoever is nearest', () => {
    const seen = [
      { who: 'far', distance: 30 },
      { who: 'near', distance: 10 },
    ];
    expect(prefer(seen, null)).toBe('near');
    expect(prefer([], 'gone')).toBeNull();
  });
  it('stays with the same one until somebody else is clearly nearer', () => {
    const now = { who: 'now', distance: 20 };
    expect(prefer([{ who: 'other', distance: 15 }, now], 'now')).toBe('now');
    expect(prefer([{ who: 'other', distance: 13 }, now], 'now')).toBe('other');
  });
});
