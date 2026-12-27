import { describe, expect, it } from 'vitest';

import { burnt, burnRice, RICE_FIRE } from '../../src/logic/fire';

describe('fire', () => {
  it.each([10, 30, 60, 144])('gives ten full seconds of rice fire at %i frames per second', (fps) => {
    let left = RICE_FIRE.seconds;
    let hits = 0;
    for (let frame = 1; frame <= fps * 10; frame++) {
      const step = burnRice(left, 1 / fps);
      left = step.remaining;
      hits += step.hits;
      expect(hits).toBe(Math.floor((4 * frame) / fps));
    }
    expect(hits * RICE_FIRE.interval * RICE_FIRE.perSecond).toBe(2);
    expect(left).toBe(0);
    expect(burnRice(left, 1)).toEqual({ remaining: 0, hits: 0 });
  });
  it('dies sooner in rain', () => {
    expect(burnt(10, 1, 0)).toBe(9);
    expect(burnt(10, 1, 1)).toBe(6);
    expect(burnt(0.5, 1, 1)).toBe(0);
  });
});
