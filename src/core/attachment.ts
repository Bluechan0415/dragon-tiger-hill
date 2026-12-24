/** Reads a file that the build tucked into the page, or left beside it on a web host (see vite.attachments.ts). */
import pRetry, { AbortError } from 'p-retry';

const MIME: Record<string, string> = { mp3: 'audio/mpeg', webp: 'image/webp' };

export async function attachment(path: string): Promise<Blob> {
  const holder = document.getElementById(path);
  if (!holder) throw new Error(`No attachment ${path}`);
  const type = MIME[path.slice(path.lastIndexOf('.') + 1)] ?? 'application/octet-stream';
  const from = holder.getAttribute('src') ?? `data:${type};base64,${holder.textContent}`;
  return pRetry(
    async () => {
      const reply = await fetch(from);
      const fault = `Could not download ${path}: ${reply.status}`;
      // asking again does not bring back a file that is not there
      if (reply.status === 404) throw new AbortError(fault);
      if (!reply.ok) throw new Error(fault);
      return reply.blob();
    },
    { retries: 3, minTimeout: 400 },
  );
}
/** Decodes a picture to raw pixels at the size asked for. */
export async function pixels(path: string, size: number): Promise<Uint8Array<ArrayBuffer>> {
  const image = await createImageBitmap(await attachment(path), {
    resizeWidth: size,
    resizeHeight: size,
    resizeQuality: 'high',
    colorSpaceConversion: 'none',
  });
  const canvas = new OffscreenCanvas(size, size);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('No 2D canvas');
  // textures start at the bottom left, pictures at the top left
  g.translate(0, size);
  g.scale(1, -1);
  g.drawImage(image, 0, 0);
  image.close();
  return new Uint8Array(g.getImageData(0, 0, size, size).data.buffer);
}
