import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { another, MOODS, STATIONS } from '../../src/logic/music';

describe('music', () => {
  it('never picks the same recording twice in a row', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...Object.values(MOODS)),
        fc.array(fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true }), { minLength: 2 }),
        (files, rolls) => {
          let last: string | undefined;
          for (const roll of rolls) {
            const next = another(files, last, roll);
            expect(files).toContain(next);
            expect(next).not.toBe(last);
            last = next;
          }
        },
      ),
    );
  });
  it('can reach every other recording, repeats a lone one and gives nothing for none', () => {
    expect([another(['a', 'b', 'c'], 'a', 0), another(['a', 'b', 'c'], 'a', 0.99)]).toEqual(['b', 'c']);
    expect(another(['a'], 'a', 0.5)).toBe('a');
    expect(another([], undefined, 0.5)).toBeUndefined();
  });
  it('has every recording on the radio, once', () => {
    const onAir = STATIONS.flatMap(({ songs }) => songs.map(({ file }) => file));
    expect(new Set(onAir).size).toBe(onAir.length);
    for (const file of Object.values(MOODS).flat()) expect(onAir).toContain(file);
    expect(onAir).toHaveLength(28);
  });
  it('has at least two recordings for every mood and every station', () => {
    for (const files of Object.values(MOODS)) expect(files.length).toBeGreaterThanOrEqual(2);
    for (const { songs } of STATIONS.filter((s) => s.songs.length)) expect(songs.length).toBeGreaterThanOrEqual(2);
  });
});
