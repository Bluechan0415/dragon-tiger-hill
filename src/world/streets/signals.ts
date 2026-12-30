import { CylinderGeometry, Matrix4 } from 'three/webgpu';

import type { GeometryBuilder } from '../../core/geometry/geometry-builder';
import { move, paint, PLASTER } from '../buildings/arch';
import { roundPost, solid } from '../colliders';
const poleGrey = paint('#7a8084', 0.48, 0.45);
const signalBlack = paint('#1e2226', 0.55, 0.35);
const redLens = paint('#4a1a17', 0.3, 0.05);
const amberLens = paint('#54400f', 0.3, 0.05);
const greenLens = paint('#28a745', 0.3, 0.05, 0.6);
const redMan = paint('#d93025', 0.3, 0.05, 1.8);
const greenMan = paint('#173f20', 0.3, 0.05);
const bollardYellow = paint('#e4a821', 0.4, 0.1, 0.35);
/** Real-world HK traffic signal pole with 3-aspect vehicle head, pedestrian man box & push-button. */
export function trafficSignal(
  k: GeometryBuilder,
  x: number,
  y: number,
  z: number,
  yaw: number,
  lights: 'cars' | 'people',
) {
  k.at(x, y, z, yaw, () => {
    k.add(poleGrey, new CylinderGeometry(0.065, 0.075, 4.1, 10), move(0, 2.05, 0));
    k.add(PLASTER, new CylinderGeometry(0.078, 0.078, 0.38, 10), move(0, 1.2, 0));
    roundPost(k, 0, 0, 0, 0.09, 4.1, true);
    if (lights === 'people') {
      k.box(signalBlack, 0.19, 2.15, 0.02, 0.22, 0.52, 0.22, 'tb');
      k.box(redMan, 0.31, 2.45, 0.02, 0.02, 0.14, 0.14, 'tb');
      k.box(greenMan, 0.31, 2.24, 0.02, 0.02, 0.14, 0.14, 'tb');
      k.box(bollardYellow, 0.11, 1.05, 0.0, 0.1, 0.26, 0.14, 'tb');
      return;
    }
    // 3-aspect black traffic head
    k.box(signalBlack, 0, 3.15, 0.14, 0.32, 0.92, 0.2, 'tb');
    solid(k, 0, 3.15, 0.14, 0.32, 0.92, 0.2);
    k.add(
      redLens,
      new CylinderGeometry(0.1, 0.1, 0.04, 10),
      new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 3.86, 0.25),
    );
    k.add(
      amberLens,
      new CylinderGeometry(0.1, 0.1, 0.04, 10),
      new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 3.61, 0.25),
    );
    k.add(
      greenLens,
      new CylinderGeometry(0.1, 0.1, 0.04, 10),
      new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 3.36, 0.25),
    );
  });
}
