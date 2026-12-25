import { describe, expect, it } from 'vitest';

import { mend, MENDS } from '../../src/logic/vitals';

describe('health', () => {
  it('comes back by itself up to the limit and no further', () => {
    expect(mend(40, 6, 1)).toBe(49);
    expect(mend(MENDS - 1, 6, 1)).toBe(MENDS);
    expect(mend(MENDS, 6, 1)).toBe(MENDS);
  });
  it('waits five seconds after a wound', () => {
    expect(mend(40, 5, 1)).toBe(40);
  });
  it('is never taken away above the limit', () => {
    expect(mend(93, 60, 1)).toBe(93);
    expect(mend(100, 60, 1)).toBe(100);
  });
});
