/** Starts loading as soon as the module runs, so React only has to read the result. */
import { bind } from 'cuelume';

import { NET, onRoad } from '../actors/roadnet';
import { collisionMesh } from '../core/physics';
import { nearestNode, route } from '../logic/network';
import { flow } from '../state/flow';
import { useStore } from '../state/settings';
import { Boot, world } from '../state/traits';
import { ROADS, STEP } from '../world/layout';
import { Game } from './game';

/** The street graph, for the bot that plays the story in the tests. */
const streets = { NET, onRoad, nearestNode, route, ROADS, STEP };
export type Streets = typeof streets;

export async function boot(stage: HTMLElement): Promise<Game> {
  bind();
  const query = new URLSearchParams(location.search);
  const game = await Game.create(stage, useStore.getState().settings.tier, query.has('webgl'), (label, amount) => {
    world.set(Boot, { label, amount });
    // the navigation bake reads the collision shapes before the navigation mesh exists
    if (query.has('e2e') && amount > 0.8) Object.assign(window, { collision: collisionMesh });
  });
  flow.send({ type: 'READY' });
  if (query.has('e2e')) Object.assign(window, { game, flow, streets });
  else game.loop();
  return game;
}
