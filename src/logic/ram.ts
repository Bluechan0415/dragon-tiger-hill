/** Running the van off the road: what a ram is, and what it does. Everything is seen from above. */
import { clamp } from './math';

export interface Outline {
  position: { x: number; y: number; z: number };
  heading: number;
  model: { half: readonly [number, number, number] };
}

/** How far apart two vehicles' outlines are, in metres; below zero they overlap. */
export function gap(a: Outline, b: Outline): number {
  const [dx, dz] = [b.position.x - a.position.x, b.position.z - a.position.z];
  const turn = b.heading - a.heading;
  const [c, s] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
  // the widest daylight along either vehicle's own two axes
  const seen = (from: Outline, to: Outline) => {
    const [fx, fz] = [Math.sin(from.heading), Math.cos(from.heading)];
    const [width, , length] = from.model.half;
    const [w, , l] = to.model.half;
    return Math.max(
      Math.abs(dx * fx + dz * fz) - length - (l * c + w * s),
      Math.abs(dx * fz - dz * fx) - width - (w * c + l * s),
    );
  };
  return Math.max(seen(a, b), seen(b, a));
}

/** Of the hundred it takes to stop the van. A nudge does little; a solid ram, at 6 m/s, is worth a quarter. */
export const ramDamage = (closing: number) => clamp((closing - 1.5) * 6, 0, 34);
