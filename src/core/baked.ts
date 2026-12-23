import { BufferAttribute, BufferGeometry, InterleavedBuffer } from 'three/webgpu';

const floats = (s: string) => new Float32Array(Uint8Array.from(atob(s), (c) => c.codePointAt(0) ?? 0).buffer);
/** Unpacks geometry written by scripts/lib/pack.ts: position, then normal + colour + surface per vertex. */
export function unpack(b: { p: string; a: string; i: string }): BufferGeometry {
  const g = new BufferGeometry();
  const packed = new InterleavedBuffer(floats(b.a), 10);
  g.setAttribute('position', new BufferAttribute(floats(b.p), 3));
  const split = (size: number, first: number) => {
    const out = new Float32Array(packed.count * size);
    for (let i = 0; i < packed.count; i++)
      for (let k = 0; k < size; k++) out[i * size + k] = packed.array[i * 10 + first + k];
    return new BufferAttribute(out, size);
  };
  g.setAttribute('normal', split(3, 0));
  g.setAttribute('color', split(3, 3));
  g.setAttribute('aux', split(4, 6));
  g.setIndex(new BufferAttribute(new Uint32Array(Uint8Array.from(atob(b.i), (c) => c.codePointAt(0) ?? 0).buffer), 1));
  return g;
}

