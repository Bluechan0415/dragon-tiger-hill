/**
 * City light without a thousand lamps.
 *
 * Every street lamp, shopfront and neon tube is splatted into two top-down maps:
 *  - `glow`  – broad pools of light, added to anything near street level (road, walls, cars, people)
 *  - `spark` – tight emitters, which wet surfaces re-trace along the reflected view ray to grow
 *              those long vertical neon streaks you only get on a rainy night in Hong Kong.
 * Cost: a few texture reads per pixel, regardless of how many lights exist.
 */
import { max, type Nd, oneMinus, positionWorld, saturate, select, texture, varying, vec2 } from 'three/tsl';
import {
  CanvasTexture,
  DataTexture,
  HalfFloatType,
  DataUtils,
  LinearFilter,
  NearestFilter,
  NoColorSpace,
  RedFormat,
  RGBAFormat,
  ClampToEdgeWrapping,
} from 'three/webgpu';

import type { Geo } from '../../core/geometry/geometry-builder';
import { context2d } from '../../core/rendering/canvas';
import { U } from '../../core/rendering/shared-uniforms';
import { cover, HEADROOM, lay } from '../../logic/shelter';
import type { Footprint } from '../buildings/city';
import { BOUNDS, HEIGHTS, HNX, HNZ, SEA_Y, SIZE } from '../layout';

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

/**
 * How much of the sky the buildings hide from each spot on the ground, 0 to 1. The sun is behind something for most of
 * the story, and this is what still gives streets, doorways and corners their shade.
 */
function hidden(houses: readonly Footprint[]) {
  const out = new Float32Array(HNX * HNZ);
  const [sx, sz] = [SIZE.x / (HNX - 1), SIZE.z / (HNZ - 1)];
  const FAR = 30;
  for (const h of houses) {
    const [c, s] = [Math.cos(h.ry), Math.sin(h.ry)];
    const reach = Math.hypot(h.w, h.d) / 2 + FAR;
    const from = (v: number, min: number, step: number) => Math.max(0, Math.ceil((v - reach - min) / step));
    const to = (v: number, min: number, step: number, n: number) =>
      Math.min(n - 1, Math.floor((v + reach - min) / step));
    for (let j = from(h.z, BOUNDS.minZ, sz); j <= to(h.z, BOUNDS.minZ, sz, HNZ); j++)
      for (let i = from(h.x, BOUNDS.minX, sx); i <= to(h.x, BOUNDS.minX, sx, HNX); i++) {
        const [dx, dz] = [BOUNDS.minX + i * sx - h.x, BOUNDS.minZ + j * sz - h.z];
        const [a, b] = [Math.abs(dx * c - dz * s) - h.w / 2, Math.abs(dx * s + dz * c) - h.d / 2];
        const gap = Math.hypot(Math.max(a, 0), Math.max(b, 0));
        // the taller and wider the wall seems from here, the more sky it takes away
        const tall = h.h / Math.hypot(h.h, gap * 1.6);
        const wide = Math.atan2(Math.max(h.w, h.d) / 2, gap + 1) / (Math.PI / 2);
        out[j * HNX + i] += 0.6 * tall * wide * Math.max(0, 1 - gap / FAR);
      }
  }
  return out;
}

/** Uploads the finished light maps and ground heights once every lamp and building site is placed. */
export function commitLights(houses: readonly Footprint[]) {
  const shade = hidden(houses);
  for (const [i, h] of HEIGHTS.entries()) {
    heights[i * 4] = DataUtils.toHalfFloat(h);
    heights[i * 4 + 1] = DataUtils.toHalfFloat(Math.min(0.8, shade[i]));
    heights[i * 4 + 3] = DataUtils.toHalfFloat(1);
  }
  heightTex.needsUpdate = true;
  glowTex.needsUpdate = true;
  sparkTex.needsUpdate = true;
}

export const mapUV = (xz: Nd) => vec2(xz.x.sub(BOUNDS.minX).div(SIZE.x), xz.y.sub(BOUNDS.minZ).div(SIZE.z));
/**
 * Share of the sky's light that reaches a surface between buildings. Looked up per vertex, a little way out along the
 * normal, and fading with height above the ground.
 */
export const openness = (normal: Nd) => {
  const ground = varying(texture(heightTex, mapUV(positionWorld.xz.add(normal.xz.mul(1.6)))).level(0));
  const high = saturate(max(positionWorld.y.sub(ground.r), 0).div(22));
  const low = oneMinus(high);
  return oneMinus(ground.g.mul(low.mul(low)).mul(0.75));
};

/** Everything that keeps the rain off, half a metre to a cell. */
export const ROOFS = cover(BOUNDS.minX, BOUNDS.minZ, SIZE.x, SIZE.z, SIZE.x / 2048);
const tops = new Uint16Array(ROOFS.top.length);
const roofTex = new DataTexture(tops, ROOFS.wide, ROOFS.deep, RedFormat, HalfFloatType);
roofTex.minFilter = roofTex.magFilter = NearestFilter;
const LEAKY = new Set(['leaf', 'decal', 'neon']);

/** Looks down on the finished town once and remembers what is on top. */
export function commitRoofs(town: Iterable<[material: string, geometry: Geo]>) {
  for (const [material, g] of town) if (!LEAKY.has(material)) lay(ROOFS, g.p, g.idx);
  for (const [i, y] of ROOFS.top.entries()) tops[i] = DataUtils.toHalfFloat(y);
  roofTex.needsUpdate = true;
}
/** 1 where rain can fall, 0 under a roof. Read in the vertex stage. */
export const exposed = (xz: Nd, y: Nd) => select(texture(roofTex, mapUV(xz)).level(0).r.lessThan(y), 1, 0);
/** Where a falling drop stops: the highest of the roofs, the paving, the hillside and the sea. Read in the vertex stage. */
export const landing = (xz: Nd) =>
  max(texture(roofTex, mapUV(xz)).level(0).r, texture(heightTex, mapUV(xz)).level(0).r, SEA_Y);
/** How wet a surface is: walls count as outside if the air in front of them is. */
export const wetness = (normal: Nd) =>
  U.wet.mul(varying(exposed(positionWorld.xz.add(normal.xz.mul(0.8)), positionWorld.y.add(HEADROOM))));
