import { describe, expect, it } from 'vitest';

import { CRIES, Screams } from '../../src/logic/screams';

const men: readonly string[] = CRIES.men;
const women: readonly string[] = CRIES.women;

describe('screams', () => {
  it('gives a man a man\u2019s voice and a woman a woman\u2019s, never the same twice in a row', () => {
    const screams = new Screams();
    let last: string | undefined;
    for (let i = 0; i < 20; i++) {
      const female = i > 9;
      const cry = screams.next({}, female, false, i * 2, 0);
      expect(female ? women : men).toContain(cry);
      expect(cry).not.toBe(last);
      last = cry;
    }
    expect([...men, ...women]).toContain(screams.next({}, undefined, false, 100, 0.99));
  });
  it('lets three sound at once', () => {
    const screams = new Screams();
    for (let i = 0; i < 3; i++) expect(screams.next({}, false, false, 0, 0)).toBeDefined();
    expect(screams.next({}, false, true, 1.1, 0)).toBeUndefined();
    expect(screams.next({}, false, false, 1.2, 0)).toBeDefined();
  });
  it('gives one person a pause, shorter when they are hurt', () => {
    const screams = new Screams();
    const who = {};
    expect(screams.next(who, true, false, 0, 0)).toBeDefined();
    expect(screams.next(who, true, false, 2.9, 0)).toBeUndefined();
    expect(screams.next(who, true, true, 0.4, 0)).toBeUndefined();
    expect(screams.next(who, true, true, 0.5, 0)).toBeDefined();
    expect(screams.next(who, true, false, 3.5, 0)).toBeDefined();
  });
});
