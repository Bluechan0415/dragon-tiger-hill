/** The colour grade of the phone renderer, written into the end of every material. */
import { dot, Fn, mix, type Nd, oneMinus, output, saturate, screenUV, sqrt, vec3, vec4 } from 'three/tsl';
import { type Material, Mesh, type Object3D } from 'three/webgpu';

import { U } from './shared-uniforms';
import { trip } from './trip';

const LUMA = vec3(0.299, 0.587, 0.114);

/** Exposure, filmic curve, saturation, vignette and the sRGB curve, all without a second pass over the screen. */
export const grade = Fn(([linear]: [Nd]) => {
  const x = linear.mul(U.exposure).mul(0.7).toVar();
  const film = saturate(x.mul(x.mul(2.51).add(0.03)).div(x.mul(x.mul(2.43).add(0.59)).add(0.14))).toVar();
  const a = sqrt(film).toVar();
  const b = sqrt(a).toVar();
  const srgb = a.mul(0.662).add(b.mul(0.684)).sub(sqrt(b).mul(0.3235)).sub(film.mul(0.0225)).toVar();
  const luma = dot(srgb, LUMA);
  const toned = srgb.add(mix(vec3(-0.008, 0.008, 0.016), vec3(0.016, 0.006, -0.012), luma));
  const d = screenUV.sub(0.5).toVar();
  const edge = dot(d, d).mul(2);
  const out = mix(vec3(luma), toned, mix(0.96, 0.84, U.storm)).mul(oneMinus(edge.mul(mix(0.3, 0.5, U.storm))));
  return trip(saturate(out.add(vec3(0.5, 0.04, 0.02).mul(U.hurt).mul(edge))), edge);
});

/** Grades a material that was written for the desktop chain, such as the rain or the skyline. */
export function gradeAll(root: Object3D) {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const list: Material[] = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of list) {
      if ('fragmentNode' in m && m.fragmentNode) continue;
      if ('outputNode' in m && !m.outputNode) m.outputNode = vec4(grade(output.rgb), output.a);
    }
  });
}
