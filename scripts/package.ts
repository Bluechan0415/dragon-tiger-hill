/** Puts the two deliverables in `release/`: the single playable page, and the source with its whole git history. */
import { cp, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

import { $ } from 'bun';

const NAME = 'dragon-tiger-hill';
const dirty = await $`git status --porcelain`.text();
if (dirty) throw new Error(`Commit first, because the archive only holds what git knows about:\n${dirty}`);
await rm('release', { recursive: true, force: true });
await mkdir('release');
await cp('dist/index.html', 'release/Dragon Tiger Hill.html');
const copy = join('release', NAME);
await $`git clone --quiet --no-hardlinks . ${copy}`;
await $`git remote remove origin`.cwd(copy);
await $`git gc --quiet --aggressive --prune=now`.cwd(copy);
const commits = (await $`git rev-list --count HEAD`.cwd(copy).text()).trim();
// Windows has no zip, but its own tar writes one; the tar that comes with Git cannot
const zip =
  process.platform === 'win32' ? [`${process.env['SystemRoot']}\\System32\\tar.exe`, '-a', '-cf'] : ['zip', '-qr'];
await $`${zip} ${`${NAME}.zip`} ${NAME}`.cwd('release');
await rm(copy, { recursive: true });
process.stdout.write(`release/Dragon Tiger Hill.html\nrelease/${NAME}.zip, with ${commits} commits\n`);
