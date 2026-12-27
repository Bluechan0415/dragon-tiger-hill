/**
 * Leaves out scenery that walls and hills hide. What can be seen from where never changes, so `bun run sight` works it out
 * once and it ships with the build. While you play it costs one look at a table for every few metres walked.
 */
import type { Mesh, Vector3 } from 'three/webgpu';

/** The city in blocks of 16 metres. A triangle belongs to the block its middle is in. */
const blockOf = (x: number, y: number, z: number) =>
  (Math.floor(x / 16) + 64) | ((Math.floor(z / 16) + 64) << 7) | ((Math.floor(y / 16) + 2) << 14);
/** Size of the boxes the camera can be in, along x, y and z. */
export const ROOM = [8, 5, 8] as const;
export const roomOf = (x: number, y: number, z: number) =>
  (Math.floor(x / ROOM[0]) + 128) | ((Math.floor(z / ROOM[2]) + 128) << 8) | ((Math.floor(y / ROOM[1]) + 4) << 16);

/** The block of every triangle. */
function blocks({ geometry: { attributes, index } }: Mesh): Int32Array {
  const { position: p } = attributes;
  const at = (v: number) => (index ? index.getX(v) : v);
  return Int32Array.from({ length: (index?.count ?? p.count) / 3 }, (_, t) => {
    const [a, b, c] = [at(t * 3), at(t * 3 + 1), at(t * 3 + 2)];
    return blockOf(
      (p.getX(a) + p.getX(b) + p.getX(c)) / 3,
      (p.getY(a) + p.getY(b) + p.getY(c)) / 3,
      (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3,
    );
  });
}

export class Sight {
  private readonly rooms = new Map<number, number>();
  private seen = new Uint8Array();
  private room = -1;

  /** Until the table is here, and wherever it knows nothing about, everything is drawn. */
  constructor(private readonly meshes: readonly Mesh[]) {}

  /** Every mesh, with the block of each of its triangles. */
  sorted() {
    return this.meshes.map((mesh) => ({ mesh, blocks: blocks(mesh) }));
  }
  /** A number that changes with the scenery, to tell whether the table is still about this city. */
  stamp() {
    let sum = 7;
    for (const { geometry } of this.meshes)
      for (const v of geometry.getAttribute('position').array) sum = (Math.imul(sum, 31) + Math.round(v * 100)) | 0;
    return sum;
  }
  /** The stamp of the city that the table was made for. */
  made = 0;
  /** The table: how many meshes it is about, how many rooms, its stamp, the rooms, and a bit for every mesh seen from each. */
  use(table: ArrayBuffer) {
    if (table.byteLength < 12) return;
    const [meshes, rooms, stamp] = new Int32Array(table, 0, 3);
    this.made = stamp;
    // made for another version of the city: slower without it, but with it new buildings could be missing
    if (meshes !== this.meshes.length || stamp !== this.stamp()) return;
    new Int32Array(table, 12, rooms).forEach((room, i) => this.rooms.set(room, i));
    this.seen = new Uint8Array(table, 12 + rooms * 4);
  }
  update({ x, y, z }: Vector3) {
    const room = this.rooms.get(roomOf(x, y, z)) ?? -1;
    if (room === this.room) return;
    this.room = room;
    const from = room * Math.ceil(this.meshes.length / 8);
    for (const [i, { layers }] of this.meshes.entries()) {
      // by layer and not by `visible`: out of sight, it still casts its shadow
      if (room < 0 || this.seen[from + (i >> 3)] & (1 << (i & 7))) layers.enable(0);
      else layers.disable(0);
    }
  }
}
