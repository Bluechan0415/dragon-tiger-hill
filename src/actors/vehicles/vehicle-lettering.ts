/** One texture and one draw for registrations, fleet numbers and route boards. */
import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  type Group,
  Mesh,
  MeshBasicNodeMaterial,
  Vector3,
} from 'three/webgpu';

import { canvas } from '../../core/rendering/textures';
import { PLATE_COUNT, registration } from './registration';
import type { Vehicle } from './vehicle';
import type { Kind } from './vehicle-model-factory';

/** Pixels along each side of the atlas. The top holds the plates, and the signs share two rows at the bottom. */
const SIZE = 1024;
type Cell = readonly [x: number, y: number, w: number, h: number];
interface Sign {
  text: string;
  ink: string;
  ground: string;
}
const SIGNS = {
  taxiRoof: { text: 'TAXI', ink: '#a21610', ground: '#fffae3' },
  taxiDoor: { text: '的士 TAXI', ink: '#ffffff', ground: '#b81a12' },
  police: { text: '警察 POLICE', ink: '#163083', ground: '#ffffff' },
  minibus: { text: '公共小型巴士 19 座位', ink: '#ffffff', ground: '#177145' },
  kennedyTown: { text: '堅尼地城', ink: '#ffdd8b', ground: '#14130f' },
  sheungWan: { text: '上環', ink: '#ffdd8b', ground: '#14130f' },
  saiYingPun: { text: '西營盤', ink: '#ffbd4c', ground: '#14130f' },
  university: { text: '香港大學', ink: '#ffbd4c', ground: '#14130f' },
} satisfies Record<string, Sign>;
type SignName = keyof typeof SIGNS;
const SIGN_CELLS: Record<string, Cell> = Object.fromEntries(
  Object.keys(SIGNS).map((name, i): [string, Cell] => [name, [(i % 4) * 256, 896 + Math.floor(i / 4) * 64, 256, 64]]),
);
function plateCell(kind: Kind, slot: number): Cell {
  const grid = (columns: number, top: number, w: number, h: number): Cell => [
    (slot % columns) * w,
    top + Math.floor(slot / columns) * h,
    w,
    h,
  ];
  if (kind === 'tram') return grid(16, 512, 64, 32);
  if (kind === 'scooter') return grid(16, 640, 64, 64);
  return grid(8, kind === 'patrol' ? 256 : 0, 128, 32);
}

const atlas = () =>
  canvas(SIZE, SIZE, (g) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.fillRect(0, 0, SIZE, SIZE);
    g.fillStyle = '#111';
    g.font = '700 32px "Barlow Semi Condensed"';
    // a taxi stands for every kind with ordinary plates
    for (const kind of ['taxi', 'patrol', 'scooter', 'tram'] as const)
      for (let slot = 0; slot < PLATE_COUNT; slot++) {
        const [x, y, w] = plateCell(kind, slot);
        for (const [row, line] of registration(kind, slot).split('\n').entries())
          g.fillText(line, x + w / 2, y + 16 + row * 32, w - 8);
      }
    for (const [name, { text, ink, ground }] of Object.entries(SIGNS)) {
      const [x, y, w, h] = SIGN_CELLS[name];
      g.fillStyle = ground;
      g.fillRect(x, y, w, h);
      g.fillStyle = ink;
      g.font = '700 46px "Barlow Semi Condensed", "Chiron Hei HK"';
      g.fillText(text, x + w / 2, y + h / 2, w - 14);
    }
  });

/** A flat board on the outside of a vehicle, in metres from the middle of its floor. */
interface Board {
  /** How far out it is. Positive is the front or the left, negative is the rear or the right. */
  out: number;
  y: number;
  width: number;
  height: number;
  /** On a side: how far towards the front its middle is. Left out for a board on the front or the rear. */
  along?: number;
}
type Mount = readonly [out: number, y: number];
const plates = (front: Mount, rear: Mount): readonly Board[] =>
  [front, rear].map(([out, y]) => ({ out, y, width: 0.51, height: 0.12 }));
/** The plate on the rear of anything but a tram is yellow. */
const PLATES: Record<Kind, readonly Board[]> = {
  taxi: plates([2.421, 0.37], [-2.381, 0.565]),
  sedan: plates([2.386, 0.37], [-2.346, 0.565]),
  patrol: plates([2.386, 0.37], [-2.346, 0.565]),
  coupe: plates([2.422, 0.414], [-1.945, 0.545]),
  van: plates([2.477, 0.46], [-2.477, 0.505]),
  minibus: plates([3.327, 0.46], [-3.327, 0.505]),
  bus: plates([5.427, 0.46], [-5.427, 0.505]),
  tram: [4.14, -4.14].map((out) => ({ out, y: 2.26, width: 0.42, height: 0.22 })),
  scooter: [{ out: -0.952, y: 0.59, width: 0.22, height: 0.175 }],
};
const both = (sign: SignName, board: Board): readonly (readonly [SignName, Board])[] =>
  [1, -1].map((side) => [sign, { ...board, out: side * board.out }] as const);
const LETTERING: Partial<Record<Kind, readonly (readonly [SignName, Board])[]>> = {
  taxi: [
    ...both('taxiRoof', { out: 0.091, y: 1.62, width: 0.54, height: 0.135 }),
    ...both('taxiDoor', { out: 0.861, y: 0.68, width: 0.65, height: 0.185, along: 0.32 }),
  ],
  patrol: both('police', { out: 0.884, y: 0.669, width: 0.76, height: 0.18, along: 0.35 }),
  bus: [['saiYingPun', { out: 5.451, y: 2.37, width: 2.12, height: 0.46 }]],
  minibus: [
    ['university', { out: 3.351, y: 2.39, width: 1.4, height: 0.3 }],
    ...both('minibus', { out: 1.046, y: 2.548, width: 2.35, height: 0.192, along: 0 }),
  ],
};
const TRAM_BLIND: Board = { out: 4.15, y: 3.89, width: 1.38, height: 0.31 };
/** A taxi carries the most: two plates and four signs. */
const MAX = PLATE_COUNT * 6;
const CORNERS = [
  [-0.5, -0.5],
  [0.5, -0.5],
  [0.5, 0.5],
  [-0.5, 0.5],
] as const;
/** Pixels kept free along the edge of a cell, so its neighbour does not bleed in. */
const MARGIN = 2;
const WHITE = [1, 1, 1] as const;
const YELLOW = [1, 0.66, 0.02] as const;
const stream = (size: number) => new BufferAttribute(new Float32Array(MAX * 4 * size), size).setUsage(DynamicDrawUsage);
const corner = new Vector3();

export class VehicleLettering {
  private readonly pos = stream(3);
  private readonly uv = stream(2);
  private readonly tint = stream(3);
  private readonly mesh: Mesh;
  private count = 0;

  constructor(group: Group) {
    const g = new BufferGeometry();
    g.setAttribute('position', this.pos);
    g.setAttribute('uv', this.uv);
    g.setAttribute('color', this.tint);
    g.setIndex(Array.from({ length: MAX * 6 }, (_, i) => 4 * Math.floor(i / 6) + [0, 1, 2, 0, 2, 3][i % 6]));
    const material = new MeshBasicNodeMaterial({ map: atlas(), vertexColors: true });
    this.mesh = new Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    group.add(this.mesh);
  }

  clear() {
    this.count = 0;
  }

  private board(car: Vehicle, [u, v, w, h]: Cell, b: Board, tint: readonly [number, number, number] = WHITE) {
    if (this.count >= MAX) return;
    for (let i = 0; i < 4; i++) {
      const [across, up] = CORNERS[i];
      // seen from outside, a board on the rear or the right runs the other way
      const offset = across * b.width * Math.sign(b.out);
      if (b.along === undefined) corner.set(offset, b.y + up * b.height, b.out);
      else corner.set(b.out, b.y + up * b.height, b.along - offset);
      corner.applyQuaternion(car.rotation).add(car.mesh.position);
      const at = this.count * 4 + i;
      this.pos.setXYZ(at, corner.x, corner.y, corner.z);
      this.uv.setXY(at, (u + (across > 0 ? w - MARGIN : MARGIN)) / SIZE, (v + (up > 0 ? MARGIN : h - MARGIN)) / SIZE);
      this.tint.setXYZ(at, ...tint);
    }
    this.count++;
  }
  private sign(car: Vehicle, name: SignName, board: Board) {
    this.board(car, SIGN_CELLS[name], board);
  }

  add(car: Vehicle) {
    const { kind } = car;
    const plate = plateCell(kind, car.plateIndex);
    for (const board of PLATES[kind]) this.board(car, plate, board, kind !== 'tram' && board.out < 0 ? YELLOW : WHITE);
    for (const [name, board] of LETTERING[kind] ?? []) this.sign(car, name, board);
    if (kind === 'tram') this.sign(car, car.forward.x > 0 ? 'sheungWan' : 'kennedyTown', TRAM_BLIND);
  }

  commit() {
    this.mesh.visible = this.count > 0;
    this.mesh.geometry.setDrawRange(0, this.count * 6);
    if (this.count)
      for (const a of [this.pos, this.uv, this.tint]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, this.count * 4 * a.itemSize);
        a.needsUpdate = true;
      }
  }
}
