/** Two-bone inverse kinematics: bends an arm so that the hand ends up exactly where it has to be. */
import { type Bone, Quaternion, Vector3 } from 'three/webgpu';

import { elbow } from '../../logic/limb';

export interface Arm {
  upper: Bone;
  fore: Bone;
  hand: Bone;
}
const [shoulder, joint, wrist, bend] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const [from, to] = [new Vector3(), new Vector3()];
const [swing, turn, above, local] = [new Quaternion(), new Quaternion(), new Quaternion(), new Quaternion()];

/** Turns one bone so that what hung at `was` now hangs at `now`, both seen from the bone itself, without twisting it. */
function point(bone: Bone, at: Vector3, was: Vector3, now: Vector3, amount: number) {
  swing.setFromUnitVectors(from.copy(was).sub(at).normalize(), to.copy(now).sub(at).normalize());
  orient(bone, bone.getWorldQuaternion(turn).premultiply(swing), amount);
}
/** Gives a bone a rotation in world space, or takes it part of the way there. */
export function orient(bone: Bone, world: Quaternion, amount: number) {
  if (bone.parent) bone.parent.getWorldQuaternion(above).invert();
  bone.quaternion.slerp(local.copy(above).multiply(world), amount);
  bone.updateWorldMatrix(false, true);
}

/**
 * All in world space. `target` is where the wrist goes, `pose` how the hand is held, and `pole` the way the elbow points.
 * `amount` blends from the animated arm at 0 to the solved one at 1. World matrices have to be up to date.
 */
export function reach(arm: Arm, target: Vector3, pose: Quaternion, pole: Vector3, amount: number) {
  shoulder.setFromMatrixPosition(arm.upper.matrixWorld);
  joint.setFromMatrixPosition(arm.fore.matrixWorld);
  wrist.setFromMatrixPosition(arm.hand.matrixWorld);
  const goal = elbow(shoulder, target, pole, shoulder.distanceTo(joint), joint.distanceTo(wrist));
  point(arm.upper, shoulder, joint, bend.copy(goal), amount);
  joint.setFromMatrixPosition(arm.fore.matrixWorld);
  wrist.setFromMatrixPosition(arm.hand.matrixWorld);
  point(arm.fore, joint, wrist, target, amount);
  orient(arm.hand, turn.copy(pose), amount);
}
