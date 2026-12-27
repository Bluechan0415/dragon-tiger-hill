/** What the map shows of the city, taken from the solid shapes, so that it cannot differ from what is built. */
import type { BoxC } from './colliders';
import { groundY } from './layout';

const tall = (b: BoxC) => b.hy > 1.5 && b.y + b.hy > groundY(b.x, b.z) + 4;

/** Whatever is wide enough to walk round is a building if it stands up from the ground, and paving or a deck if it is flat. */
export function plan(solids: readonly BoxC[]) {
  const wide = solids.filter((b) => !b.soft && Math.min(b.hx, b.hz) > 1.5);
  return { buildings: wide.filter(tall), paving: wide.filter((b) => b.hy < 1) };
}
