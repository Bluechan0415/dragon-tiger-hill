/** Handles the game puts on the window when the page is opened with `?e2e`. */
import type { collisionMesh } from '../src/core/physics';
import type { Streets } from '../src/game/boot';
import type { Game } from '../src/game/game';
import type { flow } from '../src/state/flow-machine';

declare global {
  interface Window {
    game: Game;
    flow: typeof flow;
    streets: Streets;
    collision: typeof collisionMesh;
  }
}
