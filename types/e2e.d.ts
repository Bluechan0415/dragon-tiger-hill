/** Handles the game puts on the window when the page is opened with `?e2e`. */
import type { collisionMesh } from '../src/core/physics';
import type { Game } from '../src/game/game';
import type { flow } from '../src/state/flow';

declare global {
  interface Window {
    game: Game;
    flow: typeof flow;
    collision: typeof collisionMesh;
  }
}
