import { type BufferGeometry, Matrix4, Vector3 } from 'three/webgpu';
import { expect, it, vi } from 'vitest';

import { GeometryBuilder } from '../../src/core/geometry/geometry-builder';
import { buildCampus } from '../../src/world/buildings/campus';
import { boxes, posts } from '../../src/world/colliders';
import { terrainY } from '../../src/world/layout';

vi.mock('../../src/world/atmosphere/lightmap', () => ({ addLight: () => () => undefined }));

/** Whether something solid is at a spot, or within `near` metres beside it. */
const solidAt = ({ x, y, z }: Vector3, near: number) =>
  posts.some((p) => Math.hypot(p.x - x, p.z - z) < p.radius + near && Math.abs(p.y - y) <= p.hy) ||
  boxes.some((b) => {
    const [dx, dz, c, s] = [x - b.x, z - b.z, Math.cos(b.ry), Math.sin(b.ry)];
    return (
      Math.abs(dx * c - dz * s) <= b.hx + near &&
      Math.abs(dx * s + dz * c) <= b.hz + near &&
      Math.abs(b.y - y) <= b.hy + 0.1
    );
  });

it('makes every free-standing column and post on the campus and the pier solid', () => {
  /** The middle of each thin, tall thing that reaches the ground, at about chest height. */
  const uprights: Vector3[] = [];
  const k = new GeometryBuilder();
  const note = (x: number, base: number, z: number, wide: number, tall: number) => {
    if (wide > 0.9 || wide < 0.09 || tall < 2) return;
    const p = new Vector3(x, base, z).applyMatrix4(k.m);
    const above = p.y - terrainY(p.x, p.z);
    // beyond the quay is the sea, where the barges carry their cranes
    if (above > -3 && above < 1.5 && p.z > -342) uprights.push(p.setY(p.y + 1.2));
  };
  const box = k.box.bind(k);
  vi.spyOn(k, 'box').mockImplementation((s, x, y, z, sx, sy, sz, skip, v0) => {
    note(x, y, z, Math.max(sx, sz), sy);
    box(s, x, y, z, sx, sy, sz, skip, v0);
  });
  const add = k.add.bind(k);
  vi.spyOn(k, 'add').mockImplementation((s, geometry: BufferGeometry, local, uv) => {
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox;
    if (bounds) {
      const size = bounds.getSize(new Vector3());
      const middle = bounds.getCenter(new Vector3()).applyMatrix4(local ?? new Matrix4());
      note(middle.x, middle.y - size.y / 2, middle.z, Math.max(size.x, size.z), size.y);
    }
    add(s, geometry, local, uv);
  });
  buildCampus(k);
  expect(uprights.length).toBeGreaterThan(50);
  // what stands against a wall, such as a fin or a window frame, is stopped by the wall
  const loose = uprights.filter((p) => !solidAt(p, 0.7));
  expect(loose.map((p) => p.toArray().map(Math.round))).toEqual([]);
});
