/** Contact shadows for everything that moves. They ground people and cars even in the shade, where the sun casts none. */
import {
  DynamicDrawUsage,
  InstancedMesh,
  type Material,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three/webgpu';

const MOST = 96;
const [m4, at, turn, size, UP] = [new Matrix4(), new Vector3(), new Quaternion(), new Vector3(), new Vector3(0, 1, 0)];

export class Blobs {
  readonly mesh: InstancedMesh;
  private used = 0;

  constructor(material: Material) {
    this.mesh = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, MOST);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  /** A shadow `wide` by `long` metres, facing along a heading. */
  lay(x: number, y: number, z: number, heading: number, wide: number, long: number) {
    this.under(at.set(x, y, z), turn.setFromAxisAngle(UP, heading), wide, long);
  }
  /** Follows the tilt of a vehicle, so the shadow stays on a sloping road. */
  under(p: Vector3, rotation: Quaternion, wide: number, long: number, sole = 0) {
    if (this.used >= MOST) return;
    m4.compose(p, rotation, size.set(wide, 1, long));
    m4.elements[13] += sole + 0.05;
    this.mesh.setMatrixAt(this.used, m4);
    this.used += 1;
  }
  commit() {
    this.mesh.count = this.used;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.used = 0;
  }
}
