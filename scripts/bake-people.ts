/**
 * Bakes the cast: Microsoft Rocketbox avatars (MIT) and motion from Rocketbox (MIT) and Mesh2Motion (CC0)
 * onto the game's own 22-bone skeleton. Output is a few hundred KB of quantised JSON plus one WebP atlas each.
 *
 * Every clip is stored as world-space rotation deltas from the avatars' bind pose, which makes motion
 * from differently posed skeletons (A-pose, T-pose) interchangeable.
 *
 *   bun scripts/bake-people.ts p7     only these people
 */
import './lib/dom';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import {
  AnimationMixer,
  BufferAttribute,
  BufferGeometry,
  Matrix4,
  type Object3D,
  Quaternion,
  SkinnedMesh,
  Vector3,
} from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TGALoader } from 'three/addons/loaders/TGALoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

import { type BoneName, BONES, PARENT } from '../src/actors/people/skeleton';
import { upstream } from './lib/fetch';

const RB = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/HEAD/Assets';
const M2M = 'https://raw.githubusercontent.com/Mesh2Motion/mesh2motion-app/main/static/assets/human';
const b64 = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready]);

const BIP: Record<BoneName, string> = {
  hips: 'Pelvis',
  spine: 'Spine',
  chest: 'Spine1',
  ribs: 'Spine2',
  neck: 'Neck',
  head: 'Head',
  clavL: 'L_Clavicle',
  armL: 'L_UpperArm',
  foreL: 'L_Forearm',
  handL: 'L_Hand',
  clavR: 'R_Clavicle',
  armR: 'R_UpperArm',
  foreR: 'R_Forearm',
  handR: 'R_Hand',
  legL: 'L_Thigh',
  shinL: 'L_Calf',
  footL: 'L_Foot',
  toeL: 'L_Toe0',
  legR: 'R_Thigh',
  shinR: 'R_Calf',
  footR: 'R_Foot',
  toeR: 'R_Toe0',
};
const UE: Record<BoneName, string> = {
  hips: 'pelvis',
  spine: 'spine_01',
  chest: 'spine_02',
  ribs: 'spine_03',
  neck: 'neck_01',
  head: 'head',
  clavL: 'clavicle_l',
  armL: 'upperarm_l',
  foreL: 'lowerarm_l',
  handL: 'hand_l',
  clavR: 'clavicle_r',
  armR: 'upperarm_r',
  foreR: 'lowerarm_r',
  handR: 'hand_r',
  legL: 'thigh_l',
  shinL: 'calf_l',
  footL: 'foot_l',
  toeL: 'ball_l',
  legR: 'thigh_r',
  shinR: 'calf_r',
  footR: 'foot_r',
  toeR: 'ball_r',
};
/** Builds a complete bone table, so the type checker knows no bone is missing. */
function eachBone<T>(make: (b: BoneName) => T): Record<BoneName, T> {
  return {
    hips: make('hips'),
    spine: make('spine'),
    chest: make('chest'),
    ribs: make('ribs'),
    neck: make('neck'),
    head: make('head'),
    clavL: make('clavL'),
    armL: make('armL'),
    foreL: make('foreL'),
    handL: make('handL'),
    clavR: make('clavR'),
    armR: make('armR'),
    foreR: make('foreR'),
    handR: make('handR'),
    legL: make('legL'),
    shinL: make('shinL'),
    footL: make('footL'),
    toeL: make('toeL'),
    legR: make('legR'),
    shinR: make('shinR'),
    footR: make('footR'),
    toeR: make('toeR'),
  };
}
type Pose = Record<BoneName, { q: Quaternion; p: Vector3 }>;
function readPose(root: Object3D, names: Record<BoneName, string>, prefix: string, scale: number): Pose {
  root.updateMatrixWorld(true);
  return eachBone((b) => {
    const node = root.getObjectByName(prefix + names[b]);
    if (!node) throw new Error(`Missing bone ${prefix}${names[b]}`);
    const [q, p] = [new Quaternion(), new Vector3()];
    node.matrixWorld.decompose(p, q, new Vector3());
    return { q, p: p.multiplyScalar(scale) };
  });
}

// People
interface Casting {
  file: string;
  tris: number;
  atlas: number;
}
const CAST: Record<string, Casting> = {
  kit: { file: 'Adults/Male_Adult_10', tris: 12000, atlas: 2048 },
  dot: { file: 'Adults/Female_Adult_03', tris: 12000, atlas: 2048 },
  lin: { file: 'Professions/Business_Female_03', tris: 9000, atlas: 1536 },
  bing: { file: 'Adults/Male_Adult_13', tris: 9000, atlas: 1536 },
  sung: { file: 'Professions/Business_Male_02', tris: 9000, atlas: 1536 },
  guard1: { file: 'Professions/Security_Male_01', tris: 9000, atlas: 1536 },
  guard2: { file: 'Professions/Security_Female_01', tris: 9000, atlas: 1536 },
  p1: { file: 'Adults/Female_Adult_12', tris: 9000, atlas: 1536 },
  p2: { file: 'Adults/Male_Adult_17', tris: 9000, atlas: 1536 },
  p3: { file: 'Adults/Female_Adult_08', tris: 9000, atlas: 1536 },
  p4: { file: 'Adults/Male_Adult_09', tris: 9000, atlas: 1536 },
  p5: { file: 'Adults/Female_Adult_05', tris: 9000, atlas: 1536 },
  p6: { file: 'Professions/Business_Male_06', tris: 9000, atlas: 1536 },
  p7: { file: 'Professions/Chef_Female_01', tris: 9000, atlas: 1536 },
  p8: { file: 'Professions/Construction_Male_07', tris: 9000, atlas: 1536 },
};
/** Atlas cells as fractions of a square: body, head, hair/lash cards. Hats and kit share the cards' cell. */
const CELL: Record<string, [x: number, y: number, s: number]> = {
  body: [0, 0, 0.625],
  head: [0.625, 0, 0.375],
  opacity: [0.625, 0.375, 0.25],
  equipment: [0.625, 0.375, 0.25],
  hat: [0.625, 0.375, 0.25],
  helmet: [0.625, 0.375, 0.25],
  pistol: [0.875, 0.375, 0.125],
};
const CROP = 0.625;
/** The least opaque a hair card gets: well under the materials' cut. */
const CLEAR = 48;
const solid = (size: number) =>
  sharp({ create: { width: size, height: size, channels: 4, background: '#000' } })
    .png()
    .toBuffer();

/** Packs body, head and hair-card textures into one image (sRGB colour with alpha, or tangent normals). */
async function atlas(name: string, c: Casting, materials: readonly string[], map: 'color' | 'normal') {
  const S = c.atlas;
  const code = materials[0].split('_')[0];
  const layers = await Promise.all(
    Object.entries(CELL).map(async ([kind, [x, y, s]]) => {
      if (!materials.some((n) => n.endsWith(`_${kind}`))) return null;
      // no one in this cast has a normal map for their cards, so those stay flat
      if (kind === 'opacity' && map === 'normal') return null;
      // some avatars have a second set of heads, and their files end in _a
      const file = `${RB}/Avatars/${c.file}/Textures/${code}_${kind}_${map}`;
      const tga = new TGALoader().parse(await upstream(`${file}.tga`).catch(() => upstream(`${file}_a.tga`)));
      if (!tga.data || !tga.width || !tga.height) throw new Error(`Empty texture ${file}`);
      const size = Math.round(s * S);
      const source = sharp(Buffer.from(tga.data.buffer, tga.data.byteOffset, tga.data.byteLength), {
        raw: { width: tga.width, height: tga.height, channels: 4 },
      });
      let image = source.resize(size, size, { fit: 'fill' });
      const cards = kind === 'opacity' && map === 'color';
      // the loader's canvas premultiplies, which would turn the colour of wholly clear texels black
      if (cards) image = image.linear([1, 1, 1, 1 - CLEAR / 255], [0, 0, 0, CLEAR]);
      const at = { left: Math.round(x * S), top: Math.round(y * S) };
      const layer = { input: await image.png().toBuffer(), ...at };
      // composited over the opaque background the cards would fill in, so their cell is emptied first
      return cards ? [{ ...layer, blend: 'dest-out' as const, input: await solid(size) }, layer] : [layer];
    }),
  );
  const background = map === 'color' ? { r: 60, g: 45, b: 38, alpha: 1 } : { r: 128, g: 128, b: 255, alpha: 1 };
  await sharp({ create: { width: S, height: Math.round(S * CROP), channels: 4, background } })
    .composite(layers.flatMap((l) => l ?? []))
    .webp({ quality: map === 'color' ? 90 : 88, alphaQuality: 90 })
    .toFile(`src/assets/people/${name}-${map}.webp`);
}

async function person(name: string, c: Casting) {
  const id = c.file.split('/')[1];
  const root = new FBXLoader().parse(await upstream(`${RB}/Avatars/${c.file}/Export/${id}.fbx`), '');
  root.updateMatrixWorld(true);
  let mesh: SkinnedMesh | null = null;
  root.traverse((o) => {
    if (o instanceof SkinnedMesh && /hipoly/.test(o.name)) mesh ??= o;
  });
  if (!mesh) throw new Error(`No mesh in ${id}`);
  const skin = mesh as SkinnedMesh;
  const mats = [skin.material].flat().map((m) => m.name);
  const core = new Map(BONES.map((b, i) => [`Bip01_${BIP[b]}`, i]));
  const toCore = skin.skeleton.bones.map((bone) => {
    let b: Object3D | null = bone;
    while (b && !core.has(b.name)) b = b.parent;
    return b ? (core.get(b.name) ?? 0) : 0;
  });
  // vertices → world bind pose in metres, UVs → atlas, weights → core bones
  const g = skin.geometry;
  const n = g.attributes['position'].count;
  const [pos, nor, uv, si, sw] = [
    new Float32Array(n * 3),
    new Float32Array(n * 3),
    new Float32Array(n * 2),
    new Float32Array(n * 4),
    new Float32Array(n * 4),
  ];
  const v = new Vector3();
  const turn = new Matrix4().extractRotation(skin.matrixWorld);
  for (const part of g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }]) {
    const kind = mats[part.materialIndex ?? 0].split('_').at(-1) ?? 'body';
    const [cx, cy, cs] = CELL[kind] ?? CELL['body'];
    for (let i = part.start; i < part.start + part.count; i++) {
      v.fromBufferAttribute(g.attributes['position'], i)
        .applyMatrix4(skin.matrixWorld)
        .multiplyScalar(0.01)
        .toArray(pos, i * 3);
      v.fromBufferAttribute(g.attributes['normal'], i)
        .applyMatrix4(turn)
        .normalize()
        .toArray(nor, i * 3);
      const [a, b] = [g.attributes['uv'].getX(i), g.attributes['uv'].getY(i)];
      uv[i * 2] = cx + Math.min(0.998, Math.max(0.002, a - Math.floor(a))) * cs;
      uv[i * 2 + 1] = (cy + (1 - Math.min(0.998, Math.max(0.002, b - Math.floor(b)))) * cs) / CROP;
      const w = new Map<number, number>();
      for (let k = 0; k < 4; k++) {
        const q = toCore[g.attributes['skinIndex'].getComponent(i, k)];
        w.set(q, (w.get(q) ?? 0) + g.attributes['skinWeight'].getComponent(i, k));
      }
      const top = [...w].toSorted((x, y) => y[1] - x[1]).slice(0, 4);
      const sum = top.reduce((s, x) => s + x[1], 0) || 1;
      for (const [k, [bone, weight]] of top.entries()) {
        si[i * 4 + k] = bone;
        sw[i * 4 + k] = weight / sum;
      }
    }
  }
  const raw = new BufferGeometry();
  for (const [key, arr, size] of [
    ['position', pos, 3],
    ['normal', nor, 3],
    ['uv', uv, 2],
    ['skinIndex', si, 4],
    ['skinWeight', sw, 4],
  ] as const)
    raw.setAttribute(key, new BufferAttribute(arr, size));
  const welded = mergeVertices(raw, 1e-4);
  const P = Float32Array.from(welded.attributes['position'].array);
  const index = Uint32Array.from(welded.index?.array ?? []);
  const extra = new Float32Array((P.length / 3) * 5);
  for (let i = 0; i < P.length / 3; i++)
    extra.set(
      [
        ...[0, 1, 2].map((k) => welded.attributes['normal'].getComponent(i, k)),
        welded.attributes['uv'].getX(i),
        welded.attributes['uv'].getY(i),
      ],
      i * 5,
    );
  const [lod] =
    index.length / 3 > c.tris
      ? MeshoptSimplifier.simplifyWithAttributes(
          index,
          P,
          3,
          extra,
          5,
          [0.4, 0.4, 0.4, 0.6, 0.6],
          null,
          c.tris * 3,
          0.005,
          [],
        )
      : [index];
  const used = new Map<number, number>();
  const tri = Uint16Array.from(lod, (i) => used.get(i) ?? (used.set(i, used.size), used.size - 1));
  const m = used.size;
  const out = {
    p: new Int16Array(m * 3),
    n: new Int8Array(m * 3),
    t: new Uint16Array(m * 2),
    si: new Uint8Array(m * 4),
    sw: new Uint8Array(m * 4),
  };
  for (const [from, to] of used) {
    for (let k = 0; k < 3; k++) {
      out.p[to * 3 + k] = Math.round(P[from * 3 + k] * 10_000);
      out.n[to * 3 + k] = Math.round(welded.attributes['normal'].getComponent(from, k) * 127);
    }
    for (let k = 0; k < 2; k++) out.t[to * 2 + k] = Math.round(welded.attributes['uv'].getComponent(from, k) * 65_535);
    const w = [0, 1, 2, 3].map((k) => Math.round(welded.attributes['skinWeight'].getComponent(from, k) * 255));
    w[0] += 255 - w.reduce((a, b) => a + b, 0);
    for (let k = 0; k < 4; k++) {
      out.si[to * 4 + k] = welded.attributes['skinIndex'].getComponent(from, k);
      out.sw[to * 4 + k] = w[k];
    }
  }
  const pose = readPose(root, BIP, 'Bip01_', 0.01);
  await Promise.all([atlas(name, c, mats, 'color'), atlas(name, c, mats, 'normal')]);
  process.stdout.write(`${name.padEnd(7)} ${id.padEnd(24)} ${index.length / 3} → ${tri.length / 3} tris, ${m} verts\n`);
  return {
    rest: BONES.flatMap((b) => pose[b].p.toArray().map((x) => Number(x.toFixed(4)))),
    p: b64(out.p),
    n: b64(out.n),
    t: b64(out.t),
    si: b64(out.si),
    sw: b64(out.sw),
    i: b64(tri),
  };
}

// Motion
const FPS = 24;
type Sampler = (t: number) => Pose;
interface Take {
  duration: number;
  at: Sampler;
  bind: Pose;
  align: Record<BoneName, Quaternion>;
}
const reference = readPose(
  new FBXLoader().parse(await upstream(`${RB}/Avatars/Adults/Male_Adult_10/Export/Male_Adult_10.fbx`), ''),
  BIP,
  'Bip01_',
  0.01,
);
const identity = eachBone(() => new Quaternion());

const sampler = (
  root: Object3D,
  names: Record<BoneName, string>,
  prefix: string,
  scale: number,
): { duration: number; at: Sampler } => {
  const clip = root.animations[0];
  const mixer = new AnimationMixer(root);
  mixer.clipAction(clip).play();
  return {
    duration: clip.duration,
    at: (t) => {
      mixer.setTime(Math.min(t, clip.duration - 1e-4));
      return readPose(root, names, prefix, scale);
    },
  };
};
async function rocketbox(file: string): Promise<Take> {
  const path = ['static', 'xy', 'xyz'].map((d) => `${RB}/Animations/all_animations_max_motextr_${d}/${file}.max.fbx`);
  const found = await Promise.all(path.map((p) => upstream(p).catch(() => null)));
  const data = found.find((buf) => buf !== null);
  if (!data) throw new Error(`No clip ${file}`);
  return { ...sampler(new FBXLoader().parse(data, ''), BIP, 'Bip01_', 0.01), bind: reference, align: identity };
}
const gltf = new GLTFLoader();
gltf.setMeshoptDecoder(MeshoptDecoder);
const tpose = readPose((await gltf.parseAsync(await upstream(`${M2M}/skeleton.glb`), '')).scene, UE, '', 1);
/** Rotates each limb of the avatars' A-pose onto the clip skeleton's T-pose before applying its motion. */
const align = eachBone((b) => {
  const child = BONES.find((q) => PARENT[q] === b);
  const [from, to] =
    child && !['hips', 'ribs', 'head'].includes(b)
      ? [reference, tpose].map((p) => p[child].p.clone().sub(p[b].p).normalize())
      : [new Vector3(0, 1, 0), new Vector3(0, 1, 0)];
  return new Quaternion().setFromUnitVectors(from, to);
});
for (const s of ['L', 'R'] as const) {
  align[`hand${s}`] = align[`fore${s}`].clone();
  for (const b of ['foot', 'toe'] as const) align[`${b}${s}`].identity();
}
async function mesh2motion(file: string): Promise<Take> {
  const g = await gltf.parseAsync(await upstream(`${M2M}/animations/${file}.glb`), '');
  g.scene.animations = g.animations;
  return { ...sampler(g.scene, UE, '', 1), bind: tpose, align };
}

const CLIPS: Record<string, { take: Promise<Take>; loop: boolean; fps?: number; from?: number; to?: number }> = {
  idle: { take: rocketbox('m_idle_neutral_01'), loop: true, fps: 10, to: 6 },
  look: { take: rocketbox('f_idle_look_around_01'), loop: true, fps: 10, to: 6 },
  walk: { take: rocketbox('m_walk_neutral'), loop: true },
  walkF: { take: rocketbox('f_walk_neutral'), loop: true },
  stroll: { take: rocketbox('m_walk_stroll_01'), loop: true },
  jog: { take: rocketbox('m_run_neutral'), loop: true },
  sprint: { take: mesh2motion('sprint'), loop: true },
  talk: { take: rocketbox('m_gestic_talk_neutral_01'), loop: true, fps: 12, to: 6 },
  talkF: { take: rocketbox('f_gestic_talk_relaxed_01'), loop: true, fps: 12, to: 6 },
  phone: { take: rocketbox('m_cell_phone_talk_01'), loop: true, fps: 10, from: 2, to: 7 },
  text: { take: mesh2motion('texting-walk'), loop: true },
  drive: { take: mesh2motion('driving'), loop: true, fps: 6 },
  ride: { take: mesh2motion('mount-idle'), loop: true, fps: 8 },
  jump: { take: mesh2motion('jump-start'), loop: false },
  air: { take: mesh2motion('jump-air'), loop: true },
  land: { take: mesh2motion('jump-land'), loop: false },
  hang: { take: mesh2motion('rope-hang'), loop: true, fps: 10 },
  kick: { take: mesh2motion('kick-front'), loop: false },
  knock: { take: mesh2motion('hit-knockback'), loop: false },
  cheer: { take: rocketbox('f_cheer_01'), loop: true, fps: 12, to: 4 },
  photo: { take: mesh2motion('pistol-aim-neutral'), loop: true, fps: 6 },
  fallA: { take: mesh2motion('death-a'), loop: false, fps: 20 },
  fallB: { take: mesh2motion('death-b'), loop: false, fps: 20 },
  rise: { take: mesh2motion('laytoidle'), loop: false, fps: 20 },
  crouch: { take: mesh2motion('crouch-idle'), loop: true, fps: 10 },
  rifle: { take: mesh2motion('rifle-fire'), loop: true, fps: 8 },
  back: { take: mesh2motion('walk-backwards'), loop: true },
  left: { take: mesh2motion('strafe-left'), loop: true },
  right: { take: mesh2motion('strafe-right'), loop: true },
  surrender: { take: mesh2motion('help-two-arms'), loop: true, fps: 12 },
};
async function motion(name: string, spec: (typeof CLIPS)[string]) {
  const take = await spec.take;
  const [from, to] = [spec.from ?? 0, Math.min(spec.to ?? 60, take.duration)];
  const frames = Math.max(2, Math.round((to - from) * (spec.fps ?? FPS)) + 1);
  const rot = new Int16Array(frames * BONES.length * 4);
  const hip = new Int16Array(frames * 3);
  for (let f = 0; f < frames; f++) {
    const pose = take.at(from + ((to - from) * f) / (frames - 1));
    const world = eachBone((b) => pose[b].q.clone().multiply(take.bind[b].q.clone().invert()).multiply(take.align[b]));
    for (const [i, b] of BONES.entries()) {
      const p = PARENT[b];
      const local = p ? world[p].clone().invert().multiply(world[b]) : world[b].clone();
      const o = (f * BONES.length + i) * 4;
      const prev = f
        ? new Quaternion().fromArray(rot.subarray(o - BONES.length * 4, o - BONES.length * 4 + 4)).normalize()
        : local;
      if (prev.dot(local) < 0) local.set(-local.x, -local.y, -local.z, -local.w);
      rot.set(
        local.toArray().map((x) => Math.round(x * 32_767)),
        o,
      );
    }
    const d = pose.hips.p.clone().sub(take.bind.hips.p);
    hip.set(
      [d.x, d.y, d.z].map((x) => Math.round(x * 10_000)),
      f * 3,
    );
  }
  process.stdout.write(`${name.padEnd(9)} ${(to - from).toFixed(2)}s ${frames} frames\n`);
  return [
    name,
    { duration: Number((to - from).toFixed(4)), loop: spec.loop, frames, rot: b64(rot), hip: b64(hip) },
  ] as const;
}

const only = process.argv.slice(2);
const cast = Object.entries(CAST).filter(([name]) => !only.length || only.includes(name));
await Promise.all(
  cast.map(async ([name, c]) => Bun.write(`src/assets/people/${name}.json`, JSON.stringify(await person(name, c)))),
);
const clips = await Promise.all(Object.entries(CLIPS).map(async ([name, spec]) => motion(name, spec)));
await Bun.write('src/assets/people/motion.json', JSON.stringify(Object.fromEntries(clips)));
