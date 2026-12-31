import { createNoise2D } from 'simplex-noise';
import {
  cameraPosition,
  dot,
  exp,
  float,
  max,
  mix,
  normalize,
  oneMinus,
  positionWorld,
  pow,
  reflect,
  saturate,
  smoothstep,
  texture,
  transformNormalToView,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
/** Victoria Harbour: animated water, the Kowloon skyline, ferries, and the hills that close the horizon. */
import {
  BufferAttribute,
  DoubleSide,
  Group,
  type Material,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  type Texture,
} from 'three/webgpu';

import {
  Geo,
  hex,
  GeometryBuilder,
  type GeometryPackingStrategy,
  type Style,
} from '../../core/geometry/geometry-builder';
import { U } from '../../core/rendering/shared-uniforms';
import { canvas } from '../../core/rendering/textures';
import { rng } from '../../core/rng';
import { skyGradient } from '../atmosphere/sky';
import { fac } from '../buildings/facade';
import { BOUNDS, SEA_Y, terrainY } from '../layout';
import { skylineMirror, waterDeep } from '../material-factory/shared';

const FAR_Z = -1650;
const SPAN = 4400;
const TALL = 560;

/** Red channel: mass, green: window light, blue: crown neon hue. Painted once at boot. */
function skylineTexture() {
  return canvas(4096, 512, (g, w, h) => {
    const r = rng(852);
    const noise = createNoise2D(rng(1041));
    g.clearRect(0, 0, w, h);
    const ridge = (base: number, amp: number, f: number, seed: number, alpha: number) => {
      g.fillStyle = `rgba(58,74,92,${alpha})`;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 8)
        g.lineTo(x, h - base - amp * (0.5 + 0.5 * noise(x * f, seed)) - amp * 0.18 * noise(x * f * 5, seed));
      g.lineTo(w, h);
      g.fill();
    };
    ridge(120, 190, 0.0011, 1, 0.55);
    ridge(60, 150, 0.0017, 7, 0.75);
    const tower = (x: number, bw: number, bh: number, tone: number) => {
      const y = h - bh;
      const grad = g.createLinearGradient(x, 0, x + bw, 0);
      grad.addColorStop(0, `rgb(${40 + tone},${50 + tone},${62 + tone})`);
      grad.addColorStop(1, `rgb(${24 + tone},${32 + tone},${44 + tone})`);
      g.fillStyle = grad;
      g.fillRect(x, y, bw, bh);
      const warm = r.chance(0.6);
      for (let q = y + 3; q < h - 6; q += 4)
        for (let p = x + 2; p < x + bw - 2; p += 3)
          if (r.chance(0.34)) {
            g.fillStyle = warm
              ? `rgba(255,${190 + r.int(0, 40)},${110 + r.int(0, 60)},${r.range(0.35, 1)})`
              : `rgba(${190 + r.int(0, 40)},225,255,${r.range(0.3, 0.95)})`;
            g.fillRect(p, q, 1.6, 1.8);
          }
      if (r.chance(0.3)) {
        g.fillStyle = r.pick(['#ff3b5c', '#35e0ff', '#ffb02e', '#b45cff', '#4dff9d', '#ffffff']);
        if (r.chance(0.5)) g.fillRect(x, y, bw, 5);
        else g.fillRect(x + bw / 2 - 1.5, y, 3, bh * 0.7);
      }
    };
    // West Kowloon, viewed from Hong Kong Island. Keep a low foreground for
    // the museum waterfront and a gap in the towers over the shipping channel.
    for (let x = -20; x < w; x += r.range(15, 37)) {
      const high = (x > 2070 && x < 2730) || x > 3350;
      if (x < 970 || x > 1890) tower(x, r.range(16, 29), r.range(22, high ? 141 : 63), r.int(0, 26));
    }
    // Stonecutters Bridge. Twin single pylons with fan stays across the fairway.
    g.fillStyle = '#4d626b';
    g.fillRect(700, h - 61, 1310, 5);
    for (const x of [995, 1710]) {
      g.fillRect(x - 5, h - 235, 10, 235);
      g.fillStyle = '#84949c';
      g.fillRect(x - 2, h - 235, 3, 199);
      g.strokeStyle = '#87939b';
      g.lineWidth = 1;
      for (const s of [-1, 1])
        for (let i = 1; i <= 18; i++) {
          g.beginPath();
          g.moveTo(x, h - 138 - i * 5.24);
          g.lineTo(x + i * 18 * s, h - 61);
          g.stroke();
        }
      g.fillStyle = '#f66e4c';
      g.fillRect(x - 3, h - 237, 6, 3);
      g.fillStyle = '#4d626b';
    }
    // Sorrento, The Harbourside, the two Cullinan towers, ICC and The Arch.
    for (let i = 0; i < 5; i++) tower(2710 + i * 29, 26, 186 + i * 11, 19);
    for (let i = 0; i < 3; i++) tower(2875 + i * 31, 30, 204, 11);
    for (const x of [2987, 3021]) tower(x, 30, 242, 20);
    const x = 3079;
    g.fillStyle = '#314455';
    g.beginPath();
    g.moveTo(x - 7, h);
    g.lineTo(x + 3, h - 373);
    g.lineTo(x + 8, h - 391);
    g.lineTo(x + 48, h - 391);
    g.lineTo(x + 54, h - 378);
    g.lineTo(x + 62, h);
    g.fill();
    for (let y = 0; y < 370; y += 3) {
      g.fillStyle = y % 57 === 0 ? '#88b9c7' : 'rgba(168,209,225,' + r.range(0.14, 0.62) + ')';
      g.fillRect(x + 5, h - 378 + y, 46, 1.34);
    }
    g.fillStyle = '#769aa9';
    g.fillRect(x + 39, h - 388, 5, 388);
    g.fillRect(x + 6, h - 384, 43, 4);
    for (const s of [-1, 1]) tower(3207 + s * 33, 32, 202, 18);
    g.fillStyle = '#52616b';
    g.fillRect(3199, h - 189, 50, 36);
    g.fillStyle = '#354453';
    g.fillRect(2900, h - 26, 227, 26);
    g.fillRect(2960, h - 75, 117, 58);
    g.fillStyle = '#68939e';
    for (let y = 0; y < 42; y += 3) g.fillRect(2960, h - 72 + y, 117, 1.4);
  });
}

function farSkyline(tex: Texture) {
  const t = texture(tex, vec2(uv().x, oneMinus(uv().y)));
  const lum = max(t.r, max(t.g, t.b));
  const windows = smoothstep(0.06, 0.24, lum);
  const m = new MeshBasicNodeMaterial({ transparent: true, side: DoubleSide, depthWrite: false });
  const silhouette = mix(U.horizon.mul(0.5), U.zenith.mul(0.55), 0.4).mul(mix(0.55, 1, t.g.mul(3)));
  return Object.assign(m, {
    colorNode: mix(silhouette, t.rgb.mul(1.9), windows.mul(U.night.mul(0.95).add(0.04))),
    opacityNode: t.a,
  });
}

const PLANE = { far: FAR_Z, span: SPAN, tall: TALL };
function waterMaterial(noise: Texture, sky: Texture) {
  const m = new MeshStandardNodeMaterial({ metalness: 0 });
  const p = positionWorld.xz;
  // how far the wind has pushed the water: it turns steadily, so this is its sum over time without keeping one
  const flow = U.wind.yx.mul(vec2(-1.2, 1.2));
  const a = texture(noise, p.mul(0.0065).add(flow.mul(0.6))).rg.sub(0.5);
  const b = texture(noise, p.mul(0.027).add(flow)).rg.sub(0.5);
  const c = texture(noise, p.mul(0.11).add(flow.mul(2.1))).rg.sub(0.5);
  const dist = positionWorld.sub(cameraPosition).length();
  const calm = exp(dist.mul(-0.0011)).mul(0.8).add(0.2);
  const tilt = a
    .mul(0.5)
    .add(b.mul(0.6))
    .add(c.mul(0.34))
    .mul(mix(0.34, 1.05, U.storm))
    .mul(calm);
  const n = normalize(vec3(tilt.x, 1, tilt.y));
  const V = normalize(positionWorld.sub(cameraPosition));
  const R = reflect(V, n);
  const fresnel = pow(oneMinus(saturate(dot(V.negate(), n))), 5)
    .mul(0.94)
    .add(0.04);
  const mirrored = skylineMirror(sky, PLANE, R, skyGradient);
  const crest = smoothstep(0.3, 0.52, a.x.add(b.y).add(c.x.mul(0.5)))
    .mul(U.storm)
    .mul(calm);
  const shore = smoothstep(-352, -343, positionWorld.z).mul(0.35);
  const body = mix(waterDeep(), vec3(0.55, 0.6, 0.6).mul(oneMinus(U.night.mul(0.8))), crest.add(shore).mul(0.55));
  return Object.assign(m, {
    colorNode: body.mul(0.6),
    roughnessNode: float(0.16),
    normalNode: transformNormalToView(n),
    emissiveNode: mirrored.mul(fresnel).add(body.mul(U.horizon).mul(0.12)),
    envMapIntensity: 0.35,
  });
}

const paint = (c: string, glow = 0): Style => ({ mat: 'prop', c: hex(c), a: [0.5, 0.1, glow, 0] });

function boat(k: GeometryBuilder, long: number, color: string, decks: number) {
  const cargo = long > 45,
    ferry = decks === 2;
  const side = paint(color),
    white = paint('#e3e6dd'),
    black = paint('#182a31'),
    green = paint('#184d42');
  const beam = cargo ? 6.8 : ferry ? 4.13 : 2.61,
    h = cargo ? 3.3 : ferry ? 1.79 : 1.2;
  // A flared bow and counter stern. The harbour ferry is double ended.
  const sections = [
    [-0.5, ferry ? 0.12 : 0.74],
    [-0.38, 1],
    [0.33, 1],
    [0.45, 0.59],
    [0.5, 0.095],
  ];
  for (let i = 1; i < sections.length; i++) {
    const [u, a] = sections[i - 1],
      [v, b] = sections[i];
    const x = u * long,
      y = v * long;
    for (const s of [-1, 1]) {
      const z = a * beam * s,
        w = b * beam * s;
      k.sheet(black, [x * 0.91, -0.98, z * 0.78], [y * 0.91, -0.98, w * 0.78], [y, 0.55, w], [x, 0.55, z]);
      k.sheet(side, [x, 0.55, z], [y, 0.55, w], [y, h, w], [x, h, z]);
      k.sheet(
        black,
        [x, h - 0.35, z * 1.01],
        [y, h - 0.35, w * 1.01],
        [y, h - 0.17, w * 1.01],
        [x, h - 0.17, z * 1.01],
      );
    }
    k.sheet(white, [x, h, a * beam], [y, h, b * beam], [y, h, -b * beam], [x, h, -a * beam]);
  }
  for (const [u, a] of [sections[0], sections[4]]) k.box(side, u * long, -0.46, 0, 0.12, h + 0.46, 2 * a * beam);
  const wheelhouse = cargo ? -long * 0.34 : 0;
  if (cargo) {
    const stack = ['#ab4433', '#346382', '#c48538', '#396450', '#879390'];
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 4; j++)
        for (let n = 0; n < 2 + ((i + j) % 2); n++)
          k.box(
            paint(stack[(i * 3 + j + n) % stack.length]),
            i * 6.3 - 11,
            h + n * 2.52,
            (j - 1.5) * 2.54,
            6.12,
            2.48,
            2.45,
          );
    k.box(white, wheelhouse, h, 0, 8.23, 7.56, 10.4);
  }
  const base = h + (cargo ? 7.56 : 0);
  for (let i = 0; i < decks; i++) {
    const y = base + i * 2.29,
      b = ferry ? beam * 1.58 : beam * 1.46,
      len = cargo ? 8.64 : ferry ? long * 0.73 : long * 0.49;
    k.box(ferry && i === 0 ? green : white, wheelhouse, y, 0, len, 2.28, b);
    for (const s of [-1, 1]) {
      k.box(black, wheelhouse, y + 0.73, s * (b / 2), len - 0.33, 1.24, 0.13);
      const count = Math.floor(len / 1.06);
      for (let q = 0; q <= count; q++)
        k.box(
          i ? white : side,
          wheelhouse + (q / count - 0.5) * (len - 0.33),
          y + 0.73,
          s * (b / 2 + 0.06),
          0.094,
          1.24,
          0.079,
        );
      k.box(black, wheelhouse + (s * len) / 2, y + 0.78, 0, 0.19, 1.15, b - 0.56);
      if (ferry) {
        for (let j = -8; j <= 8; j++) k.box(white, j * 1.28, y, s * (beam - 0.24), 0.048, 0.76, 0.052);
        k.box(white, 0, y + 0.72, s * (beam - 0.24), 20.56, 0.064, 0.08);
      }
    }
    k.box(white, wheelhouse, y + 2.26, 0, len + 1, 0.14, beam * 1.93);
  }
  const top = base + decks * 2.29;
  k.box(side, wheelhouse, top, 0, 2.27, 2.31, 1.79);
  k.box(black, wheelhouse, top + 2.08, 0, 2.32, 0.41, 1.85);
  k.box(white, wheelhouse + 3, top, 0, 0.089, 3.14, 0.089);
  k.box({ mat: 'neon', c: hex('#fff0c8'), a: [0, 0, 8, 0] }, wheelhouse + 3, top + 3.14, 0, 0.23, 0.23, 0.23);
}

/** Hills behind Lung Fu Shan and suburbs either side, so no view ever runs out of world. */
function horizonLand(k: GeometryBuilder) {
  const n = createNoise2D(rng(552));
  const midX = (BOUNDS.minX + BOUNDS.maxX) / 2;
  const height = (x: number, z: number) => {
    const edge = terrainY(
      Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, x)),
      Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, z)),
    );
    const out = Math.max(BOUNDS.minX - x, x - BOUNDS.maxX, z - BOUNDS.maxZ, 0);
    const rise = Math.min(1, out / 420);
    const south = Math.max(0, Math.min(1, (z - 80) / 500));
    // coarse cells overlap the playable ground, so they dive under it the further in they reach
    const within = Math.max(0, Math.min(x - BOUNDS.minX, BOUNDS.maxX - x, BOUNDS.maxZ - z));
    return (
      edge -
      0.6 -
      Math.min(24, within * 0.4) +
      rise * south * (190 + 130 * n(x * 0.0016, z * 0.0016) + 34 * n(x * 0.008, z * 0.008))
    );
  };
  const g = new Geo();
  const [nx, nz, S] = [62, 40, 52];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const [x, z] = [midX + (i - nx / 2) * S, -342 + j * S * 0.82];
      const y = height(x, z);
      const [dx, dz] = [height(x + 8, z) - y, height(x, z + 8) - y];
      const l = Math.hypot(dx, 8, dz);
      g.vert(x, y, z, -dx / l, 8 / l, -dz / l, 0, 0, [1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]);
      const inside = x + S / 2 > BOUNDS.minX + S && x + S / 2 < BOUNDS.maxX - S && z + S < BOUNDS.maxZ - S;
      if (i < nx && j < nz && !inside) {
        const o = j * (nx + 1) + i;
        g.idx.push(o, o + nx + 1, o + 1, o + 1, o + nx + 1, o + nx + 2);
      }
    }
  const r = rng(31);
  const walls = ['#cdbfa8', '#bcc7bd', '#d3b29c', '#d9d4c6', '#a8b6b3'].map((c) => hex(c));
  for (let i = 0; i < 210; i++) {
    const side = r.pick([-1, 1]);
    const [x, z] = [
      side < 0 ? BOUNDS.minX - r.range(15, 730) : BOUNDS.maxX + r.range(15, 730),
      r.range(side < 0 ? 10 : -330, side < 0 ? 220 : 60),
    ];
    const tall = r.range(35, 120);
    k.box(
      fac(r.pick(walls), r(), 0.5, 0, 3.2, 3.1, 1.8, 1.5),
      x,
      height(x, z) - 4,
      z,
      r.range(18, 34),
      tall,
      r.range(18, 28),
      'b',
    );
  }
  return g.build();
}

export class Harbour {
  readonly group = new Group();
  private readonly boats: { mesh: Group; z: number; speed: number; phase: number }[] = [];

  constructor(
    mats: Record<string, Material>,
    noise: Texture,
    lite: { packingStrategy: GeometryPackingStrategy; water: (sky: Texture, plane: typeof PLANE) => Material } | null,
  ) {
    const sky = skylineTexture();
    const water = new Mesh(
      new PlaneGeometry(5400, 2900, 1, 1).rotateX(-Math.PI / 2),
      lite ? lite.water(sky, PLANE) : waterMaterial(noise, sky),
    );
    const how = { cast: () => false, ...(lite ? { packingStrategy: lite.packingStrategy } : {}) };
    water.position.set(0, SEA_Y, BOUNDS.minZ - 1300 + 200);
    water.receiveShadow = false;
    const far = new Mesh(new PlaneGeometry(SPAN, TALL), farSkyline(sky));
    far.position.set(0, TALL / 2 - 2, FAR_Z);
    const east = new Mesh(new PlaneGeometry(SPAN * 0.6, TALL * 0.8), far.material);
    east.position.set(1650, TALL * 0.4 - 2, -700);
    east.rotation.y = -Math.PI / 2.3;
    const builder = new GeometryBuilder(0);
    const land = new Mesh(horizonLand(builder), mats['terrain']);
    this.group.add(water, far, east, land, builder.finish(mats, how));
    const fleet: [number, string, number, number, number][] = [
      [30, '#1c5f4a', 2, -560, 5],
      [30, '#1c5f4a', 2, -530, -4.4],
      [64, '#7a2f24', 1, -760, 2.6],
      [18, '#b8862b', 1, -545, -3],
    ];
    for (const [i, [long, color, decks, z, speed]] of fleet.entries()) {
      const bk = new GeometryBuilder(0);
      boat(bk, long, color, decks);
      const mesh = bk.finish(mats, how);
      this.boats.push({ mesh, z, speed, phase: i * 230 });
      this.group.add(mesh);
    }
    this.group.traverse((o) => {
      if (o instanceof Mesh && o.geometry.attributes['position'] instanceof BufferAttribute)
        o.geometry.computeBoundingSphere();
    });
  }

  update(t: number, storm: number) {
    for (const b of this.boats) {
      const x = ((((b.phase + t * b.speed + 900) % 1800) + 1800) % 1800) - 900;
      const swell = 0.25 + storm * 1.3;
      b.mesh.position.set(x, SEA_Y + Math.sin(t * 0.9 + b.phase) * swell * 0.6, b.z);
      b.mesh.rotation.set(
        Math.sin(t * 0.7 + b.phase) * 0.05 * swell,
        b.speed < 0 ? Math.PI : 0,
        Math.sin(t * 0.8 + b.phase * 2) * 0.05 * swell,
      );
    }
  }
}
