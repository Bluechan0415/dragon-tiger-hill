/**
 * Lets the game be added to a phone's home screen, where it opens without the browser around it. Only on web hosts: a page
 * opened from a file cannot be added, and would report the missing files as errors.
 */
import { readFile } from 'node:fs/promises';

import sharp from 'sharp';
import type { HtmlTagDescriptor, Plugin } from 'vite';

const ICON = 'public/icon.svg';
const icon = (size: number) => ({ src: `./icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png' });
const manifest = {
  name: '龍虎山 Dragon Tiger Hill',
  short_name: '龍虎山',
  lang: 'zh-Hant-HK',
  start_url: './',
  scope: './',
  display: 'fullscreen',
  orientation: 'landscape',
  launch_handler: { client_mode: 'focus-existing' }, // opening it again must not reload a mission
  background_color: '#15120f',
  theme_color: '#15120f',
  icons: [icon(192), icon(512), { ...icon(512), purpose: 'maskable' }],
};
const link = (attrs: Record<string, string>): HtmlTagDescriptor => ({ tag: 'link', attrs, injectTo: 'head' });

export const homescreen = (): Plugin => ({
  name: 'homescreen',
  async generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(manifest) });
    const drawing = await readFile(ICON);
    // iPhones only take a PNG, of 180 pixels
    await Promise.all(
      [180, 192, 512].map(async (size) => {
        const source = await sharp(drawing, { density: 72 * (size / 32) })
          .resize(size)
          .png()
          .toBuffer();
        this.emitFile({ type: 'asset', fileName: `icon-${size}.png`, source });
      }),
    );
  },
  transformIndexHtml: () => [
    link({ rel: 'manifest', href: './manifest.webmanifest' }),
    link({ rel: 'apple-touch-icon', href: './icon-180.png' }),
  ],
});
