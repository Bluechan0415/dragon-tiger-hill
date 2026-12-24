import { describe, expect, it } from 'vitest';

import { brief, fit, scrub, stamp, Trace } from '../../src/core/trace';

describe('trace', () => {
  it('merges repeats and puts the newest last', () => {
    const t = new Trace();
    t.add(0, 'phase', 'title');
    for (let i = 0; i < 37; i++) t.add(65 + i, 'error', 'device lost');
    t.add(101, 'phase', 'paused');
    t.add(102, 'error', 'device lost');
    expect(t.lines()).toEqual(['0:00 phase title', '1:41 phase paused', '1:05 error device lost x38 until 1:42']);
  });
  it('keeps the order of what happens again later', () => {
    const t = new Trace();
    for (const [i, phase] of ['playing', 'paused', 'playing'].entries()) t.add(i * 5, 'phase', phase);
    expect(t.lines()).toEqual(['0:00 phase playing', '0:05 phase paused', '0:10 phase playing']);
  });
  it('does not merge things that happened far apart', () => {
    const t = new Trace();
    t.add(0, 'hidden');
    for (let i = 0; i < 10; i++) t.add(i, 'step', `m${i}`);
    t.add(20, 'hidden');
    expect(t.lines().filter((l) => l.includes('hidden'))).toEqual(['0:00 hidden', '0:20 hidden']);
  });
  it('stays small however much happens', () => {
    const t = new Trace();
    for (let i = 0; i < 5000; i++) t.add(i, 'error', `${i} ${'long '.repeat(400)}`);
    const lines = t.lines();
    expect(lines.length).toBeLessThan(60);
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThan(260);
    const text = fit(['version 1', 'events'], lines, 2700);
    expect(text.length).toBeLessThanOrEqual(2700);
    expect(text).toMatch(/^version 1\nevents\n/u);
    expect(text).toContain(lines.at(-1));
    expect(fit(['x'.repeat(9000)], lines, 2700)).toHaveLength(2700);
  });
  it.each([
    ['GET https://play.example.org/game/?name=chan&key=1 failed', 'GET failed'],
    ['f (https://a.example.org/assets/index-B1.js?v=2:10:44)', 'f (index-B1.js:10:44)'],
    ['f (file:///C:/Users/chan/Desktop/index.html:10:44)', 'f (index.html:10:44)'],
    [String.raw`open C:\Users\chan\save.txt`, 'open save.txt'],
    ['open /home/chan/save.txt', 'open save.txt'],
    [String.raw`open C:\Users\Chan Tai Man\My Games\save.txt failed`, 'open save.txt failed'],
    ['open C:/Users/Chan Tai Man/index.html:10:44', 'open index.html:10:44'],
    [String.raw`cannot enter C:\Users\Chan Tai`, 'cannot enter'],
    ['GET https://play.example.org/user/chan-tai failed', 'GET failed'],
    ['cannot enter /home/chan', 'cannot enter'],
    ['mail chan.tai@example.org now', 'mail <mail> now'],
    ['data:audio/mpeg;base64,AAAA bad', 'data: bad'],
    ['陳大文\n  said “no”', 'said no'],
    ['Minified React error #418; 3/4 done?', 'Minified React error #418; 3/4 done?'],
  ])('leaves out who and where: %s', (text, clean) => {
    expect(scrub(text)).toBe(clean);
    const t = new Trace();
    t.add(0, 'error', text);
    expect(t.lines()).toEqual([`0:00 error ${clean}`]);
  });
  it('shortens an error to its message and first places', () => {
    const fault = new TypeError('x is null');
    fault.stack =
      'TypeError: x is null\n    at a (f.js:1:2)\n    at b (f.js:3:4)\n    at c (f.js:5:6)\n    at d (f.js:7:8)';
    expect(brief(fault)).toBe('TypeError: x is null < a (f.js:1:2) < b (f.js:3:4) < c (f.js:5:6)');
    expect(brief('gone')).toBe('gone');
    expect(stamp(3725)).toBe('62:05');
  });
});
