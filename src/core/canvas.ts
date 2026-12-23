/** 2D context that is guaranteed to exist (throws instead of returning null). */
export function context2d(el: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = el.getContext('2d');
  if (!g) throw new Error('Canvas 2D is unavailable');
  return g;
}
