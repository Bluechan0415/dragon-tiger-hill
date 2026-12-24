/** Keeps headlights, muzzle flashes and the light on your face from burning out whatever is right in front of them. */
import { max, type Nd, normalView, saturate } from 'three/tsl';
import { PointLight, PointLightNode, SpotLight, SpotLightNode } from 'three/webgpu';

/** The most light a lamp puts on a surface, however close it is. A lamp half this strong loses a third. */
const MOST = 8;

/** Light grows without limit towards its source, and there is no eye here to adapt, so it levels off instead. */
function soft(data: object) {
  const color: Nd = Reflect.get(data, 'lightColor');
  const toward: Nd = Reflect.get(data, 'lightDirection');
  const strength = max(color.r, color.g, color.b).mul(saturate(normalView.dot(toward)));
  return { lightColor: color.div(strength.div(MOST).add(1)) };
}
class SoftSpot extends SpotLightNode {
  override setupDirect(...[builder]: Parameters<SpotLightNode['setupDirect']>) {
    const data = super.setupDirect(builder);
    return data && Object.assign(data, soft(data));
  }
}
class SoftPoint extends PointLightNode {
  override setupDirect(...[builder]: Parameters<PointLightNode['setupDirect']>) {
    const data = super.setupDirect(builder);
    return data && Object.assign(data, soft(data));
  }
}
/** Has to run before the first frame is drawn. */
export function softenLamps() {
  SpotLight.registerNode(SoftSpot);
  PointLight.registerNode(SoftPoint);
}
