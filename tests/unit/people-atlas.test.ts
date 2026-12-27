import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

/** A square of an atlas, its place given in fractions of the width. */
async function cell(name: string, x: number, y: number, s: number) {
  const image = sharp(`src/assets/people/${name}-color.webp`);
  const { width } = await image.metadata();
  const size = Math.round(s * width);
  const area = { left: Math.round(x * width), top: Math.round(y * width), width: size, height: size };
  const png = await image.extract(area).ensureAlpha().png().toBuffer();
  return sharp(png).stats();
}

describe('people atlases', () => {
  it.each(['kit', 'dot', 'lin', 'sung', 'p1', 'p3', 'p4', 'p5'])(
    'keeps the gaps between the hair of %s, and only there',
    async (name) => {
      expect((await cell(name, 0.625, 0.375, 0.25)).channels[3].min).toBeLessThan(115);
      expect((await cell(name, 0, 0, 0.625)).channels[3].min).toBe(255);
      expect((await cell(name, 0.625, 0, 0.375)).channels[3].min).toBe(255);
    },
  );

  it.each(['guard1', 'guard2', 'p8'])('gives the hat of %s its own picture', async (name) => {
    // an empty cell is the flat background colour
    expect((await cell(name, 0.625, 0.375, 0.25)).channels[0].stdev).toBeGreaterThan(5);
  });
});
