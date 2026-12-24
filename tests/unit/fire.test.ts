import { describe, expect, it } from 'vitest';

import { burnt } from '../../src/logic/fire';

describe('fire', () => {
  it('dies sooner in rain', () => {
    expect(burnt(10, 1, 0)).toBe(9);
    expect(burnt(10, 1, 1)).toBe(6);
    expect(burnt(0.5, 1, 1)).toBe(0);
  });
});
