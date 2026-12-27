/** A cigarette in the right hand of whoever is smoking: the paper, its glowing end and smoke that the wind takes. */
import {
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  type Camera,
  PlaneGeometry,
  Vector3,
} from 'three/webgpu';

import { U } from '../../core/rendering/shared-uniforms';
import { SMOKERS, type Walk } from '../navigation/crowd';
import { soft } from './blast';

const PUFFS = 6;
/** Beyond this, in metres, a cigarette is smaller than a pixel. */
const SEEN = 45;

export class Cigarettes {
  private readonly fade = new InstancedBufferAttribute(new Float32Array(SMOKERS * (PUFFS + 2)), 1);
  readonly mesh: InstancedMesh;
  private readonly m = new Matrix4();
  private readonly at = new Vector3();
  private readonly p = new Vector3();
  private readonly size = new Vector3();
  private readonly colour = new Color();

  constructor() {
    const geometry = new PlaneGeometry(1, 1);
    geometry.setAttribute('fade', this.fade);
    this.mesh = new InstancedMesh(geometry, soft(), this.fade.count);
    this.mesh.setColorAt(0, this.colour);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  draw(walks: readonly Walk[], camera: Camera) {
    let n = 0;
    const put = (wide: number, high: number, r: number, g: number, b: number, solid: number) => {
      this.mesh.setMatrixAt(n, this.m.compose(this.p, camera.quaternion, this.size.set(wide, high, 1)));
      this.mesh.setColorAt(n, this.colour.setRGB(r, g, b));
      this.fade.setX(n++, solid);
    };
    const [t, night] = [U.t.value, U.night.value];
    const day = 1 - night * 0.8;
    for (const { smoke, person } of walks) {
      if (smoke === undefined || n >= this.fade.count) continue;
      const { root } = person;
      if (!person.mesh.visible || root.position.distanceTo(camera.position) > SEEN) continue;
      person.grasp('R', this.at);
      this.at.y += 0.05;
      this.at.x += Math.sin(root.rotation.y) * 0.08;
      this.at.z += Math.cos(root.rotation.y) * 0.08;
      this.p.copy(this.at);
      put(0.11, 0.028, day, day, day * 0.95, 1);
      this.p.x += Math.sin(root.rotation.y) * 0.05;
      this.p.z += Math.cos(root.rotation.y) * 0.05;
      // it burns brighter while they draw on it
      const heat = 1 + night * (1.5 + person.drag * 3);
      put(0.035 + night * 0.02, 0.035 + night * 0.02, heat, heat * 0.28, 0.03, 1);
      const tip = this.at.copy(this.p);
      for (let i = 0; i < PUFFS; i++) {
        const age = (t / 2.6 + i / PUFFS) % 1;
        const drift = age * age * (0.25 + U.gust.value * 1.8);
        this.p.set(tip.x + U.wind.value.x * drift, tip.y + age * 0.75, tip.z + U.wind.value.y * drift);
        const wide = 0.05 + age * 0.28;
        put(wide, wide, 0.5 * day, 0.52 * day, 0.55 * day, (1 - age) * 0.4);
      }
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.fade.needsUpdate = true;
  }
}
