/** Downloads an upstream asset once and caches it outside version control. */
import { mkdir } from 'node:fs/promises';

const CACHE = 'node_modules/.cache/upstream';
await mkdir(CACHE, { recursive: true });

export async function upstream(url: string): Promise<ArrayBuffer> {
  const file = Bun.file(`${CACHE}/${url.replace(/^https:\/\//, '').replaceAll(/[^\w.-]+/g, '_')}`);
  if (await file.exists()) return file.arrayBuffer();
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  // the handle above still believes the file is missing, so hand over the bytes themselves
  const body = await res.arrayBuffer();
  await Bun.write(file, body);
  return body;
}
