/** Handles the game puts on the window when the page is opened with `?e2e`. */
import type { castWorld, collisionMesh } from '../src/core/physics';
import type { Streets } from '../src/game/boot';
import type { Game } from '../src/game/game';
import type { flow } from '../src/state/flow-machine';

declare global {
  interface Window {
    game: Game;
    flow: typeof flow;
    streets: Streets;
    collision: typeof collisionMesh;
    cast: typeof castWorld;
    /** Draws a frame and returns a small copy of its pixels. The visual tests put it there. */
    snap: () => Promise<Uint8ClampedArray>;
  }
}
