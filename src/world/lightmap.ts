/**
 * City light without a thousand lamps.
 *
 * Every street lamp, shopfront and neon tube is splatted into two top-down maps:
 *  - `glow`  – broad pools of light, added to anything near street level (road, walls, cars, people)
 *  - `spark` – tight emitters, which wet surfaces re-trace along the reflected view ray to grow
 *              those long vertical neon streaks you only get on a rainy night in Hong Kong.
 * Cost: a few texture reads per pixel, regardless of how many lights exist.
 */
import {
  CanvasTexture,
  DataTexture,
  HalfFloatType,
  DataUtils,
  LinearFilter,
  NoColorSpace,
  RGBAFormat,
  ClampToEdgeWrapping,
} from 'three/webgpu';

import { context2d } from '../core/canvas';
import { BOUNDS, HEIGHTS, HNX, HNZ, SIZE } from './layout';

const G = 1024,
  S = 2048;
const mk = (n: number) => {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = context2d(c);
  g.fillStyle = '#000';
  g.fillRect(0, 0, n, n);
  g.globalCompositeOperation = 'lighter';
  return g;
};
const glow = mk(G),
  spark = mk(S);
const px = (x: number, n: number) => ((x - BOUNDS.minX) / SIZE.x) * n,
  pz = (z: number, n: number) => ((z - BOUNDS.minZ) / SIZE.z) * n;

export function addLight(
  x: number,
  z: number,
  radius: number,
  color: string,
  power = 1,
  tube?: { dx: number; dz: number; w: number },
) {
  const blob = (g: CanvasRenderingContext2D, n: number, r: number, a: number) => {
    const X = px(x, n),
      Y = pz(z, n),
      rx = (r / SIZE.x) * n,
      ry = (r / SIZE.z) * n;
    g.save();
    g.translate(X, Y);
    g.scale(1, ry / rx);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.globalAlpha = Math.min(1, a);
    q.addColorStop(0, color);
    q.addColorStop(0.35, color + '88');
    q.addColorStop(1, color + '00');
    g.fillStyle = q;
    g.fillRect(-rx, -rx, rx * 2, rx * 2);
    g.restore();
  };
  blob(glow, G, radius, 0.42 * power);
  if (tube) {
    spark.save();
    spark.globalAlpha = Math.min(1, power);
    spark.strokeStyle = color;
    spark.lineWidth = 1.6;
    spark.beginPath();
    spark.moveTo(px(x - tube.dx * tube.w, S), pz(z - tube.dz * tube.w, S));
    spark.lineTo(px(x + tube.dx * tube.w, S), pz(z + tube.dz * tube.w, S));
    spark.stroke();
    spark.restore();
  } else blob(spark, S, 1.5, power);
}
const tex = (g: CanvasRenderingContext2D, mips: boolean) => {
  const t = new CanvasTexture(g.canvas);
  t.flipY = false;
  t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.generateMipmaps = mips;
  if (!mips) t.minFilter = LinearFilter;
  return t;
};
export const glowTex = tex(glow, false),
  sparkTex = tex(spark, true);

const heights = new Uint16Array(HNX * HNZ * 4);
export const heightTex = new DataTexture(heights, HNX, HNZ, RGBAFormat, HalfFloatType);
heightTex.minFilter = heightTex.magFilter = LinearFilter;

/** Uploads the finished light maps and ground heights once every lamp and building site is placed. */
export function commitLights() {
  for (const [i, h] of HEIGHTS.entries()) {
    heights[i * 4] = DataUtils.toHalfFloat(h);
    heights[i * 4 + 3] = DataUtils.toHalfFloat(1);
  }
  heightTex.needsUpdate = true;
  glowTex.needsUpdate = true;
  sparkTex.needsUpdate = true;
}
