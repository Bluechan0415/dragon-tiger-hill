import { describe, expect, it } from 'vitest';

import { burnt, molotovDamage } from '../../src/logic/fire';

describe('fire', () => {
  it('dies sooner in rain', () => {
    expect(burnt(10, 1, 0)).toBe(9);
    expect(burnt(10, 1, 1)).toBe(6);
    expect(burnt(0.5, 1, 1)).toBe(0);
  });
  it('takes 20% of full health a second in a clay pot fire, whoever stands in it', () => {
    expect(molotovDamage(100, 0.25)).toBeCloseTo(5);
    expect(molotovDamage(100, 1)).toBeCloseTo(20);
    expect(molotovDamage(420, 0.25)).toBeCloseTo(21);
    expect(molotovDamage(600, 0.25)).toBeCloseTo(30);
    expect(molotovDamage(60, 0.25)).toBeCloseTo(3);
  });
});
