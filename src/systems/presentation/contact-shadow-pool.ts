/** Contact shadows for everything that moves. They ground people and cars even in the shade, where the sun casts none. */
import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three/webgpu';

import type { Person } from '../../actors/people/person';
import type { BoneName } from '../../actors/people/skeleton';
import { clamp } from '../../logic/math';
import type { Spot } from '../navigation/navigation-facade';

const MOST = 320;
/** How far away, in metres, the feet stop having shadows of their own. */
const FEET = 30;
const [m4, at, turn, size] = [new Matrix4(), new Vector3(), new Quaternion(), new Vector3()];
const [heel, tip, UP] = [new Vector3(), new Vector3(), new Vector3(0, 1, 0)];
const [root, slope, tilt] = [new Vector3(), new Vector3(), new Quaternion()];

export class ContactShadowPool {
  readonly mesh: InstancedMesh;
  private readonly form = new InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
  private used = 0;

  constructor(material: Material) {
    const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.form.setUsage(DynamicDrawUsage);
    plane.setAttribute('form', this.form);
    this.mesh = new InstancedMesh(plane, material, MOST);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  /** Two soles that darken the ground as they come down on it, and a faint patch below the body, standing or lying. */
  person(p: Person, ground: number, from: number, floor: (p: Spot) => number) {
    const { x, z } = p.root.position;
    const rise = (dx: number, dz: number) => {
      const step = floor({ x: x + dx, y: ground, z: z + dz }) - floor({ x: x - dx, y: ground, z: z - dz });
      return Math.abs(step) < 0.4 ? step / 0.6 : 0;
    };
    // close by, the patches lie flat on the slope, below the shoes; from afar it is enough that they stay in sight
    const near = from < FEET;
    slope.set(0, 1, 0);
    if (near) slope.set(-rise(0.3, 0), 1, -rise(0, 0.3)).normalize();
    root.set(x, ground + (near ? 0.012 : 0.05), z);
    const joint = (bone: BoneName, out: Vector3) => {
      const b = p.bones.get(bone);
      b?.updateWorldMatrix(true, false);
      return b ? out.setFromMatrixPosition(b.matrixWorld) : out.copy(p.root.position);
    };
    joint('hips', heel);
    const low = clamp(1 - (heel.y - ground) / 0.9, 0, 1);
    this.between(heel, joint('head', tip), 0.95, 0.85, 0.5 + low * 0.2);
    if (!near) return;
    for (const side of ['L', 'R'] as const) {
      joint(`foot${side}`, heel);
      joint(`toe${side}`, tip);
      const lift = clamp((Math.min(heel.y - 0.08, tip.y) - ground) / 0.3, 0, 1);
      this.between(heel, tip, 0.34 + lift * 0.2, 0.36 + lift * 0.2, 0.85 * (1 - lift));
    }
  }
  /** An oval on the ground below two points, reaching `more` metres past them in all. */
  private between(a: Vector3, b: Vector3, wide: number, more: number, dark: number) {
    const [x, z] = [b.x - a.x, b.z - a.z];
    turn.setFromAxisAngle(UP, Math.atan2(x, z)).premultiply(tilt.setFromUnitVectors(UP, slope));
    at.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
    at.y = root.y - ((at.x - root.x) * slope.x + (at.z - root.z) * slope.z) / slope.y;
    this.lay(at, turn, wide, more + Math.hypot(x, z), 0, 0, dark);
  }
  /** Follows the tilt of a vehicle, so the shadow stays on a sloping road. `core` is 0 for an oval, more for a box. */
  under(p: Vector3, rotation: Quaternion, wide: number, long: number, sole: number, core: number) {
    this.lay(p, rotation, wide, long, sole + 0.05, core, 0.72);
  }
  private lay(p: Vector3, rotation: Quaternion, wide: number, long: number, up: number, core: number, dark: number) {
    if (this.used >= MOST) return;
    m4.compose(p, rotation, size.set(wide, 1, long));
    m4.elements[13] += up;
    this.mesh.setMatrixAt(this.used, m4);
    this.form.setXY(this.used, core, dark);
    this.used += 1;
  }
  commit() {
    this.mesh.count = this.used;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.form.needsUpdate = true;
    this.used = 0;
  }
}
