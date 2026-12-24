/**
 * Saves the processor work on things that never move.
 *
 * Before every draw three.js works out each uniform and looks at each texture of a material with shader nodes again,
 * object by object. For scenery the answers stay the same, so once is enough.
 */
import {
  type Material,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  NodeMaterialObserver,
  type Object3D,
  RenderObjectRefreshType,
} from 'three/webgpu';

/** Goes up when something that scenery keeps a copy of has changed, such as the middle of the sharp shadow map. */
let edition = 0;
export const refreshScenery = () => {
  edition += 1;
};

/** Tells the renderer what to send again for an object. */
class StillObserver extends NodeMaterialObserver {
  private readonly sent = new WeakMap<object, number>();

  needsRefresh(drawn: { object: Object3D }, frame: { renderId: number }) {
    const first = this.renderId !== frame.renderId;
    this.renderId = frame.renderId;
    // whatever moves is sent every time, as three.js does
    if (!drawn.object.static || this.sent.get(drawn) !== edition) {
      this.sent.set(drawn, edition);
      return RenderObjectRefreshType.FULL;
    }
    // weather, light and camera are shared, so one object a frame sends them for all
    return first ? RenderObjectRefreshType.SHARED : RenderObjectRefreshType.NONE;
  }
}

/** Marks everything in a group as scenery that stays where it is. */
export function settle(root: Object3D) {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const material: Material = o.material;
    if (!(material instanceof MeshBasicNodeMaterial || material instanceof MeshStandardNodeMaterial)) return;
    o.static = true;
    material.setupObserver = (builder) => new StillObserver(builder);
  });
}
