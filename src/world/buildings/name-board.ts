import type { GeometryBuilder } from '../../core/geometry/geometry-builder';
import { metal } from './facade';
import { HORIZONTAL, signUV } from './signs';

/** A framed board on a wall facing local +z. */
export function nameBoard(k: GeometryBuilder, name: string, x: number, y: number, z: number, w: number, h: number) {
  const id = HORIZONTAL.findIndex((s) => s.zh === name);
  if (id < 0) throw new Error('Missing sign for ' + name);
  k.box(metal('#303e40'), x, y - 0.055, z + 0.06, w + 0.12, h + 0.11, 0.12);
  const a = x - w / 2,
    b = x + w / 2,
    f = z + 0.13;
  k.quad({ mat: 'sign', a: [0, 0, 0.68, 0] }, [a, y, f], [b, y, f], [b, y + h, f], [a, y + h, f], signUV('h', id));
}
