/** The running game, provided once so no component has to pass it along. */
import { createContext, use } from 'react';

import type { Game } from '../game/game';

export const GameContext = createContext<Game | null>(null);
export function useGame(): Game {
  const game = use(GameContext);
  if (!game) throw new Error('useGame needs a GameContext above it');
  return game;
}
