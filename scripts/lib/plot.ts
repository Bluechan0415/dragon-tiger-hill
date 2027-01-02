/** Writes a plot as SVG and PNG, in the font of the game. */
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

import { chromium } from '@playwright/test';

/** `to` is the path without an extension. */
export async function picture(to: string, width: number, height: number, body: string) {
  // the font is carried inside the picture
  const faces = await Promise.all(
    [500, 600].map(async (weight) => {
      const font = Buffer.from(await Bun.file(`src/assets/fonts/barlow-${weight}.woff2`).arrayBuffer());
      return `@font-face{font-family:'Barlow Semi Condensed';font-weight:${weight};src:url(data:font/woff2;base64,${font.toString('base64')})}`;
    }),
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="Barlow Semi Condensed" font-weight="500">
<style>${faces.join('')}</style>
${body}
</svg>
`;
  await mkdir(dirname(to), { recursive: true });
  await Bun.write(`${to}.svg`, svg);
  const browser = await chromium.launch({ executablePath: process.env['CHROMIUM_PATH'] || undefined });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1920 / width });
  await page.setContent(`<body style="margin:0">${svg}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${to}.png` });
  await browser.close();
}
