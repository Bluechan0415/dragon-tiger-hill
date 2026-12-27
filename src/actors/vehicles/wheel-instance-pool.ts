import { DynamicDrawUsage, type Group, InstancedMesh, type Material, type Matrix4 } from 'three/webgpu';

import { MOVING } from '../../core/geometry/geometry-builder';
import { createWheelGeometry, DESIGN_NAMES, type Detail, type WheelDesign } from './wheel-factory';

const MOST = 260;
/** Every wheel in the world, in one draw for each design and level of detail that is on screen. */
export class WheelInstancePool {
  private readonly pools = new Map<string, InstancedMesh>();

  /** Builds them all at once: one that first appeared during a ride would stop the game for a moment. */
  constructor(group: Group, material: Material, reach: number) {
    for (const design of DESIGN_NAMES)
      for (const detail of ['still', 'fast', 'far'] as const) {
        const mesh = new InstancedMesh(createWheelGeometry(design, detail), material, MOST);
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        Object.assign(mesh.userData, { reach, living: true });
        mesh.layers.enable(MOVING);
        mesh.count = 0;
        this.pools.set(design + detail, mesh);
        group.add(mesh);
      }
  }
  clear() {
    for (const mesh of this.pools.values()) mesh.count = 0;
  }
  add(design: WheelDesign, detail: Detail, at: Matrix4) {
    const mesh = this.pools.get(design + detail);
    if (!mesh || mesh.count >= MOST) return;
    mesh.setMatrixAt(mesh.count, at);
    mesh.count += 1;
  }
  commit() {
    for (const mesh of this.pools.values()) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = mesh.visible;
    }
  }
}
