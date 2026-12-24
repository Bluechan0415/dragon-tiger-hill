/**
 * Carries large files inside the page as inert text, so the JavaScript engine never has to parse them. On a web host they
 * are files of their own instead, and the page only holds their addresses.
 */
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';

import type { Plugin } from 'vite';

export function attachments(folders: readonly string[], apart: boolean): Plugin {
  const list = async () => {
    const files = await Promise.all(
      folders.map(async (folder) =>
        (await readdir(folder)).filter((f) => /\.(mp3|webp|bin)$/.test(f)).map((f) => `${folder}/${f}`),
      ),
    );
    return Promise.all(
      files.flat().map(async (path) => {
        const source = await readFile(path);
        const id = path.replace('src/assets/', '');
        // the name changes with the contents, so browsers may keep a file for good
        const hash = createHash('sha256').update(source).digest('hex').slice(0, 10);
        return { id, source, fileName: `assets/${id.replace(/(\.\w+)$/, `-${hash}$1`)}` };
      }),
    );
  };
  return {
    name: 'attachments',
    async generateBundle() {
      if (!apart) return;
      for (const { fileName, source } of await list()) this.emitFile({ type: 'asset', fileName, source });
    },
    transformIndexHtml: {
      order: 'post',
      async handler() {
        return (await list()).map(({ id, fileName, source }) => ({
          tag: 'script',
          attrs: { type: 'application/octet-stream', id, ...(apart && { src: `./${fileName}` }) },
          children: apart ? '' : source.toString('base64'),
          injectTo: 'body' as const,
        }));
      },
    },
  };
}
