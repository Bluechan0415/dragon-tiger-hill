/** Stylised blood: droplets thrown from a hit, and splashes and pools on the ground which rain washes away. */
import { atan, float, mix, oneMinus, sin, smoothstep, uv, vec3 } from 'three/tsl';
import {
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three/webgpu';

import { U } from '../../core/rendering/shared-uniforms';
import type { NavigationFacade } from '../navigation/navigation-facade';

const DROPS = 160;
const STAINS = 96;
/** Seconds a stain stays in dry weather, and how long before the end it starts to shrink. */
const LASTS = 90;
const FADES = 20;
const UP = new Vector3(0, 1, 0);

const red = (r: number) => vec3(r, 0.004, 0.003).mul(mix(1, 0.3, U.night));

interface Drop {
  p: Vector3;
  v: Vector3;
  floor: number;
  left: number;
}
interface Stain {
  p: Vector3;
  q: Quaternion;
  size: number;
  age: number;
  left: number;
}

export class Gore {
  readonly group = new Group();
  private readonly drops: InstancedMesh;
  private readonly stains: InstancedMesh;
  private readonly flying: Drop[] = Array.from({ length: DROPS }, () => ({
    p: new Vector3(),
    v: new Vector3(),
    floor: 0,
    left: 0,
  }));
  readonly lying: Stain[] = Array.from({ length: STAINS }, () => ({
    p: new Vector3(),
    q: new Quaternion(),
    size: 0,
    age: 0,
    left: 0,
  }));
  private nextDrop = 0;
  private nextStain = 0;
  private readonly m = new Matrix4();
  private readonly s = new Vector3();

  constructor(private readonly navigation: NavigationFacade) {
    this.drops = new InstancedMesh(
      new OctahedronGeometry(0.04),
      Object.assign(new MeshBasicNodeMaterial(), { colorNode: red(0.3) }),
      DROPS,
    );
    const at = uv().sub(0.5);
    const angle = atan(at.y, at.x);
    // a ragged edge, so that no splash reads as a disc
    const edge = float(0.4)
      .add(sin(angle.mul(5)).mul(0.06))
      .add(sin(angle.mul(11)).mul(0.035));
    this.stains = new InstancedMesh(
      new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      Object.assign(
        new MeshBasicNodeMaterial({
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
        { colorNode: red(0.13), opacityNode: oneMinus(smoothstep(edge.sub(0.07), edge, at.length())).mul(0.9) },
      ),
      STAINS,
    );
    for (const mesh of [this.drops, this.stains]) {
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
    }
  }

  /** A stain on the ground under a point, tilted with it. */
  stain(p: Vector3, size: number) {
    const ground = this.navigation.footing({}, p);
    const s = this.lying[this.nextStain];
    this.nextStain = (this.nextStain + 1) % STAINS;
    // each a little higher than the last, so that two never fight over the same depth
    s.p.set(p.x, ground.y + 0.015 + (this.nextStain % 8) * 0.001, p.z);
    s.q.setFromUnitVectors(UP, this.s.set(-ground.alongX, 1, -ground.alongZ).normalize());
    s.q.multiply(new Quaternion().setFromAxisAngle(UP, Math.random() * 6.28));
    Object.assign(s, { size, age: 0, left: LASTS });
  }
  /** Blood thrown from a hit at `at`, carried along `push`. */
  spray(at: Vector3, push: Vector3, count: number) {
    const floor = this.navigation.floor(at);
    for (let i = 0; i < count; i++) {
      const d = this.flying[this.nextDrop];
      this.nextDrop = (this.nextDrop + 1) % DROPS;
      d.p.copy(at);
      d.v.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(3.5);
      d.v.addScaledVector(push, 1.5 + Math.random() * 2.5);
      d.floor = floor;
      d.left = 1.2;
    }
    const side = new Vector3(push.x, 0, push.z).multiplyScalar(0.9);
    this.stain(side.add(at), 0.35 + Math.random() * 0.4);
  }

  update(dt: number, storm: number) {
    let drops = 0;
    for (const [i, d] of this.flying.entries()) {
      d.left -= dt;
      d.v.y -= 9.8 * dt;
      d.p.addScaledVector(d.v, dt);
      if (d.p.y < d.floor) d.left = 0;
      if (d.left > 0) drops = i + 1;
      this.drops.setMatrixAt(i, d.left > 0 ? this.m.makeTranslation(d.p) : this.m.makeScale(0, 0, 0));
    }
    let stains = 0;
    for (const [i, s] of this.lying.entries()) {
      s.age += dt;
      s.left -= dt * (1 + storm * 8);
      const size = s.left > 0 ? s.size * Math.min(1, 0.4 + s.age * 0.4) * Math.min(1, s.left / FADES) : 0;
      if (size > 0) stains = i + 1;
      this.stains.setMatrixAt(i, this.m.compose(s.p, s.q, this.s.setScalar(size)));
    }
    for (const [mesh, count] of [
      [this.drops, drops],
      [this.stains, stains],
    ] as const) {
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
