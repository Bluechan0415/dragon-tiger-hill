/** How fire burns down. Rain makes it go out sooner. */
export const burnt = (left: number, dt: number, storm: number) => Math.max(0, left - dt * (1 + storm * 3));
