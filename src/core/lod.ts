/** Fewer triangles for things that are small on screen. New index lists point into the same vertex buffers. */
import { MeshoptSimplifier } from 'meshoptimizer';
import { BufferAttribute, BufferGeometry } from 'three/webgpu';

export const simplifierReady = MeshoptSimplifier.ready;

/** Collapses edges until `ratio` of the triangles remain, or until the shape would drift by more than `error` of its size. */
export function simplify(g: BufferGeometry, ratio: number, error = 0.02, lockBorder = false): BufferGeometry {
  const { index } = g;
  const position = g.getAttribute('position');
  if (!index || !(position.array instanceof Float32Array)) return g;
  const from = Uint32Array.from(index.array);
  const goal = Math.floor((from.length * ratio) / 3) * 3;
  const flags = lockBorder ? (['LockBorder'] as const) : [];
  const [fewer] = MeshoptSimplifier.simplify(from, position.array, 3, goal, error, [...flags]);
  const out = new BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, a);
  out.setIndex(new BufferAttribute(position.count > 65_535 ? fewer : Uint16Array.from(fewer), 1));
  return out;
}
