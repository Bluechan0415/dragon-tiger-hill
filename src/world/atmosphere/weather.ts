import {
  attribute,
  cameraPosition,
  cos,
  cross,
  float,
  floor,
  Fn,
  fract,
  hash,
  instanceIndex,
  type Nd,
  normalize,
  oneMinus,
  positionGeometry,
  sin,
  smoothstep,
  step,
  texture,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
/** The typhoon itself: rain sheets, splashes, wind-blown debris and lightning, all simulated in the vertex stage. */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  LineBasicNodeMaterial,
  LineSegments,
  Matrix4,
  MeshBasicNodeMaterial,
  PlaneGeometry,
} from 'three/webgpu';

import { U } from '../../core/rendering/shared-uniforms';
import { damp } from '../../logic/math';
import { HEADROOM } from '../../logic/shelter';
import { BOUNDS, SIZE } from '../layout';
import { exposed, heightTex } from './lightmap';

const id = float(instanceIndex);
const rnd = (k: number) => hash(id.mul(3.17).add(k * 71.3));
const identity = new Matrix4();

function swarm(count: number, geometry: BufferGeometry, material: MeshBasicNodeMaterial) {
  const mesh = new InstancedMesh(geometry, material, count);
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, identity);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  return mesh;
}
/** Wraps a drifting point into a box that follows the camera. */
const wrap = Fn(([p, size]: [Nd, Nd]) => fract(p.div(size)).sub(0.5).mul(size));

function rain(count: number) {
  const box = vec3(44, 26, 44);
  const fall = vec3(U.wind.x.mul(U.gust.mul(15)), -25, U.wind.y.mul(U.gust.mul(15)));
  const start = vec3(rnd(1), rnd(2), rnd(3)).mul(box);
  const p = wrap(start.add(fall.mul(U.t).mul(rnd(4).mul(0.25).add(0.9))).sub(cameraPosition), box);
  const dir = normalize(fall);
  const side = normalize(cross(dir, normalize(p)));
  const long = positionGeometry.y.mul(rnd(5).mul(0.5).add(0.55));
  const m = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  });
  const at = cameraPosition.add(p);
  const visible = step(rnd(6), U.storm.mul(1.25)).mul(exposed(at.xz, at.y));
  const tint = U.horizon
    .mul(0.75)
    .add(vec3(0.16, 0.18, 0.22))
    .add(vec3(1, 1, 1).mul(U.flash));
  return swarm(
    count,
    new PlaneGeometry(0.016, 1),
    Object.assign(m, {
      positionNode: at.add(dir.mul(long)).add(side.mul(positionGeometry.x)),
      colorNode: tint,
      opacityNode: visible
        .mul(0.3)
        .mul(smoothstep(0.5, 0.1, uv().y.sub(0.5).abs()))
        .mul(smoothstep(1.2, 4, p.length())),
      fog: false,
    }),
  );
}

function splashes(count: number) {
  const beat = U.t.mul(2.6).add(rnd(9).mul(7));
  const n = floor(beat);
  const age = fract(beat);
  const spot = vec2(hash(id.mul(7.1).add(n.mul(13.7))), hash(id.mul(5.3).add(n.mul(29.1))))
    .sub(0.5)
    .mul(26);
  const xz = cameraPosition.xz.add(spot);
  const ground = texture(heightTex, vec2(xz.x.sub(BOUNDS.minX).div(SIZE.x), xz.y.sub(BOUNDS.minZ).div(SIZE.z))).level(
    0,
  ).r;
  const size = age.mul(0.16).add(0.03);
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  const r = uv().sub(0.5).length().mul(2);
  const ring = smoothstep(0.55, 0.8, r).mul(smoothstep(1, 0.86, r));
  const visible = step(rnd(8), U.storm.mul(1.2)).mul(exposed(xz, ground.add(HEADROOM)));
  return swarm(
    count,
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    Object.assign(m, {
      positionNode: vec3(xz.x, ground.add(0.355), xz.y).add(positionGeometry.mul(size)),
      colorNode: U.horizon.add(vec3(0.24, 0.26, 0.3)),
      opacityNode: ring.mul(oneMinus(age)).mul(0.5).mul(visible),
    }),
  );
}

function debris(count: number) {
  const box = vec3(60, 16, 60);
  const start = vec3(rnd(11), rnd(12), rnd(13)).mul(box);
  const speed = U.gust.mul(rnd(14).mul(9).add(6));
  const p = wrap(
    start.add(vec3(U.wind.x.mul(speed), rnd(15).sub(0.55).mul(1.4), U.wind.y.mul(speed)).mul(U.t)).sub(cameraPosition),
    box,
  );
  const spin = U.t.mul(rnd(16).mul(6).add(2)).add(rnd(17).mul(6.28));
  const g = positionGeometry;
  const flat = vec3(
    g.x.mul(cos(spin)),
    g.y.mul(sin(spin.mul(0.7))),
    g.y.mul(cos(spin.mul(0.7))).add(g.x.mul(sin(spin))),
  );
  const at = cameraPosition.add(p);
  const leaf = step(rnd(18), 0.7);
  const m = new MeshBasicNodeMaterial({ side: DoubleSide });
  const green = vec3(0.09, 0.13, 0.05);
  return swarm(
    count,
    new PlaneGeometry(0.16, 0.1),
    Object.assign(m, {
      positionNode: at
        .add(vec3(0, sin(spin).mul(0.4), 0))
        .add(flat.mul(step(rnd(19), U.gust.mul(1.1).sub(0.12))).mul(exposed(at.xz, at.y))),
      colorNode: green
        .mul(leaf)
        .add(vec3(0.5, 0.48, 0.42).mul(oneMinus(leaf)))
        .mul(U.horizon.add(0.15)),
    }),
  );
}

export class Weather {
  readonly group = new Group();
  /** Fires with a 0–1 loudness when thunder should be heard. */
  onThunder: (power: number) => void = () => undefined;
  private readonly bolt: LineSegments<BufferGeometry, LineBasicNodeMaterial>;
  private readonly verts = new Float32Array(3 * 2 * 90);
  private next = 6;
  private life = 0;
  private windAngle = 0.4;

  constructor(quality: { rain: number; splash: number; debris: number }) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.verts, 3));
    const m = Object.assign(new LineBasicNodeMaterial({ fog: false, transparent: true, blending: AdditiveBlending }), {
      colorNode: vec3(5, 6, 9).mul(U.flash).mul(attribute('position', 'vec3').y.mul(0).add(1)),
    });
    this.bolt = new LineSegments(g, m);
    this.bolt.frustumCulled = false;
    this.bolt.visible = false;
    this.group.add(rain(quality.rain), splashes(quality.splash), debris(quality.debris), this.bolt);
  }

  update(dt: number, storm: number, t: number, eye: { x: number; z: number }) {
    U.storm.value = storm;
    U.wet.value = damp(U.wet.value, Math.min(1, storm * 1.6), storm > 0.1 ? 0.35 : 0.06, dt);
    const gustiness = 0.12 + storm * (0.75 + 0.3 * Math.sin(t * 0.37) + 0.22 * Math.sin(t * 1.13 + 2));
    U.gust.value = damp(U.gust.value, gustiness, 1.4, dt);
    this.windAngle += dt * 0.01 * (1 + storm);
    U.wind.value.set(Math.cos(this.windAngle), Math.sin(this.windAngle));
    for (const [i, need] of [0.1, 0.1, 0.35].entries()) this.group.children[i].visible = storm > need;
    this.life -= dt;
    U.flash.value = this.life > 0 ? Math.max(0, Math.sin(this.life * 38)) * this.life * 2.4 : 0;
    this.bolt.visible = this.life > 0.05;
    if (storm > 0.55) this.next -= dt * storm;
    if (this.next < 0) this.strike(eye, storm);
  }

  private strike(eye: { x: number; z: number }, storm: number) {
    this.next = 5 + Math.random() * 12;
    this.life = 0.42;
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
    const far = 500 + Math.random() * 600;
    let [x, y, z] = [eye.x + Math.cos(a) * far, 620, eye.z + Math.sin(a) * far];
    let n = 0;
    const seg = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
      if (n + 6 <= this.verts.length) this.verts.set([ax, ay, az, bx, by, bz], n);
      n += 6;
    };
    while (y > 0 && n < this.verts.length) {
      const [nx, ny, nz] = [
        x + (Math.random() - 0.5) * 46,
        y - 16 - Math.random() * 18,
        z + (Math.random() - 0.5) * 46,
      ];
      seg(x, y, z, nx, ny, nz);
      if (Math.random() < 0.3)
        seg(nx, ny, nz, nx + (Math.random() - 0.5) * 120, ny - 50, nz + (Math.random() - 0.5) * 60);
      [x, y, z] = [nx, ny, nz];
    }
    this.verts.fill(0, n);
    this.bolt.geometry.attributes['position'].needsUpdate = true;
    this.onThunder(storm * (1.2 - far / 1400));
  }
}
