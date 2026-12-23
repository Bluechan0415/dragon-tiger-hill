/** Puts numbered pictures side by side in one JPEG, which is quicker to read than twenty files. */
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

import sharp from 'sharp';

const label = (text: string, width: number) =>
  Buffer.from(
    `<svg width="${width}" height="22"><rect width="${width}" height="22" fill="#000a"/><text x="6" y="16" font-family="sans-serif" font-size="13" fill="#fff">${text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</text></svg>`,
  );

export async function contactSheet(
  out: string,
  shots: readonly { image: Buffer; caption?: string }[],
  [width, height]: readonly [number, number],
  across = 2,
) {
  const columns = Math.min(across, shots.length);
  await mkdir(dirname(out), { recursive: true });
  const cells = await Promise.all(
    shots.map(async ({ image, caption }, i) => {
      const cell = sharp(image).resize(width, height);
      const input = await (
        caption ? cell.composite([{ input: label(caption, width), left: 0, top: 0 }]) : cell
      ).toBuffer();
      return { input, left: (i % columns) * width, top: Math.floor(i / columns) * height };
    }),
  );
  await sharp({
    create: {
      width: columns * width,
      height: Math.ceil(shots.length / columns) * height,
      channels: 3,
      background: '#000',
    },
  })
    .composite(cells)
    .jpeg({ quality: 86 })
    .toFile(out);
}
