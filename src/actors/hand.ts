/** The shape of a hand: which way it points while the arms rest, and what it looks like closed around something. */
import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3 } from 'three/webgpu';

import { BONES } from './skeleton';

export type Side = 'L' | 'R';
/** From wrist to fingertips, and out of the palm, in the resting pose. Every body was modelled in the same one. */
const REST = {
  L: { fingers: new Vector3(0.539, -0.804, 0.251), palm: new Vector3(-0.786, -0.587, -0.195) },
  R: { fingers: new Vector3(-0.539, -0.804, 0.251), palm: new Vector3(0.786, -0.587, -0.195) },
} as const;
/** From the wrist to the knuckles, in metres, and the radius the fingers bend around. */
const KNUCKLES = 0.085;
const BEND = 0.028;
/** Vertices this far to the thumb's side, and no further out than its tip, are the thumb. */
const THUMB = { aside: 0.043, tip: 0.102 };

/** Middle of a closed fist, from the wrist. */
export const FIST = {
  L: REST.L.fingers.clone().multiplyScalar(KNUCKLES).addScaledVector(REST.L.palm, BEND),
  R: REST.R.fingers.clone().multiplyScalar(KNUCKLES).addScaledVector(REST.R.palm, BEND),
} as const;

const frame = (fingers: Vector3, palm: Vector3) => {
  const x = fingers.clone().normalize();
  const z = x.clone().cross(palm).normalize();
  return new Matrix4().makeBasis(x, z.clone().cross(x), z);
};
/** The rotation that points a resting hand's fingers one way and its palm another. */
export function turned(side: Side, fingers: Vector3, palm: Vector3) {
  const rest = frame(REST[side].fingers, REST[side].palm);
  return new Quaternion().setFromRotationMatrix(frame(fingers, palm).multiply(rest.transpose()));
}

const closed = new WeakMap<BufferGeometry, BufferGeometry>();
/** The same body with both hands closed. The skeleton has no finger bones, so the fingers are bent once, for good. */
export function clenched(body: BufferGeometry, rest: readonly number[]): BufferGeometry {
  const known = closed.get(body);
  if (known) return known;
  const position = body.getAttribute('position').clone();
  const normal = body.getAttribute('normal').clone();
  const [index, weight] = [body.getAttribute('skinIndex'), body.getAttribute('skinWeight')];
  const [p, n] = [new Vector3(), new Vector3()];
  for (const side of ['L', 'R'] as const) {
    const bone = BONES.indexOf(`hand${side}`);
    const wrist = new Vector3().fromArray(rest, bone * 3);
    const { fingers, palm } = REST[side];
    const thumb = palm
      .clone()
      .cross(fingers)
      .multiplyScalar(side === 'L' ? 1 : -1);
    for (let i = 0; i < position.count; i++) {
      if (index.getX(i) !== bone || weight.getX(i) < 0.5) continue;
      p.fromBufferAttribute(position, i).sub(wrist);
      const [out, up, aside] = [p.dot(fingers) - KNUCKLES, p.dot(palm), p.dot(thumb)];
      if (out <= 0 || (aside > THUMB.aside && out + KNUCKLES < THUMB.tip)) continue;
      const angle = out / BEND;
      const radius = BEND - up;
      p.copy(wrist)
        .addScaledVector(fingers, KNUCKLES + Math.sin(angle) * radius)
        .addScaledVector(palm, BEND - Math.cos(angle) * radius)
        .addScaledVector(thumb, aside);
      position.setXYZ(i, p.x, p.y, p.z);
      n.fromBufferAttribute(normal, i).applyAxisAngle(fingers.clone().cross(palm).normalize(), angle);
      normal.setXYZ(i, n.x, n.y, n.z);
    }
  }
  const out = new BufferGeometry();
  for (const [name, a] of Object.entries(body.attributes)) out.setAttribute(name, a);
  out.setAttribute('position', position).setAttribute('normal', normal);
  if (body.index) out.setIndex(new BufferAttribute(body.index.array, 1));
  closed.set(body, out);
  return out;
}
