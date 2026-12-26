/** The canvas sways while an ecstasy pill holds; everything in the HUD stays level and readable. */
import type { Game } from '../game/game';
import { tripStrength } from '../logic/trip';
import { Trip, world } from '../state/observable-traits';
import { useGame } from './context';

const sway = (game: Game) => () => {
  const canvas = game.gfx.renderer.domElement;
  let shown = false;
  const stop = game.onDisplay(() => {
    const left = world.get(Trip)?.seconds ?? 0;
    const on = left > 0;
    if (on !== shown) {
      shown = on;
      canvas.classList.toggle('trip', on);
    }
    // the sway comes in and lets go with the colour, so the picture never jumps into or out of the trip
    if (on) canvas.style.setProperty('--trip', tripStrength(left).toFixed(3));
  });
  return () => {
    stop();
    canvas.classList.remove('trip');
    canvas.style.removeProperty('--trip');
  };
};

export function TripScreen() {
  return <i ref={sway(useGame())} hidden />;
}
