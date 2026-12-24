import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { clock, daylight, overcastFor, rainFor, STOPS } from '../../src/logic/daylight';

const altitude = fc.double({ min: -90, max: 90, noNaN: true });

/** How colourful something is: the gap between its strongest and weakest channel. */
const spread = (c: readonly number[]) => Math.max(...c) - Math.min(...c);

describe('daylight', () => {
  it('uses each stop as written under a clear sky', () => {
    for (const s of STOPS) {
      const d = daylight(s.altitude, 0);
      expect(d.keyIntensity).toBeCloseTo(s.keyIntensity);
      expect(d.ambient).toBeCloseTo(s.ambient);
      expect(d.exposure).toBeCloseTo(s.exposure);
      for (const part of ['zenith', 'horizon', 'glow', 'key'] as const)
        for (const [i, v] of d[part].entries()) expect(v).toBeCloseTo(s[part][i]);
    }
  });
  it('blends between stops and holds beyond the ends', () => {
    expect(daylight(10.5, 0).keyIntensity).toBeCloseTo(3.9);
    expect(daylight(-80, 0).ambient).toBeCloseTo(0.62);
    expect(daylight(80, 0).keyIntensity).toBeCloseTo(4.2);
  });
  it('turns to night around the horizon', () => {
    expect([daylight(10, 0).night, daylight(0, 0).night, daylight(-10, 0).night]).toEqual([0, 0.5, 1]);
  });
  it('dims and greys the day in a storm', () => {
    const [clear, storm] = [daylight(45, 0), daylight(45, 1)];
    expect(storm.keyIntensity).toBeCloseTo(4.2 * 0.08);
    expect(storm.ambient).toBeCloseTo(0.72);
    expect(storm.exposure).toBeCloseTo(0.92 * 1.1);
    expect(storm.night).toBeCloseTo(0.72);
    expect(storm.zenith[2]).toBeLessThan(clear.zenith[2]);
    expect(spread(storm.horizon)).toBeLessThan(spread(clear.horizon));
    expect(spread(storm.zenith)).toBeLessThan(spread(clear.zenith));
    expect(spread(storm.glow)).toBeLessThan(spread(clear.glow));
    expect(storm.key).toEqual(clear.key);
  });
  it('rains only from a covered sky', () => {
    const wet = Array.from({ length: 101 }, (_, i) => i / 100).filter((s) => rainFor(s) > 0.01);
    expect(Math.min(...wet.map(overcastFor))).toBeGreaterThan(0.7);
    expect([overcastFor(0.03), rainFor(0.1)]).toEqual([0, 0]);
    expect([overcastFor(1), rainFor(1)]).toEqual([1, 1]);
  });
  it('takes the blue out of the sky as the cloud arrives', () => {
    expect(spread(daylight(45, 0.4).zenith)).toBeLessThan(spread(daylight(45, 0.03).zenith) * 0.2);
  });
  it('always returns displayable colours', async () => {
    await fc.assert(
      fc.property(altitude, fc.double({ min: -1, max: 2, noNaN: true }), (a, s) => {
        const d = daylight(a, s);
        return [...d.zenith, ...d.horizon, ...d.glow, ...d.key].every((v) => v >= 0 && v <= 1) && d.exposure > 0;
      }),
    );
  });
});

describe('clock', () => {
  it.each([
    [0, '00:00'],
    [605.9, '10:05'],
    [1439, '23:59'],
    [1441, '00:01'],
    [-1, '23:59'],
  ])('%s minutes reads %s', (m, text) => {
    expect(clock(m)).toBe(text);
  });
});
