import { describe, expect, it } from 'vitest';

import { rng } from '../../src/core/rng';
import { AT_ONCE, ODDITIES, type Oddity, oddity, RARITY } from '../../src/logic/oddity';

describe('the odd ones on the street', () => {
  it('are about one passer-by in forty', () => {
    const r = rng(1);
    const odd = Array.from({ length: 40_000 }, () => oddity(r(), r(), new Set())).filter(Boolean);
    expect(odd.length).toBeGreaterThan((40_000 / RARITY) * 0.85);
    expect(odd.length).toBeLessThan((40_000 / RARITY) * 1.15);
    expect(new Set(odd).size).toBe(ODDITIES.length);
  });
  it('never come more than two at once, nor two of a kind', () => {
    const out = new Set<Oddity>();
    const r = rng(2);
    for (let i = 0; i < 10_000; i++) {
      const next = oddity(0, r(), out);
      if (!next) continue;
      expect(out.has(next)).toBe(false);
      out.add(next);
    }
    expect(out.size).toBe(AT_ONCE);
  });
});
