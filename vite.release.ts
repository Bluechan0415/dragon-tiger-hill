/** Puts the version of the web build in its page and in version.txt beside it. src/game/release.ts compares the two. */
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { Plugin } from 'vite';

type Out = { type: 'chunk'; code: string } | { type: 'asset'; source: string | Uint8Array };

/** Marks the page with a version that changes with any file. The page is hashed before it gets the mark. */
export function stamp(bundle: Readonly<Record<string, Out>>): string {
  const hash = createHash('sha256');
  for (const [name, out] of Object.entries(bundle).toSorted(([a], [b]) => a.localeCompare(b)))
    if (!name.endsWith('.map')) hash.update(name).update(out.type === 'chunk' ? out.code : out.source);
  const version = hash.digest('hex').slice(0, 10);
  const page = bundle['index.html'];
  if (page?.type !== 'asset' || typeof page.source !== 'string') throw new Error('The build has no page');
  page.source = page.source.replace('</head>', `<meta name="version" content="${version}"></head>`);
  return version;
}

export function release(): Plugin {
  let version = '';
  return {
    name: 'release',
    generateBundle: {
      order: 'post', // after everything else is in the bundle, and before the offline plugin reads the page
      handler(_, bundle) {
        version = stamp(bundle);
      },
    },
    // not part of the bundle, or the offline worker would save it and answer with the old one
    writeBundle: ({ dir = '' }) => writeFile(join(dir, 'version.txt'), version),
  };
}
