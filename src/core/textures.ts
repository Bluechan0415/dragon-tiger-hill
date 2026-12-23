/** Procedural texture bakery. No downloads: every surface in the game is computed at boot. */
import type { Texture } from 'three/webgpu';
import {
  CanvasTexture,
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RGBAFormat,
  RepeatWrapping,
  SRGBColorSpace,
  UnsignedByteType,
} from 'three/webgpu';

import { context2d } from './canvas';
import { clamp, lerp, rng } from './rng';

function data(size: number, px: Uint8Array<ArrayBuffer>, srgb: boolean) {
  const t = new DataTexture(px, size, size, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Tileable value-noise fBm lattice. */
function tileNoise(seed: number, period: number, octaves = 4) {
  const r = rng(seed),
    N = 256,
    lat = new Float32Array(N * N).map(() => r());
  const at = (x: number, y: number, p: number, o: number) =>
    lat[((((x % p) + p) % p) * 57 + o * 91 + (((y % p) + p) % p) * 113) % (N * N)];
  return (u: number, v: number) => {
    let a = 0.5,
      s = 0,
      w = 0,
      p = period;
    for (let o = 0; o < octaves; o++) {
      const x = u * p,
        y = v * p,
        i = Math.floor(x),
        j = Math.floor(y),
        fx = x - i,
        fy = y - j,
        sx = fx * fx * (3 - 2 * fx),
        sy = fy * fy * (3 - 2 * fy);
      s +=
        a *
        lerp(lerp(at(i, j, p, o), at(i + 1, j, p, o), sx), lerp(at(i, j + 1, p, o), at(i + 1, j + 1, p, o), sx), sy);
      w += a;
      a *= 0.5;
      p *= 2;
    }
    return s / w;
  };
}

/** Four independent tileable noises packed in RGBA — the workhorse for grime, puddles, clouds and waves. */
export function noiseTexture(size = 256) {
  const f = [tileNoise(1, 4, 5), tileNoise(2, 8, 4), tileNoise(3, 16, 3), tileNoise(4, 4, 6)],
    px = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      for (let k = 0; k < 4; k++)
        px[(y * size + x) * 4 + k] = clamp((f[k](x / size, y / size) - 0.5) * 1.5 + 0.5) * 255;
  return data(size, px, false);
}

export interface Surf {
  map: Texture;
  normal: Texture;
  metres: number;
  /** The same pixels as `map` and `normal`, for whoever wants to bake them into something else. */
  colour: Uint8Array;
  bumps: Uint8Array;
}
type Texel = [h: number, r: number, g: number, b: number, rough: number];
/** Bakes albedo+roughness and a tangent-space normal map from one height/colour function. */
function bake(size: number, metres: number, bump: number, fn: (u: number, v: number) => Texel): Surf {
  const h = new Float32Array(size * size),
    c = new Uint8Array(size * size * 4),
    n = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x,
        q = fn((x + 0.5) / size, (y + 0.5) / size);
      h[i] = q[0];
      c[i * 4] = clamp(q[1]) * 255;
      c[i * 4 + 1] = clamp(q[2]) * 255;
      c[i * 4 + 2] = clamp(q[3]) * 255;
      c[i * 4 + 3] = clamp(q[4]) * 255;
    }
  const px = metres / size,
    W = (a: number) => (a + size) % size;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = ((h[y * size + W(x - 1)] - h[y * size + W(x + 1)]) * bump) / (2 * px),
        dy = ((h[W(y - 1) * size + x] - h[W(y + 1) * size + x]) * bump) / (2 * px),
        l = 1 / Math.hypot(dx, dy, 1),
        i = (y * size + x) * 4;
      n[i] = (dx * l * 0.5 + 0.5) * 255;
      n[i + 1] = (dy * l * 0.5 + 0.5) * 255;
      n[i + 2] = (l * 0.5 + 0.5) * 255;
      n[i + 3] = 255;
    }
  return { map: data(size, c, true), normal: data(size, n, false), metres, colour: c, bumps: n };
}

/** Cheap per-cell hash for brick and tile variation. */
const cell = (i: number, j: number, s: number) => {
  const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const edge = (f: number, w: number) => clamp(Math.min(f, 1 - f) / w);

export function surfaces(size = 512) {
  const nA = tileNoise(11, 6, 4),
    nB = tileNoise(12, 32, 3),
    nC = tileNoise(13, 64, 2);
  return {
    // English-bond-ish red brick, 2.4 m tile
    brick: bake(size, 2.4, 0.012, (u, v) => {
      const R = 32,
        C = 10,
        j = Math.floor(v * R),
        off = j % 2 ? 0.5 : 0,
        x = u * C + off,
        i = Math.floor(x) % C,
        fx = x - Math.floor(x),
        fy = v * R - j;
      const m = Math.min(edge(fx, 0.035), edge(fy, 0.1)),
        t = cell(i, j, 1),
        g = nB(u, v),
        d = nA(u, v);
      const k = 0.78 + 0.34 * t + 0.16 * (g - 0.5) - 0.14 * d;
      return [
        m * (0.8 + 0.2 * g),
        lerp(0.6, 0.5 * k, m),
        lerp(0.54, 0.245 * k * (0.9 + 0.2 * t), m),
        lerp(0.47, 0.19 * k, m),
        lerp(0.95, 0.78 + 0.1 * g, m),
      ];
    }),
    // banded, rusticated pale stone (Main Building ground floor), 2.4 m tile
    stone: bake(size, 2.4, 0.03, (u, v) => {
      const R = 4,
        j = Math.floor(v * R),
        fy = v * R - j,
        x = u * 2 + (j % 2) * 0.5,
        fx = x - Math.floor(x),
        g = nB(u, v),
        d = nA(u, v),
        s = nC(u, v);
      const m = Math.min(edge(fy, 0.06), edge(fx, 0.012)),
        k = 0.86 + 0.1 * (g - 0.5) + 0.1 * (s - 0.5) - 0.13 * d * d;
      return [m + s * 0.05, 0.93 * k, 0.87 * k, 0.815 * k, 0.82];
    }),
    // rough granite rubble for retaining walls, 4 m tile
    rubble: bake(size, 4, 0.05, (u, v) => {
      const N = 9;
      let a = 9,
        b = 9,
        id = 0;
      const x = u * N,
        y = v * N * 1.25,
        i0 = Math.floor(x),
        j0 = Math.floor(y),
        M = Math.round(N * 1.25);
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const ci = (((i0 + i) % N) + N) % N,
            cj = (((j0 + j) % M) + M) % M,
            d = Math.max(
              Math.abs(i0 + i + 0.2 + 0.6 * cell(ci, cj, 5) - x),
              Math.abs(j0 + j + 0.2 + 0.6 * cell(ci, cj, 6) - y) * 1.15,
            );
          if (d < a) {
            b = a;
            a = d;
            id = cell(ci, cj, 7);
          } else if (d < b) b = d;
        }
      const m = clamp((b - a) / 0.16),
        g = nB(u, v),
        d = nA(u, v),
        k = (0.42 + 0.2 * id) * (0.85 + 0.3 * g),
        moss = clamp(d * 1.8 - 0.85) * 0.6;
      return [
        m * (0.7 + 0.3 * id) + g * 0.12,
        lerp(0.3, lerp(k * 1.04, 0.2, moss), m),
        lerp(0.29, lerp(k, 0.29, moss), m),
        lerp(0.27, lerp(k * 0.93, 0.13, moss), m),
        0.92,
      ];
    }),
    // brick-red forecourt pavers, 1.6 m tile
    paver: bake(size, 1.6, 0.006, (u, v) => {
      const N = 8,
        x = u * N,
        y = v * N,
        i = Math.floor(x),
        j = Math.floor(y),
        k = (i + j) % 2,
        fx = x - i,
        fy = y - j;
      const m = Math.min(edge(fx, 0.04), edge(fy, 0.04)),
        t = cell(i, j, 3),
        g = nB(u, v),
        q = 0.9 + 0.2 * (t - 0.5) + 0.2 * (g - 0.5);
      return [
        m,
        lerp(0.3, (k ? 0.6 : 0.68) * q, m),
        lerp(0.28, (k ? 0.42 : 0.5) * q, m),
        lerp(0.25, (k ? 0.34 : 0.4) * q, m),
        0.84,
      ];
    }),
    // encaustic corridor tiles — red, buff and black geometric, original pattern, 1.2 m tile
    tile: bake(size, 1.2, 0.003, (u, v) => {
      const N = 4,
        x = u * N,
        y = v * N,
        i = Math.floor(x),
        j = Math.floor(y),
        fx = x - i - 0.5,
        fy = y - j - 0.5,
        r = Math.abs(fx) + Math.abs(fy),
        q = Math.max(Math.abs(fx), Math.abs(fy)),
        g = 0.92 + 0.16 * nB(u, v);
      const alt = (i + j) % 2,
        C: [number, number, number] =
          q > 0.485
            ? [0.25, 0.2, 0.18]
            : r < 0.16
              ? [0.86, 0.76, 0.58]
              : r < 0.3
                ? alt
                  ? [0.14, 0.12, 0.12]
                  : [0.62, 0.2, 0.13]
                : r < 0.5
                  ? alt
                    ? [0.66, 0.24, 0.15]
                    : [0.85, 0.74, 0.55]
                  : r < 0.62
                    ? [0.16, 0.13, 0.13]
                    : [0.7, 0.28, 0.17];
      return [q > 0.485 ? 0 : 1, C[0] * g, C[1] * g, C[2] * g, 0.42];
    }),
    // board-marked concrete, 3 m tile
    concrete: bake(size, 3, 0.006, (u, v) => {
      const g = nB(u, v),
        d = nA(u, v),
        s = nC(u, v),
        j = edge(u * 2 - Math.floor(u * 2), 0.008) * edge(v * 2 - Math.floor(v * 2), 0.008),
        k = 0.8 + 0.14 * (g - 0.5) + 0.06 * s - 0.18 * d * d;
      return [j + s * 0.2, k * lerp(0.75, 1, j), k * lerp(0.75, 0.985, j), k * lerp(0.75, 0.95, j), 0.86];
    }),
    // small HK pavement slabs, 2.4 m tile
    walk: bake(size, 2.4, 0.005, (u, v) => {
      const N = 8,
        x = u * N,
        y = v * N + (Math.floor(u * N) % 2) * 0.5,
        i = Math.floor(x),
        j = Math.floor(y) % N,
        fx = x - i,
        fy = y - Math.floor(y),
        m = Math.min(edge(fx, 0.03), edge(fy, 0.03)),
        t = cell(i, j, 9),
        g = nB(u, v),
        k = 0.5 + 0.1 * (t - 0.5) + 0.14 * (g - 0.5) - 0.1 * nA(u, v);
      return [m, k * lerp(0.6, 1, m), k * lerp(0.6, 0.98, m), k * lerp(0.6, 0.94, m), 0.86];
    }),
    // Chinese pan-and-roll / terracotta roof, 2 m tile
    roof: bake(size, 2, 0.05, (u, v) => {
      const N = 8,
        x = u * N,
        i = Math.floor(x),
        fx = x - i,
        y = v * 6,
        j = Math.floor(y),
        fy = y - j,
        h = Math.sin(fx * Math.PI) ** 1.5 + fy * 0.25,
        g = nB(u, v),
        t = cell(i, j, 4),
        k = 0.8 + 0.25 * (t - 0.5) + 0.2 * (g - 0.5);
      return [h, 0.5 * k, 0.25 * k, 0.17 * k, 0.8];
    }),
  };
}

export function canvas(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true,
  mips = true,
) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(context2d(c), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter;
  t.generateMipmaps = mips;
  t.anisotropy = 8;
  t.flipY = false;
  return t;
}

/** Leaf cluster (left half) + palm frond (right half) alpha atlas. */
export function foliageAtlas() {
  return canvas(1024, 512, (g) => {
    const r = rng(77);
    g.clearRect(0, 0, 1024, 512);
    const leaf = (x: number, y: number, a: number, l: number, w: number, c: string) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(l * 0.45, -w, l, 0);
      g.quadraticCurveTo(l * 0.45, w, 0, 0);
      g.fill();
      g.strokeStyle = 'rgba(255,255,210,.16)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(l * 0.92, 0);
      g.stroke();
      g.restore();
    };
    for (let i = 0; i < 430; i++) {
      const a = r() * 6.283,
        d = Math.sqrt(r()) * 205,
        x = 256 + Math.cos(a) * d,
        y = 256 + Math.sin(a) * d,
        k = 0.45 + 0.55 * (i / 430),
        h = 92 + r() * 34;
      leaf(
        x,
        y,
        a + (r() - 0.5) * 2.2,
        34 + r() * 26,
        9 + r() * 6,
        `hsl(${h} ${34 + r() * 18}% ${14 + k * 24 + r() * 8}%)`,
      );
    }
    // frond: pinnate leaflets along a midrib running left→right
    for (let s = 0; s < 74; s++) {
      const t = s / 73,
        x = 520 + t * 480,
        L = Math.sin(Math.PI * (0.12 + t * 0.84)) * 200 + 14;
      for (const k of [-1, 1])
        leaf(x, 256, k * (1.18 - t * 0.62), L, 6.5, `hsl(${84 + r() * 22} 38% ${20 + r() * 17}%)`);
    }
    g.strokeStyle = '#8a8a4c';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(514, 256);
    g.lineTo(1000, 256);
    g.stroke();
  });
}
