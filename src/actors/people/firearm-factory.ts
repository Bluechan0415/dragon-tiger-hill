/** Where hands go on each gun, and where the gun goes in front of the body. */
import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  Matrix4,
  type Quaternion,
  TorusGeometry,
  Vector3,
} from 'three/webgpu';

import guns from '../../assets/guns.json';
import { unpack } from '../../core/geometry/baked';
import { GeometryBuilder, hex, type Style } from '../../core/geometry/geometry-builder';
import type { Gun } from '../../logic/arms';
import { FIST, type Side, turned } from './hand';

/** A place to hold on to: the middle of the closed fist and how the hand is turned, both in the gun's own space. */
interface Hold {
  at: Vector3;
  turn: Quaternion;
}
interface Tool {
  geometry: BufferGeometry;
  grip: Hold;
}
/** Something for one hand, which is never aimed. */
export interface Club extends Tool {
  stance: null;
}
export interface Firearm extends Tool {
  support: Hold;
  muzzle: Vector3;
  /** From the right shoulder to the grip while aiming. */
  ahead: Vector3;
  /** Which stance the legs and back take. */
  stance: 'photo' | 'rifle';
}
type V = readonly [x: number, y: number, z: number];
const hold = (side: Side, at: V, fingers: V, palm: V): Hold => ({
  at: new Vector3(...at),
  turn: turned(side, new Vector3(...fingers), new Vector3(...palm)),
});
/** The right hand behind a handle that leans back by `lean` radians, fingers forward and palm to the left. */
const handle = (at: V, lean: number) => hold('R', at, [0, -Math.sin(lean), Math.cos(lean)], [1, 0, 0]);
/** The left hand under the barrel, fingers to the right and palm up. */
const under = (at: V) => hold('L', at, [-0.85, 0, 0.5], [0, 1, 0]);

const firearm = (packed: Parameters<typeof unpack>[0], rest: Omit<Firearm, 'geometry'>): Firearm => ({
  geometry: unpack(packed),
  ...rest,
});
/** Blocks and tubes share a single mesh and the character's material. */
function gunParts() {
  const k = new GeometryBuilder(0);
  const block = (style: Style, size: V, at: V, lean = 0) => {
    k.add(style, new BoxGeometry(...size), new Matrix4().makeRotationX(lean).setPosition(...at));
  };
  const tube = (style: Style, radius: number, from: number, to: number, y: number) => {
    const g = new CylinderGeometry(radius, radius, to - from, 8).rotateX(Math.PI / 2);
    k.add(style, g, new Matrix4().makeTranslation(0, y, (from + to) / 2));
  };
  return { k, block, tube };
}
/** A compact charcoal pistol with a long forward magazine and spots of shadow along the vented shroud. */
function tec9(): BufferGeometry {
  const { k, block, tube } = gunParts();
  const black: Style = { mat: 'body', c: hex('#1c2227'), a: [0.65, 0, 0, 0] };
  const blue: Style = { mat: 'body', c: hex('#465460'), a: [0.4, 0.6, 0, 0] };
  const edge: Style = { mat: 'body', c: hex('#788289'), a: [0.4, 0.7, 0, 0] };
  block(black, [0.043, 0.047, 0.2], [0, 0.041, 0.04]);
  block(black, [0.035, 0.135, 0.047], [0, -0.01, -0.018], 0.26);
  block(black, [0.016, 0.01, 0.09], [0, -0.013, 0.04]);
  block(black, [0.048, 0.082, 0.059], [0, 0.007, 0.103]);
  block(blue, [0.034, 0.14, 0.045], [0, -0.095, 0.103]);
  block(black, [0.041, 0.012, 0.052], [0, -0.165, 0.103]);
  tube(blue, 0.031, -0.084, 0.268, 0.079);
  tube(black, 0.033, -0.09, -0.074, 0.079);
  tube(black, 0.034, 0.129, 0.143, 0.079);
  tube(black, 0.016, 0.268, 0.3, 0.079);
  tube(edge, 0.017, 0.283, 0.29, 0.079);
  for (const z of [-0.055, 0.248]) block(black, [0.02, 0.02, 0.014], [0, 0.116, z]);
  block(edge, [0.014, 0.037, 0.014], [0, 0.119, 0.028]);
  const vent = new CylinderGeometry(0.009, 0.009, 0.063, 8).rotateZ(Math.PI / 2);
  for (const z of [0.16, 0.188, 0.216, 0.244]) {
    k.add(black, vent, new Matrix4().makeTranslation(0, 0.079, z));
    k.add(black, vent, new Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, 0.079, z));
  }
  return k.geo('body', 0, 0).build();
}
/** The sniper rifle has a wooden stock, a long barrel and a scope. */
function sniper(): BufferGeometry {
  const { k, block, tube } = gunParts();
  const steel: Style = { mat: 'body', c: hex('#3a3f41'), a: [0.42, 0.6, 0, 0] };
  const wood: Style = { mat: 'body', c: hex('#6b4a2c'), a: [0.6, 0, 0, 0] };
  block(steel, [0.04, 0.055, 0.24], [0, 0.092, 0.07]);
  block(wood, [0.042, 0.048, 0.27], [0, 0.09, 0.32]);
  block(wood, [0.036, 0.08, 0.17], [0, 0.065, -0.13]);
  block(wood, [0.032, 0.095, 0.036], [0, 0.018, -0.016], 0.3);
  block(steel, [0.028, 0.06, 0.055], [0, 0.045, 0.09]);
  tube(steel, 0.011, 0.19, 0.82, 0.113);
  tube(steel, 0.016, 0.8, 0.86, 0.113);
  tube(steel, 0.02, -0.02, 0.2, 0.165);
  tube(steel, 0.028, 0.18, 0.25, 0.165);
  tube(steel, 0.025, -0.045, -0.01, 0.165);
  for (const z of [0.03, 0.15]) block(steel, [0.012, 0.03, 0.018], [0, 0.135, z]);
  return k.geo('body', 0, 0).build();
}
/** The umbrella rolled up: a wooden crook, eight panels wound round the shaft, a strap and a steel tip. */
export function createUmbrella(): Club {
  const k = new GeometryBuilder(0);
  const wood: Style = { mat: 'body', c: hex('#6b3f22'), a: [0.5, 0, 0, 0] };
  const steel: Style = { mat: 'body', c: hex('#3a3f41'), a: [0.4, 0.8, 0, 0] };
  const jade: Style = { mat: 'body', c: hex('#1f8f72'), a: [0.6, 0, 0.05, 0] };
  const cream: Style = { mat: 'body', c: hex('#e9dcbc'), a: [0.6, 0, 0.05, 0] };
  const cone = (style: Style, [back, front]: readonly [number, number], from: number, to: number) => {
    const g = new CylinderGeometry(front, back, to - from, 8).rotateX(Math.PI / 2);
    k.add(style, g, new Matrix4().makeTranslation(0, 0, (from + to) / 2));
  };
  cone(wood, [0.015, 0.015], -0.07, 0.07);
  // the crook hangs down behind the hand
  k.add(
    wood,
    new TorusGeometry(0.045, 0.014, 6, 10, Math.PI).rotateY(Math.PI / 2).rotateX(-Math.PI / 2),
    new Matrix4().makeTranslation(0, -0.045, -0.07),
  );
  cone(steel, [0.008, 0.008], 0.07, 0.13);
  cone(jade, [0.026, 0.04], 0.12, 0.2);
  cone(cream, [0.042, 0.04], 0.2, 0.235);
  cone(jade, [0.04, 0.014], 0.235, 0.8);
  cone(steel, [0.009, 0.004], 0.8, 0.9);
  // shaft across the palm, so that it slopes down ahead of an arm that hangs
  return {
    geometry: k.geo('body', 0, 0).build(),
    grip: hold('R', [0, 0, 0], [0, -0.85, 0.5], [1, 0, 0]),
    stance: null,
  };
}
/** The right hand around a ball: fingers forward and palm down. */
export const PALM = hold('R', [0, 0, 0], [0, 0, 1], [0, -1, 0]);
/** What is in the hand until a grenade is thrown. */
export function createGrenade(): Club {
  const k = new GeometryBuilder(0);
  k.add({ mat: 'body', c: hex('#304530'), a: [0.6, 0, 0, 0] }, new IcosahedronGeometry(0.055, 0));
  return { geometry: k.geo('body', 0, 0).build(), grip: PALM, stance: null };
}
/** Red-striped takeaway bag. Its loop handles meet at the grip above the pot. */
export function createTakeaway(): Club {
  const k = new GeometryBuilder(0);
  const paper: Style = { mat: 'body', c: hex('#fff3d4'), a: [0.8, 0, 0.16, 0] };
  const red: Style = { mat: 'body', c: hex('#e6331b'), a: [0.7, 0, 0.16, 0] };
  k.box(paper, 0, -0.11, 0, 0.28, 0.22, 0.22);
  for (const x of [-0.1, 0.1]) k.box(red, x, -0.11, 0, 0.035, 0.22, 0.224);
  for (const side of [-1, 1]) {
    k.add(
      red,
      new CylinderGeometry(0.045, 0.045, 0.004, 12).rotateX(Math.PI / 2),
      new Matrix4().makeTranslation(0, 0, side * 0.111),
    );
    k.add(
      paper,
      new TorusGeometry(0.084, 0.012, 5, 12, Math.PI),
      new Matrix4().makeRotationX(-side * 0.67).setPosition(0, 0.11, side * 0.06),
    );
  }
  return { geometry: k.geo('body', 0, 0).build(), grip: hold('R', [0, 0.18, 0], [0, 0, 1], [0, -1, 0]), stance: null };
}
/** Amber for smoke, white for a flashbang, upright above the closed fist. */
export function createCanister(kind: 'smoke' | 'flashbang'): Club {
  const k = new GeometryBuilder(0);
  const flash = kind === 'flashbang';
  const can: Style = { mat: 'body', c: hex(flash ? '#263048' : '#47686b'), a: [0.58, 0.24, 0.02, 0] };
  const rim: Style = { mat: 'body', c: hex('#233a3d'), a: [0.5, 0.5, 0, 0] };
  const steel: Style = { mat: 'body', c: hex('#8b9692'), a: [0.45, 0.62, 0, 0] };
  const band: Style = { mat: 'body', c: hex(flash ? '#ffffff' : '#ffb22e'), a: [0.6, 0.1, 0.34, 0] };
  const pale: Style = { mat: 'body', c: hex('#e6efe4'), a: [0.6, 0.08, 0.12, 0] };
  const drum = (style: Style, top: number, bottom: number, height: number, y: number) =>
    k.add(style, new CylinderGeometry(top, bottom, height, 12), new Matrix4().makeTranslation(0, y, 0));
  // the drum, bottom to top: dark foot, body, collars, the bright identification bands
  drum(rim, 0.04, 0.034, 0.016, -0.072);
  drum(can, 0.043, 0.043, 0.138, 0.005);
  drum(band, 0.0452, 0.0452, 0.032, 0.008);
  drum(pale, 0.0448, 0.0448, 0.007, 0.031);
  drum(rim, 0.043, 0.045, 0.012, 0.078);
  drum(steel, 0.027, 0.041, 0.018, 0.092);
  drum(steel, 0.016, 0.016, 0.028, 0.108);
  drum(rim, 0.018, 0.018, 0.008, 0.124);
  // the spoon hangs from the fuse down the side, and the pin ring sticks out for a thumb
  k.add(steel, new BoxGeometry(0.014, 0.022, 0.028), new Matrix4().makeTranslation(0, 0.104, 0.031));
  k.add(steel, new BoxGeometry(0.012, 0.11, 0.01), new Matrix4().makeRotationX(-0.05).setPosition(0, 0.05, 0.051));
  k.add(
    steel,
    new TorusGeometry(0.015, 0.0032, 5, 10),
    new Matrix4().makeRotationY(Math.PI / 2).setPosition(0.028, 0.108, 0),
  );
  return { geometry: k.geo('body', 0, 0).build(), grip: PALM, stance: null };
}
export const createFirearms = (): ReadonlyMap<Gun, Firearm> =>
  new Map([
    [
      'pistol',
      firearm(guns.pistol, {
        grip: handle([0, 0.005, -0.016], 0.3),
        support: hold('L', [0.012, -0.012, 0.004], [0, -0.3, 0.95], [-1, 0, 0]),
        muzzle: new Vector3(0, 0.068, 0.174),
        ahead: new Vector3(0.15, 0.02, 0.44),
        stance: 'photo',
      }),
    ],
    [
      'tec9',
      {
        geometry: tec9(),
        grip: handle([0, -0.005, -0.016], 0.26),
        support: hold('L', [0, 0, 0.103], [0, 0, 1], [-1, 0, 0]),
        muzzle: new Vector3(0, 0.079, 0.3),
        ahead: new Vector3(0.15, -0.015, 0.46),
        stance: 'photo',
      },
    ],
    [
      'smg',
      firearm(guns.smg, {
        grip: handle([0, -0.005, -0.016], 0.3),
        support: under([0, 0.085, 0.2]),
        muzzle: new Vector3(0, 0.084, 0.307),
        ahead: new Vector3(0.03, -0.06, 0.37),
        stance: 'rifle',
      }),
    ],
    [
      'shotgun',
      firearm(guns.shotgun, {
        grip: handle([0, -0.002, -0.012], 0.75),
        support: under([0, 0.012, 0.32]),
        muzzle: new Vector3(0, 0.045, 0.589),
        ahead: new Vector3(0, -0.03, 0.28),
        stance: 'rifle',
      }),
    ],
    [
      'rifle',
      firearm(guns.rifle, {
        grip: handle([0, -0.005, -0.012], 0.3),
        support: under([0, 0.09, 0.33]),
        muzzle: new Vector3(0, 0.111, 0.598),
        ahead: new Vector3(0.02, -0.08, 0.32),
        stance: 'rifle',
      }),
    ],
    [
      'sniper',
      {
        geometry: sniper(),
        grip: handle([0, -0.005, -0.012], 0.3),
        support: under([0, 0.09, 0.33]),
        muzzle: new Vector3(0, 0.113, 0.86),
        ahead: new Vector3(0.02, -0.08, 0.32),
        stance: 'rifle',
      },
    ],
  ]);

/** Where the wrist is when the fist closes around `at`. */
export const wristAt = (side: Side, at: Vector3, turn: Quaternion, out: Vector3) =>
  out.copy(FIST[side]).applyQuaternion(turn).negate().add(at);
