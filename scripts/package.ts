/** Puts the two deliverables in `release/`: the single playable page and the source archive. */
import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { $ } from 'bun';

const NAME = 'dragon-tiger-hill';
await rm('release', { recursive: true, force: true });
const root = join('release', NAME);
await mkdir(root, { recursive: true });
await cp('dist/index.html', 'release/Dragon Tiger Hill.html');
const listed = await $`git ls-files --cached --others --exclude-standard`.text();
const files = listed.split('\n').filter((f) => f && !f.startsWith('release/'));
await Promise.all(
  files.map(async (f) => {
    await mkdir(dirname(join(root, f)), { recursive: true });
    await cp(f, join(root, f));
  }),
);
await $`zip -qr ${`${NAME}.zip`} ${NAME}`.cwd('release');
await rm(root, { recursive: true });
process.stdout.write(`release/Dragon Tiger Hill.html\nrelease/${NAME}.zip (${files.length} files)\n`);
