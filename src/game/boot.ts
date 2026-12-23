/** Starts loading as soon as the module runs, so React only has to read the result. */
import { bind } from 'cuelume';

import { flow } from '../state/flow';
import { useStore } from '../state/settings';
import { Boot, world } from '../state/traits';
import { Game } from './game';

export async function boot(stage: HTMLElement): Promise<Game> {
  bind();
  const query = new URLSearchParams(location.search);
  const game = await Game.create(stage, useStore.getState().settings.tier, query.has('webgl'), (label, amount) => {
    world.set(Boot, { label, amount });
  });
  flow.send({ type: 'READY' });
  if (query.has('e2e')) Object.assign(window, { game, flow });
  else game.loop();
  return game;
}
