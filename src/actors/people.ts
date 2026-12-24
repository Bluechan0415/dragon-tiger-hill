/** Loads the baked cast and drives them with three.js' AnimationMixer. */
import {
  AnimationClip,
  AnimationMixer,
  type AnimationAction,
  Bone,
  BufferAttribute,
  BufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  LoopOnce,
  Matrix4,
  Mesh,
  NoColorSpace,
  type Material,
  Object3D,
  Quaternion,
  QuaternionKeyframeTrack,
  Skeleton,
  SkinnedMesh,
  Sphere,
  SRGBColorSpace,
  Texture,
  Vector3,
  VectorKeyframeTrack,
} from 'three/webgpu';

import motion from '../assets/people/motion.json';
import { attachment } from '../core/attachment';
import { MOVING } from '../core/geo';
import { simplifierReady, simplify } from '../core/lod';
import { inPlace } from '../logic/gait';
import { BONES, type BoneName, PARENT } from './skeleton';

export type ClipName = keyof typeof motion;
interface BakedBody {
  rest: number[];
  p: string;
  n: string;
  t: string;
  si: string;
  sw: string;
  i: string;
}

const files = import.meta.glob<BakedBody>(
  '../assets/people/{kit,dot,lin,bing,sung,guard1,guard2,p1,p2,p3,p4,p5,p6,p7,p8}.json',
  { eager: true, import: 'default' },
);
const PATH = '../assets/people/';
const CAST_NAMES = Object.keys(files).map((f) => f.slice(PATH.length, -5));
export const CROWD = CAST_NAMES.filter((n) => /^p\d/.test(n));
const WOMEN = new Set(['dot', 'lin', 'guard2', 'p1', 'p3', 'p5', 'p7']);

const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.codePointAt(0) ?? 0).buffer;

function decode(b: BakedBody): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute(
    'position',
    new BufferAttribute(
      Float32Array.from(new Int16Array(bytes(b.p)), (v) => v / 10_000),
      3,
    ),
  );
  g.setAttribute(
    'normal',
    new BufferAttribute(
      Float32Array.from(new Int8Array(bytes(b.n)), (v) => v / 127),
      3,
    ),
  );
  g.setAttribute(
    'uv',
    new BufferAttribute(
      Float32Array.from(new Uint16Array(bytes(b.t)), (v) => v / 65_535),
      2,
    ),
  );
  g.setAttribute('skinIndex', new BufferAttribute(Uint16Array.from(new Uint8Array(bytes(b.si))), 4));
  g.setAttribute(
    'skinWeight',
    new BufferAttribute(
      Float32Array.from(new Uint8Array(bytes(b.sw)), (v) => v / 255),
      4,
    ),
  );
  g.setIndex(new BufferAttribute(new Uint16Array(bytes(b.i)), 1));
  return g;
}

/**
 * Leaning forward with both hands on the handlebar. The recorded pose sits upright and stops 40 cm short of it.
 * Rotations are x, y, z, w; the ones for the arms are for the left side.
 */
const RIDING: Partial<Record<BoneName, readonly number[]>> = {
  spine: [0.258819, 0, 0, 0.965926],
  chest: [0, 0, 0, 1],
  ribs: [0, 0, 0, 1],
  neck: [-0.258819, 0, 0, 0.965926],
  head: [0, 0, 0, 1],
  clavL: [0, -0.300706, 0, 0.953717],
  armL: [-0.46486, -0.012562, 0.118545, 0.877322],
  foreL: [-0.095716, -0.130931, 0.067959, 0.984417],
  handL: [0.082947, -0.485986, 0.086177, 0.865743],
  clavR: [0, 0.300706, 0, 0.953717],
  armR: [-0.46486, 0.012562, -0.118545, 0.877322],
  foreR: [-0.095716, 0.130931, -0.067959, 0.984417],
  handR: [0.082947, 0.485986, -0.086177, 0.865743],
};

function buildClip(name: ClipName): AnimationClip {
  const c = motion[name];
  const rot = Float32Array.from(new Int16Array(bytes(c.rot)), (v) => v / 32_767);
  const baked = Float32Array.from(new Int16Array(bytes(c.hip)), (v) => v / 10_000);
  const hip = c.loop ? inPlace(baked) : baked;
  const times = Array.from({ length: c.frames }, (_, f) => (f / (c.frames - 1)) * c.duration);
  const tracks = BONES.map(
    (b, i) =>
      new QuaternionKeyframeTrack(
        `${b}.quaternion`,
        times,
        times.flatMap(
          (_, f) =>
            (name === 'ride' && RIDING[b]) ||
            Array.from(rot.subarray((f * BONES.length + i) * 4, (f * BONES.length + i) * 4 + 4)),
        ),
      ),
  );
  return new AnimationClip(name, c.duration, [...tracks, new VectorKeyframeTrack('sway.position', times, hip)]);
}
const clips = new Map<ClipName, AnimationClip>();
const clip = (name: ClipName) => {
  const known = clips.get(name);
  if (known) return known;
  const made = buildClip(name);
  clips.set(name, made);
  return made;
};

export interface Look {
  geometry: BufferGeometry;
  /** The same body for when it is a few dozen pixels tall. */
  far: BufferGeometry;
  material: Material;
  rest: number[];
  female: boolean;
}
/** Decodes every body and texture once; individual people are cheap clones afterwards. */
async function picture(file: string, srgb: boolean, most: number) {
  const image = await createImageBitmap(await attachment(`people/${file}.webp`), {
    resizeWidth: most,
    resizeHeight: most,
    resizeQuality: 'high',
  });
  return Object.assign(new Texture(image), {
    colorSpace: srgb ? SRGBColorSpace : NoColorSpace,
    flipY: false,
    anisotropy: 8,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    needsUpdate: true,
  });
}
export async function loadCast(
  material: (map: Texture, normal: Texture, crew: boolean) => Material,
  lite: boolean,
): Promise<Map<string, Look>> {
  await simplifierReady;
  const looks = await Promise.all(
    CAST_NAMES.map(async (name): Promise<[string, Look][]> => {
      const body = files[`${PATH}${name}.json`];
      const most = lite ? 512 : 1024;
      const [map, normal] = await Promise.all([
        picture(`${name}-color`, true, most),
        picture(`${name}-normal`, false, lite ? 4 : most),
      ]);
      const whole = decode(body);
      const geometry = lite ? simplify(whole, 0.45, 0.01) : whole;
      const look = {
        geometry,
        far: simplify(whole, 0.14, 0.04),
        material: material(map, normal, false),
        rest: body.rest,
        female: WOMEN.has(name),
      };
      // the men in the crowd double as Sung's crew, dressed in black
      return CROWD.includes(name) && !look.female
        ? [
            [name, look],
            [`${name}-crew`, { ...look, material: material(map, normal, true) }],
          ]
        : [[name, look]];
    }),
  );
  return new Map(looks.flat());
}

const at = (b: BoneName) => BONES.indexOf(b) * 3;

/** Everything above the belt, which takes up the shooting stance while the legs keep walking. */
const UPPER = [
  'spine',
  'chest',
  'ribs',
  'neck',
  'head',
  'clavL',
  'armL',
  'foreL',
  'handL',
  'clavR',
  'armR',
  'foreR',
  'handR',
] as const;
const STANCES = new Map<ClipName, Map<BoneName, Quaternion>>();
/** An arms-forward pose, read once from the first frame of its clip. */
function stance(clipName: 'photo' | 'rifle') {
  const known = STANCES.get(clipName);
  if (known) return known;
  const rot = new Int16Array(bytes(motion[clipName].rot));
  const pose = new Map<BoneName, Quaternion>();
  for (const b of UPPER) {
    const o = BONES.indexOf(b) * 4;
    pose.set(b, new Quaternion(rot[o], rot[o + 1], rot[o + 2], rot[o + 3]).normalize());
  }
  STANCES.set(clipName, pose);
  return pose;
}
/** The palm faces down when the arms rest straight out, so a gun is turned to point along the arm with its sights up. */
const GRIP = new Matrix4()
  .makeBasis(new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(-1, 0, 0))
  .multiply(new Matrix4().makeRotationX(-0.2));
const tilt = new Quaternion();
const SIDEWAYS = new Vector3(1, 0, 0);

export class Person {
  readonly root = new Object3D();
  readonly bones: ReadonlyMap<BoneName, Bone>;
  private readonly mesh: SkinnedMesh;
  private readonly mixer: AnimationMixer;
  private readonly actions = new Map<ClipName, AnimationAction>();
  private current: ClipName | null = null;

  constructor(readonly look: Look) {
    const { rest } = look;
    const bones = BONES.map((name) => Object.assign(new Bone(), { name }));
    this.bones = new Map(BONES.map((b, i) => [b, bones[i]]));
    const sway = Object.assign(new Object3D(), { name: 'sway' });
    for (const [i, b] of BONES.entries()) {
      const p = PARENT[b];
      const from = p ? at(p) : -1;
      const [x, y, z] = from < 0 ? [0, 0, 0] : [rest[from], rest[from + 1], rest[from + 2]];
      bones[i].position.set(rest[i * 3] - x, rest[i * 3 + 1] - y, rest[i * 3 + 2] - z);
      (p ? bones[BONES.indexOf(p)] : sway).add(bones[i]);
    }
    const mesh = new SkinnedMesh(look.geometry, look.material);
    mesh.add(sway);
    mesh.updateMatrixWorld(true);
    mesh.bind(new Skeleton(bones));
    mesh.castShadow = true;
    mesh.layers.enable(MOVING);
    mesh.receiveShadow = true;
    // generous enough for someone lying down, and far cheaper than measuring the bones every frame
    mesh.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 2);
    this.root.add(mesh);
    this.mesh = mesh;
    this.mixer = new AnimationMixer(mesh);
  }

  /** Cross-fades to a clip. Calling it again with the same clip only updates its speed. */
  play(name: ClipName, speed = 1, fade = 0.18) {
    const known = this.actions.get(name);
    const action = known ?? this.mixer.clipAction(clip(name));
    if (!known) {
      this.actions.set(name, action);
      if (!motion[name].loop) {
        action.setLoop(LoopOnce, 1);
        action.clampWhenFinished = true;
      }
    }
    action.timeScale = speed;
    if (this.current === name) return;
    const previous = this.current ? this.actions.get(this.current) : undefined;
    action
      .reset()
      .setEffectiveWeight(1)
      .fadeIn(previous ? fade : 0)
      .play();
    previous?.fadeOut(fade);
    this.current = name;
  }

  /**
   * Picks and paces the gait that matches a ground speed in m/s, so feet stay planted. `turn` is the direction of travel
   * relative to where the body faces, in radians.
   */
  move(speed: number, turn = 0) {
    if (speed > 0.3 && Math.abs(turn) > 0.9) {
      const clipName = Math.abs(turn) > 2.3 ? 'back' : turn > 0 ? 'left' : 'right';
      this.play(clipName, speed / 1.5, 0.15);
    } else if (speed < 0.12) this.play('idle', 1, 0.25);
    else if (speed < 2.6) this.play(this.look.female ? 'walkF' : 'walk', speed / 1.42, 0.2);
    else if (speed < 7) this.play('jog', speed / 4.1, 0.2);
    else this.play('sprint', speed / 7.6, 0.2);
  }

  /** 0 with arms by the side, 1 in a full shooting stance. */
  aim = 0;
  /** How far up or down the gun points, in radians. */
  pitch = 0;
  private gun: Mesh | null = null;
  private long = false;

  /** Puts something in the right hand, or empties it. */
  hold(geometry: BufferGeometry | null, material: Material) {
    if (this.gun?.geometry === geometry) return;
    this.gun?.removeFromParent();
    this.gun = null;
    if (!geometry) return;
    const gun = new Mesh(geometry, material);
    gun.quaternion.setFromRotationMatrix(GRIP);
    // long guns sit further back, with the stock towards the shoulder
    geometry.computeBoundingBox();
    this.long = (geometry.boundingBox?.max.z ?? 0) > 0.25;
    if (this.long) gun.rotateX(-0.42);
    gun.position.set(this.long ? 0.02 : -0.085, -0.03, 0.02);
    gun.castShadow = true;
    gun.layers.enable(MOVING);
    this.bones.get('handR')?.add(gun);
    this.gun = gun;
  }
  /** Where the muzzle is, in world space. */
  muzzle(out: Vector3): Vector3 {
    if (!this.gun) return out.copy(this.root.position).setY(this.root.position.y + 1.4);
    this.gun.updateWorldMatrix(true, false);
    if (!this.gun.geometry.boundingBox) this.gun.geometry.computeBoundingBox();
    return out.set(0, 0.05, this.gun.geometry.boundingBox?.max.z ?? 0.3).applyMatrix4(this.gun.matrixWorld);
  }

  update(dt: number) {
    this.mixer.update(dt);
    if (this.aim < 0.01) return;
    for (const [name, pose] of stance(this.long ? 'rifle' : 'photo'))
      this.bones.get(name)?.quaternion.slerp(pose, this.aim);
    this.bones.get('ribs')?.quaternion.premultiply(tilt.setFromAxisAngle(SIDEWAYS, -this.pitch * this.aim));
  }
  /** Picks how much detail to draw, given the distance to the camera in metres. Anyone who can shoot stays in sight. */
  seen(from: number, share: number, armed: boolean) {
    this.mesh.geometry = from > 22 * share ? this.look.far : this.look.geometry;
    this.mesh.visible = from < 140 * (armed ? 1 : share);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mesh.skeleton.dispose();
    // the renderer keeps a record of every mesh it has drawn until it is told to drop it
    this.root.traverse((o) => {
      if (o instanceof Mesh) o.dispose();
    });
    this.root.removeFromParent();
  }
}
