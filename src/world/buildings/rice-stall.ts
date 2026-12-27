/** The street-side kitchen beside Fairwood. Local +Z points across the counter to the customer. */
import {
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  type Material,
} from 'three/webgpu';

import { GeometryBuilder, hex, type Style } from '../../core/geometry/geometry-builder';
import { canvas } from '../../core/rendering/textures';
import type { Business } from '../../systems/economy/businesses';

const paint = (c: string, glow = 0): Style => ({ mat: 'body', c: hex(c), a: [0.65, 0, glow, 0] });
const red = paint('#a32e20');
const wood = paint('#562b20');
const gold = paint('#ffc35b', 0.2);
const cream = paint('#fff0cf', 0.2);
const iron = paint('#282225');
const clay = paint('#e58a47', 0.15);

function kitchen(k: GeometryBuilder) {
  // Red enamel, timber slats and a stainless worktop.
  k.box(wood, 0, -0.32, -0.36, 2.44, 1.27, 1.22);
  k.box(red, 0, 0.1, 0.26, 2.34, 0.78, 0.04);
  for (let i = -7; i <= 7; i++) k.box(wood, i * 0.15, 0.1, 0.28, 0.024, 0.78, 0.02);
  for (const y of [0.1, 0.85]) k.box(gold, 0, y, 0.29, 2.4, 0.035, 0.03);
  k.box(paint('#c4b9a6'), 0, 0.95, -0.3, 2.52, 0.05, 1.34);
  k.box(wood, 0, 1, -0.9, 2.44, 1.3, 0.14);
  k.box(paint('#f4ae63', 0.36), 0, 1, -0.82, 2.28, 1.3, 0.02);
  k.box(wood, 0, 1.57, -0.67, 2.36, 0.045, 0.32);
  for (const x of [-1.17, 1.17]) k.box(red, x, 1, 0.19, 0.09, 1.3, 0.09);
  k.box(wood, 0, 2.3, -0.25, 2.6, 0.7, 1.6);
  k.box(red, 0, 3, -0.25, 2.72, 0.08, 1.7);
  for (let i = -7; i <= 7; i++) k.box(i % 2 ? red : cream, i * 0.18, 2.14, 0.52, 0.18, 0.18, 0.09);
  const drum = (style: Style, x: number, y: number, z: number, top: number, foot: number, height: number) =>
    k.add(style, new CylinderGeometry(top, foot, height, 12), new Matrix4().makeTranslation(x, y + height / 2, z));
  // Clay pots on black trivets, with glazed lids and handles.
  for (const x of [-0.81, -0.27, 0.27, 0.81]) {
    drum(iron, x, 1, 0, 0.18, 0.2, 0.075);
    drum(clay, x, 1.075, 0, 0.17, 0.12, 0.14);
    drum(wood, x, 1.215, 0, 0.18, 0.18, 0.025);
    drum(clay, x, 1.24, 0, 0.055, 0.17, 0.055);
    drum(wood, x, 1.295, 0, 0.04, 0.028, 0.035);
    k.box(clay, x, 1.18, 0, 0.44, 0.035, 0.065);
    for (let n = 0; n < 3; n++) drum(cream, x, 1.615 + n * 0.04, -0.67, 0.12, 0.075, 0.07);
  }
  for (const x of [-0.92, 0.92]) {
    drum(iron, x, 2.01, 0.12, 0.02, 0.02, 0.29);
    drum(red, x, 1.93, 0.12, 0.05, 0.15, 0.12);
    drum(paint('#ffbe58', 1.5), x, 1.84, 0.12, 0.085, 0.06, 0.09);
  }
}

export function riceStall({ x, y, z, ry, zh, en }: Business, body: Material) {
  const k = new GeometryBuilder(0);
  kitchen(k);
  const group = new Group();
  group.add(new Mesh(k.geo('body', 0, 0).build(), body));
  const plate = canvas(1024, 256, (g, w, h) => {
    g.fillStyle = '#992312';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffca67';
    g.lineWidth = 6;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 136px "Chiron Hei HK"';
    g.fillStyle = '#fff4d4';
    g.fillText(zh, w / 2, 97, w - 52);
    g.fillStyle = '#ffce74';
    g.font = '700 60px "Barlow Semi Condensed"';
    g.fillText(en, w / 2, 202, w - 52);
  });
  plate.flipY = true;
  const sign = new Mesh(new PlaneGeometry(2.56, 0.64), new MeshBasicNodeMaterial({ map: plate }));
  sign.position.set(0, 2.66, 0.56);
  group.add(sign);
  group.position.set(x, y, z);
  group.rotation.y = ry;
  return group;
}
