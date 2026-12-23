/** Carries large files inside the page as inert text, so the JavaScript engine never has to parse them. */
import { readdir, readFile } from 'node:fs/promises';

import type { Plugin } from 'vite';

export function attachments(folders: readonly string[]): Plugin {
  return {
    name: 'attachments',
    transformIndexHtml: {
      order: 'post',
      async handler() {
        const files = await Promise.all(
          folders.map(async (folder) =>
            (await readdir(folder)).filter((f) => /\.(mp3|webp|bin)$/.test(f)).map((f) => `${folder}/${f}`),
          ),
        );
        return Promise.all(
          files.flat().map(async (path) => ({
            tag: 'script',
            attrs: { type: 'application/octet-stream', id: path.replace('src/assets/', '') },
            children: (await readFile(path)).toString('base64'),
            injectTo: 'body' as const,
          })),
        );
      },
    },
  };
}
