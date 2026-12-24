/** Where hands go on each gun, and where the gun goes in front of the body. */
import { type BufferGeometry, type Quaternion, Vector3 } from 'three/webgpu';

import guns from '../../assets/guns.json';
import { unpack } from '../../core/geometry/baked';
import type { Gun } from '../../logic/arms';
import { FIST, type Side, turned } from './hand';

/** A place to hold on to: the middle of the closed fist and how the hand is turned, both in the gun's own space. */
interface Hold {
  at: Vector3;
  turn: Quaternion;
}
export interface Firearm {
  geometry: BufferGeometry;
  grip: Hold;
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
  ]);

/** Where the wrist is when the fist closes around `at`. */
export const wristAt = (side: Side, at: Vector3, turn: Quaternion, out: Vector3) =>
  out.copy(FIST[side]).applyQuaternion(turn).negate().add(at);
