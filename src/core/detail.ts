/** Leaves out things too small to see. Every mesh may carry a reach, in metres, beyond which it is hidden. */
import { Mesh, type Object3D, type Vector3 } from 'three/webgpu';

/** Size classes: railings and window ledges, then street furniture and awnings, then buildings and ground. */
export type Size = 0 | 1 | 2;
export const sizeOf = (a: number, b: number, c = 0): Size => {
  // the middle dimension decides: a 10 metre rail is still only as visible as it is thick
  const [, middle] = [Math.abs(a), Math.abs(b), Math.abs(c)].toSorted((p, q) => q - p);
  return middle < 0.42 ? 0 : middle < 1.7 ? 1 : 2;
};
/** Small things are culled in small cells, so a street of railings is not all or nothing. */
export const CELL: Record<Size, number> = { 0: 32.5, 1: 65, 2: 130 };

export class Detail {
  private readonly items: { mesh: Mesh; x: number; y: number; z: number; reach: number; radius: number }[] = [];
  private readonly last = { x: Infinity, y: 0, z: 0, share: 1 };

  collect(root: Object3D) {
    root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const reach: unknown = o.userData['reach'];
      if (typeof reach !== 'number') return;
      const g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (!g.boundingSphere) return;
      const { center, radius } = g.boundingSphere;
      this.items.push({ mesh: o, x: center.x, y: center.y, z: center.z, reach, radius });
    });
  }
  /** `share` is how much of its usual reach everything keeps. */
  update(eye: Vector3, share: number) {
    if (share === this.last.share && Math.hypot(eye.x - this.last.x, eye.y - this.last.y, eye.z - this.last.z) < 2)
      return;
    Object.assign(this.last, { x: eye.x, y: eye.y, z: eye.z, share });
    for (const i of this.items)
      i.mesh.visible = (i.x - eye.x) ** 2 + (i.y - eye.y) ** 2 + (i.z - eye.z) ** 2 < (i.reach * share + i.radius) ** 2;
  }
}
