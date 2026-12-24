/** Which characters of the page's script ran, kept as one byte each, so that any number of runs merge by OR. */
import { createHash } from 'node:crypto';

interface Ran {
  functions: { ranges: { startOffset: number; endOffset: number; count: number }[] }[];
}

/** The HTML parser turns CR LF into LF, so a script read from the file has to match what the browser saw. */
export const scriptId = (source: string) =>
  createHash('sha256').update(source.replaceAll('\r\n', '\n')).digest('hex').slice(0, 12);

export function paint(entry: Ran, length: number): Uint8Array {
  const ran = new Uint8Array(length);
  const ranges = entry.functions.flatMap((f) => f.ranges);
  // outer ranges first, so that a block which never ran is painted over the function around it
  ranges.sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset);
  for (const { startOffset, endOffset, count } of ranges) ran.fill(count > 0 ? 1 : 0, startOffset, endOffset);
  return ran;
}
