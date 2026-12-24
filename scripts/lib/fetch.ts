/** Downloads an upstream asset once and caches it outside version control. */
import { mkdir } from 'node:fs/promises';

import pRetry, { AbortError } from 'p-retry';

const CACHE = 'node_modules/.cache/upstream';
await mkdir(CACHE, { recursive: true });

export async function upstream(url: string): Promise<ArrayBuffer> {
  const file = Bun.file(`${CACHE}/${url.replace(/^https:\/\//, '').replaceAll(/[^\w.-]+/g, '_')}`);
  if (await file.exists()) return file.arrayBuffer();
  const body = await pRetry(
    async () => {
      const res = await fetch(url);
      if (res.status === 404) throw new AbortError(`404 ${url}`);
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return res.arrayBuffer();
    },
    { retries: 3 },
  );
  await Bun.write(file, body);
  // the handle above still believes the file is missing, so hand over the bytes themselves
  return body;
}
