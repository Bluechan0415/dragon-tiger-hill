/** Downloads an upstream asset once and caches it outside version control. */
import { mkdir } from 'node:fs/promises';

import pRetry, { AbortError } from 'p-retry';

const CACHE = 'node_modules/.cache/upstream';
await mkdir(CACHE, { recursive: true });

/** Windows refuses long paths, so a long address keeps its start and gets a hash. */
const cacheName = (url: string) => {
  const name = url.replace(/^https:\/\//, '').replaceAll(/[^\w.-]+/g, '_');
  return name.length > 120 ? `${name.slice(0, 100)}_${Bun.hash(url).toString(36)}` : name;
};

const CLIENT = 'asset-downloader/1.0';
/** Wikimedia serves only scripts that say how to reach their owner: https://foundation.wikimedia.org/wiki/Policy:User-Agent_policy */
const clientFor = (host: string) =>
  /(?:^|\.)wikimedia\.org$/u.test(host) ? `${CLIENT} (https://github.com/eric15342335/dragon-tiger-hill)` : CLIENT;

/** Servers that asked for a longer break than is worth waiting for, and when they may be asked again. */
const resting = new Map<string, number>();

/** Asks for an address up to four times. A busy server gets the break it asks for, or no more requests if that is long. */
export const ask = (url: string, method: 'GET' | 'HEAD' = 'GET'): Promise<Response> =>
  pRetry(
    async () => {
      const { host } = new URL(url);
      const rest = Math.ceil(((resting.get(host) ?? 0) - Date.now()) / 1000);
      if (rest > 0) throw new AbortError(`${host} wants no requests for ${rest} s, so run this again later`);
      const res = await fetch(url, {
        method,
        headers: { 'User-Agent': clientFor(host) },
        signal: AbortSignal.timeout(120_000),
      });
      if (res.ok) return res;
      if (res.status === 429 || res.status === 503) {
        // Wikimedia answers so when it refuses a script, and asking again does not help
        const refused = res.statusText.includes('robot policy');
        const wait = refused ? 3600 : Number(res.headers.get('retry-after')) || 5;
        if (wait > 60) resting.set(host, Date.now() + wait * 1000);
        else await Bun.sleep(wait * 1000);
      } else if (res.status < 500) throw new AbortError(`${res.status} ${url}`);
      throw new Error(`${res.status} ${url}`);
    },
    { retries: 3 },
  );

export async function upstream(url: string): Promise<ArrayBuffer> {
  const file = Bun.file(`${CACHE}/${cacheName(url)}`);
  if (await file.exists()) return file.arrayBuffer();
  const body = await (await ask(url)).arrayBuffer();
  await Bun.write(file, body);
  // the handle above still believes the file is missing, so hand over the bytes themselves
  return body;
}
