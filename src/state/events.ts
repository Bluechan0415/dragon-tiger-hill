/** Where the game announces what has happened. Whoever announces does not know who listens. */
import type { GameEvent } from '../logic/records';

type Listener = (e: GameEvent) => void;
const listeners = new Set<Listener>();
export const listen = (listener: Listener) => {
  listeners.add(listener);
};
export const announce = (e: GameEvent) => {
  for (const listener of listeners) listener(e);
};
