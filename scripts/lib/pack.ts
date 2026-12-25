/** Writes geometry in the form `unpack` in src/core/geometry/baked.ts reads: positions, then normal, colour and surface per vertex. */
import { MeshoptSimplifier } from 'meshoptimizer';

await MeshoptSimplifier.ready;
const b64 = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');

export function pack(
  g: { pos: Float32Array; extra: Float32Array; idx: Uint32Array },
  tris: number,
  label: string,
  error = 0.012,
) {
  const [lod] = MeshoptSimplifier.simplifyWithAttributes(
    g.idx,
    g.pos,
    3,
    g.extra,
    10,
    [0.5, 0.5, 0.5, 1, 1, 1, 0.2, 0.2, 0.2, 0.2],
    null,
    tris * 3,
    error,
    [],
  );
  const map = new Map<number, number>();
  const i = Uint32Array.from(lod, (q) => {
    const seen = map.get(q);
    if (seen !== undefined) return seen;
    map.set(q, map.size);
    return map.size - 1;
  });
  const [p, a] = [new Float32Array(map.size * 3), new Float32Array(map.size * 10)];
  for (const [from, to] of map) {
    p.set(g.pos.subarray(from * 3, from * 3 + 3), to * 3);
    a.set(g.extra.subarray(from * 10, from * 10 + 10), to * 10);
  }
  process.stdout.write(`${label}: ${g.idx.length / 3} → ${i.length / 3} tris\n`);
  return { p: b64(p), a: b64(a), i: b64(i) };
}
