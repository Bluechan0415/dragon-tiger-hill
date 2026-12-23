/** Geometry batching: everything static is written into per-chunk, per-material buffers. */
import type { Material } from 'three/webgpu';
import { BufferAttribute, BufferGeometry, Color, Group, Matrix4, Mesh, Vector3 } from 'three/webgpu';

export type V3 = [number, number, number];
export type RGB = [number, number, number];
export type V4 = [number, number, number, number];
const tmpColor = new Color();
export const hex = (h: number | string): RGB => {
  tmpColor.set(h);
  return [tmpColor.r, tmpColor.g, tmpColor.b];
};
const WHITE: RGB = [1, 1, 1],
  ZERO: V4 = [0, 0, 0, 0];

const floats = (a: number[], size: number) => new BufferAttribute(new Float32Array(a), size);

export class Geo {
  p: number[] = [];
  n: number[] = [];
  t: number[] = [];
  c: number[] = [];
  a: number[] = [];
  d: number[] = [];
  idx: number[] = [];
  get count() {
    return this.p.length / 3;
  }
  vert(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
    c: RGB,
    a: V4,
    d: V4,
  ) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.t.push(u, v);
    this.c.push(c[0], c[1], c[2]);
    this.a.push(a[0], a[1], a[2], a[3]);
    this.d.push(d[0], d[1], d[2], d[3]);
    return this.p.length / 3 - 1;
  }
  build() {
    const g = new BufferGeometry(),
      f = floats;
    g.setAttribute('position', f(this.p, 3));
    g.setAttribute('normal', f(this.n, 3));
    g.setAttribute('uv', f(this.t, 2));
    g.setAttribute('color', f(this.c, 3));
    g.setAttribute('aux', f(this.a, 4));
    g.setAttribute('dim', f(this.d, 4));
    g.setIndex(new BufferAttribute(this.count > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    return g;
  }
}

export interface Style {
  mat: string;
  c?: RGB;
  a?: V4;
  d?: V4;
  uvScale?: number;
}

const tmpV = new Vector3(),
  tmpN = new Vector3(),
  tmpM = new Matrix4(),
  tmpT = new Matrix4();

/** A pen with a transform stack that draws into chunked batches. */
export class Kit {
  private readonly geos = new Map<string, Geo>();
  private readonly stack: Matrix4[] = [new Matrix4()];
  constructor(private readonly chunk = 130) {}
  get m() {
    return this.stack[this.stack.length - 1];
  }
  at(x: number, y: number, z: number, ry: number, fn: () => void, scale = 1) {
    const m = new Matrix4().makeRotationY(ry).setPosition(x, y, z);
    if (scale !== 1) m.scale(tmpV.set(scale, scale, scale));
    this.stack.push(new Matrix4().multiplyMatrices(this.m, m));
    fn();
    this.stack.pop();
  }
  geo(mat: string, wx: number, wz: number) {
    const k = this.chunk ? `${mat}|${Math.floor(wx / this.chunk)}|${Math.floor(wz / this.chunk)}` : mat;
    let g = this.geos.get(k);
    if (!g) this.geos.set(k, (g = new Geo()));
    return g;
  }
  world(x: number, y: number, z: number): V3 {
    tmpV.set(x, y, z).applyMatrix4(this.m);
    return [tmpV.x, tmpV.y, tmpV.z];
  }

  /** Quad a→b→c→d (counter-clockwise from the front); uv spans [u0,v0]–[u1,v1]. */
  quad(s: Style, a: V3, b: V3, c: V3, d: V3, uv: V4 = [0, 0, 1, 1], normals?: V3[]) {
    const P = [a, b, c, d].map((q) => this.world(...q));
    const e = P[0],
      f = P[1],
      h = P[3];
    tmpN
      .set(
        (f[1] - e[1]) * (h[2] - e[2]) - (f[2] - e[2]) * (h[1] - e[1]),
        (f[2] - e[2]) * (h[0] - e[0]) - (f[0] - e[0]) * (h[2] - e[2]),
        (f[0] - e[0]) * (h[1] - e[1]) - (f[1] - e[1]) * (h[0] - e[0]),
      )
      .normalize();
    const g = this.geo(s.mat, (P[0][0] + P[2][0]) / 2, (P[0][2] + P[2][2]) / 2),
      o = g.count;
    const U = [
      [uv[0], uv[1]],
      [uv[2], uv[1]],
      [uv[2], uv[3]],
      [uv[0], uv[3]],
    ];
    for (let i = 0; i < 4; i++) {
      const N = normals ? normals[i] : ([tmpN.x, tmpN.y, tmpN.z] as V3);
      g.vert(P[i][0], P[i][1], P[i][2], N[0], N[1], N[2], U[i][0], U[i][1], s.c ?? WHITE, s.a ?? ZERO, s.d ?? ZERO);
    }
    g.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  /** Box centred on x/z, sitting on y. UVs are in metres so materials tile physically. `skip`: any of 'tbnsew'. */
  box(s: Style, x: number, y: number, z: number, sx: number, sy: number, sz: number, skip = '', v0 = 0) {
    const a = x - sx / 2,
      b = x + sx / 2,
      c = z - sz / 2,
      d = z + sz / 2,
      t = y + sy,
      k = s.uvScale ?? 1;
    const has = (f: string) => !skip.includes(f);
    if (has('s')) this.quad(s, [a, y, d], [b, y, d], [b, t, d], [a, t, d], [0, v0 * k, sx * k, (v0 + sy) * k]);
    if (has('n')) this.quad(s, [b, y, c], [a, y, c], [a, t, c], [b, t, c], [0, v0 * k, sx * k, (v0 + sy) * k]);
    if (has('e')) this.quad(s, [b, y, d], [b, y, c], [b, t, c], [b, t, d], [0, v0 * k, sz * k, (v0 + sy) * k]);
    if (has('w')) this.quad(s, [a, y, c], [a, y, d], [a, t, d], [a, t, c], [0, v0 * k, sz * k, (v0 + sy) * k]);
    if (has('t')) this.quad(s, [a, t, d], [b, t, d], [b, t, c], [a, t, c], [0, 0, sx * k, sz * k]);
    if (has('b')) this.quad(s, [a, y, c], [b, y, c], [b, y, d], [a, y, d], [0, 0, sx * k, sz * k]);
  }
  /** Any three.js geometry, transformed by the stack (plus an optional local matrix). */
  add(
    s: Style,
    geom: BufferGeometry,
    local?: Matrix4,
    uv?: (x: number, y: number, z: number, u: number, v: number) => [number, number],
  ) {
    tmpM.copy(this.m);
    if (local) tmpM.multiply(local);
    const e = tmpM.elements,
      g = this.geo(s.mat, e[12], e[14]),
      o = g.count,
      p = geom.attributes.position,
      n = geom.attributes.normal,
      t = geom.attributes.uv,
      col = geom.attributes.color;
    const nm = tmpT.copy(tmpM).invert().transpose();
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i),
        ly = p.getY(i),
        lz = p.getZ(i);
      tmpV.set(lx, ly, lz).applyMatrix4(tmpM);
      tmpN.set(n.getX(i), n.getY(i), n.getZ(i)).transformDirection(nm);
      const uu = t ? t.getX(i) : 0,
        vv = t ? t.getY(i) : 0,
        U = uv ? uv(lx, ly, lz, uu, vv) : [uu, vv];
      g.vert(
        tmpV.x,
        tmpV.y,
        tmpV.z,
        tmpN.x,
        tmpN.y,
        tmpN.z,
        U[0],
        U[1],
        col ? [col.getX(i), col.getY(i), col.getZ(i)] : (s.c ?? WHITE),
        s.a ?? ZERO,
        s.d ?? ZERO,
      );
    }
    if (geom.index) for (let i = 0; i < geom.index.count; i++) g.idx.push(o + geom.index.getX(i));
    else for (let i = 0; i < p.count; i++) g.idx.push(o + i);
  }
  finish(
    materials: Record<string, Material>,
    opts: { cast?: (m: string) => boolean; receive?: (m: string) => boolean } = {},
  ) {
    const grp = new Group();
    for (const [k, g] of this.geos) {
      if (!g.count) continue;
      const mat = k.split('|')[0];
      if (!materials[mat]) throw new Error('No material ' + mat);
      const mesh = new Mesh(g.build(), materials[mat]);
      mesh.name = k;
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = opts.cast ? opts.cast(mat) : true;
      mesh.receiveShadow = opts.receive ? opts.receive(mat) : true;
      grp.add(mesh);
    }
    this.geos.clear();
    return grp;
  }
}
