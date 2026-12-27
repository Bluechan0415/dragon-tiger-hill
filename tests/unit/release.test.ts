import { describe, expect, it } from 'vitest';

import { stamp } from '../../vite.release';

const bundle = (script: string, map = '{}') => ({
  'index.html': { type: 'asset' as const, source: '<head></head>' },
  'assets/index-a.js': { type: 'chunk' as const, code: script },
  'assets/index-a.js.map': { type: 'asset' as const, source: map },
});

describe('the version of the web build', () => {
  it('changes with any file but the source maps', () => {
    expect(stamp(bundle('a'))).toMatch(/^[0-9a-f]{10}$/u);
    expect(stamp(bundle('a', 'other'))).toBe(stamp(bundle('a')));
    expect(stamp(bundle('b'))).not.toBe(stamp(bundle('a')));
  });
  it('is in the page', () => {
    const files = bundle('a');
    const version = stamp(files);
    expect(files['index.html'].source).toBe(`<head><meta name="version" content="${version}"></head>`);
  });
});
