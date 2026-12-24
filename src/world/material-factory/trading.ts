/** Shops that open, close and keep out of the story, for the shaders of both renderers. */
import { floor, type Nd, positionWorld, step, varying } from 'three/tsl';

import { U } from '../../core/rendering/shared-uniforms';

const QUARTERS = 96;
/** Quarter-hours travel in a vertex byte, which the shader reads as 0 to 1. */
const quarters = (byte: Nd) => floor(byte.mul(255).add(0.5));
/** 1 while a shop is open. Counting from the opening time lets it stay open past midnight. */
export function trading(opens: Nd, duration: Nd) {
  const elapsed = U.minutes.div(15).add(QUARTERS).sub(quarters(opens)).mod(QUARTERS);
  return step(quarters(duration), elapsed).oneMinus();
}

/** Metres around the van's last stop without a real shop's name. The chase can end anywhere. */
const SCENE = 35;
/** 0 for a real shop at the scene of the stop. An invented one has no duration, and always keeps its name. */
export function nameVisible(duration: Nd) {
  // measured at the corners of a sign, because there are far fewer of them than pixels
  const away = varying(positionWorld.xz.sub(U.vanStop).length());
  return step(0.001, duration).mul(step(SCENE, away).oneMinus()).oneMinus();
}
