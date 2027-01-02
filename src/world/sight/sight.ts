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
  private rooms = new Int32Array();
  private seen = new Uint8Array();
  /** Where every mesh stands in the table, or -1 for one that it does not know. */
  private places: readonly number[] = [];
  private key = NaN;
  private room = -1;
  /** How many meshes have come, gone or changed since the table was made. */
  stale: number;

  /** Until the table is here, and wherever it knows nothing about, everything is drawn. */
  constructor(private readonly meshes: readonly Mesh[]) {
    this.stale = meshes.length;
  }

  /** Every mesh, with the block of each of its triangles. */
  sorted() {
    return this.meshes.map((mesh) => ({ mesh, blocks: blocks(mesh) }));
  }
  /** A number for every mesh that changes with its shape, to tell whether the table is still about this one. */
  prints() {
    return Int32Array.from(this.meshes, ({ geometry }) => {
      let sum = 7;
      for (const v of geometry.getAttribute('position').array) sum = (Math.imul(sum, 31) + Math.round(v * 100)) | 0;
      return sum;
    });
  }
  /**
   * The table: how many meshes it is about, how many rooms, the prints, the rooms, and for every mesh a bit in each room.
   * After a change to the city the game does without it, which is slower. In a hurry it still serves for the meshes that
   * are the same, and the others are always drawn: only what a removed building used to hide can then be missing.
   */
  use(table: ArrayBuffer, hurry = false) {
    if (table.byteLength < 8) return;
    const [meshes, rooms] = new Int32Array(table, 0, 2);
    const [then, now] = [new Int32Array(table, 8, meshes), this.prints()];
    this.places = Array.from(now, (print) => then.indexOf(print));
    this.stale = this.places.filter((p) => p < 0).length + then.filter((print) => !now.includes(print)).length;
    if (this.stale && !hurry) return;
    this.rooms = new Int32Array(table, 8 + meshes * 4, rooms);
    this.seen = new Uint8Array(table, 8 + (meshes + rooms) * 4);
  }
  update({ x, y, z }: Vector3) {
    const key = roomOf(x, y, z);
    if (key === this.key) return;
    this.key = key;
    const room = this.rooms.indexOf(key);
    if (room === this.room) return;
    this.room = room;
    for (const [i, { layers }] of this.meshes.entries()) {
      const place = this.places[i];
      // by layer and not by `visible`: out of sight, it still casts its shadow
      if (room < 0 || place < 0 || this.seen[(place >> 3) * this.rooms.length + room] & (1 << (place & 7)))
        layers.enable(0);
      else layers.disable(0);
    }
  }
}
