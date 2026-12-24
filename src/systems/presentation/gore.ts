/** Stylised gore: droplets thrown from a hit, stains on the ground which rain washes away, and limbs that come off. */
import { atan, float, mix, oneMinus, sin, smoothstep, uv, vec3 } from 'three/tsl';
import {
  CapsuleGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three/webgpu';

import type { Person } from '../../actors/people/person';
import { U } from '../../core/rendering/shared-uniforms';
import type { NavigationFacade } from '../navigation/navigation-facade';

const DROPS = 160;
const STAINS = 96;
/** Seconds a stain stays in dry weather, and how long before the end it starts to shrink. */
const LASTS = 90;
const FADES = 20;
const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(1, 0, 0);
const PIECES = 24;
const SCORCHES = 12;
/** What can come off: the bone that is shrunk away, and the shape and colour of the piece thrown in its place. */
const LIMBS = [
  { bone: 'armL', size: [1, 1, 1], colour: 0xa9745a, height: 1.3 },
  { bone: 'armR', size: [1, 1, 1], colour: 0xa9745a, height: 1.3 },
  { bone: 'legL', size: [1.3, 1.4, 1.3], colour: 0x22252c, height: 0.7 },
  { bone: 'legR', size: [1.3, 1.4, 1.3], colour: 0x22252c, height: 0.7 },
  { bone: 'head', size: [1.7, 0.4, 1.7], colour: 0xa9745a, height: 1.65 },
] as const;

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

interface Piece extends Drop {
  spin: number;
  turn: number;
  size: Vector3;
}

/** For a flat mark, pulled towards the eye so that the ground does not swallow it. */
const flat = () =>
  new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

export class Gore {
  readonly group = new Group();
  private readonly drops: InstancedMesh;
  private readonly stains: InstancedMesh;
  private readonly soot: InstancedMesh;
  private nextSoot = 0;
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
  private readonly limbs: InstancedMesh;
  private readonly pieces: Piece[] = Array.from({ length: PIECES }, () => ({
    p: new Vector3(),
    v: new Vector3(),
    floor: 0,
    left: 0,
    spin: 0,
    turn: 0,
    size: new Vector3(),
  }));
  private nextPiece = 0;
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
    const patch = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.stains = new InstancedMesh(
      patch,
      Object.assign(flat(), {
        colorNode: red(0.13),
        opacityNode: oneMinus(smoothstep(edge.sub(0.07), edge, at.length())).mul(0.9),
      }),
      STAINS,
    );
    this.soot = new InstancedMesh(
      patch,
      Object.assign(flat(), {
        colorNode: vec3(0.006, 0.005, 0.004),
        opacityNode: oneMinus(smoothstep(edge.sub(0.16), edge, at.length())).mul(0.92),
      }),
      SCORCHES,
    );
    for (let i = 0; i < SCORCHES; i++) this.soot.setMatrixAt(i, this.m.makeScale(0, 0, 0));
    this.limbs = new InstancedMesh(
      new CapsuleGeometry(0.07, 0.45, 3, 8),
      Object.assign(new MeshBasicNodeMaterial(), { colorNode: vec3(mix(0.7, 0.2, U.night)) }),
      PIECES,
    );
    for (let i = 0; i < PIECES; i++) this.limbs.setColorAt(i, new Color());
    for (const mesh of [this.soot, this.drops, this.stains, this.limbs]) {
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
    }
  }

  /** A stain on the ground under a point, tilted with it. */
  stain(p: Vector3, size: number) {
    const s = this.lying[this.nextStain];
    this.nextStain = (this.nextStain + 1) % STAINS;
    // each a little higher than the last, so that two never fight over the same depth
    this.lay(p, 0.015 + (this.nextStain % 8) * 0.001, s.p, s.q);
    Object.assign(s, { size, age: 0, left: LASTS });
  }
  /** A black burn on the ground, which stays until newer ones have taken its place. */
  scorch(p: Vector3, size: number) {
    const [at, turn] = [new Vector3(), new Quaternion()];
    this.lay(p, 0.01, at, turn);
    this.soot.setMatrixAt(this.nextSoot, this.m.compose(at, turn, this.s.setScalar(size)));
    this.nextSoot = (this.nextSoot + 1) % SCORCHES;
    this.soot.visible = true;
    this.soot.instanceMatrix.needsUpdate = true;
  }
  /** Where something flat lies on the ground under `p`, tilted with it and turned by chance. */
  private lay(p: Vector3, lift: number, at: Vector3, turn: Quaternion) {
    const ground = this.navigation.footing({}, p);
    at.set(p.x, ground.y + lift, p.z);
    turn.setFromUnitVectors(UP, this.s.set(-ground.alongX, 1, -ground.alongZ).normalize());
    turn.multiply(new Quaternion().setFromAxisAngle(UP, Math.random() * 6.28));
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

  /** Takes a limb off someone and throws it along `push`. Which one is chance unless `limb` says. */
  sever(person: Person, push: Vector3, limb = Math.floor(Math.random() * LIMBS.length)) {
    const { bone, size, colour, height } = LIMBS[limb];
    const joint = person.bones.get(bone);
    if (!joint || joint.scale.x < 1) return;
    joint.scale.setScalar(0.001);
    const i = this.nextPiece;
    this.nextPiece = (i + 1) % PIECES;
    const d = this.pieces[i];
    d.p.copy(person.root.position);
    d.floor = this.navigation.floor(d.p) + 0.08;
    d.p.y += height;
    d.v.set(Math.random() - 0.5, 1 + Math.random(), Math.random() - 0.5).multiplyScalar(2);
    d.v.addScaledVector(push, 3);
    d.size.set(size[0], size[1], size[2]);
    Object.assign(d, { left: LASTS, spin: 6 + Math.random() * 8, turn: Math.random() * 6 });
    this.limbs.setColorAt(i, new Color(colour));
    if (this.limbs.instanceColor) this.limbs.instanceColor.needsUpdate = true;
    this.spray(d.p, push, 16);
  }

  private fly(dt: number) {
    let count = 0;
    const q = new Quaternion();
    for (const [i, d] of this.pieces.entries()) {
      d.left -= dt;
      if (d.left > 0) count = i + 1;
      if (d.left > 0 && d.spin > 0) {
        d.v.y -= 9.8 * dt;
        d.p.addScaledVector(d.v, dt);
        d.turn += d.spin * dt;
        if (d.p.y <= d.floor) {
          d.p.y = d.floor;
          d.spin = 0;
          // comes to rest lying flat
          d.turn = Math.PI / 2;
          this.stain(d.p, 0.7);
        }
      }
      q.setFromAxisAngle(SIDE, d.turn);
      this.limbs.setMatrixAt(i, d.left > 0 ? this.m.compose(d.p, q, d.size) : this.m.makeScale(0, 0, 0));
    }
    this.limbs.count = count;
    this.limbs.visible = count > 0;
    this.limbs.instanceMatrix.needsUpdate = true;
  }

  update(dt: number, storm: number) {
    this.fly(dt);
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
