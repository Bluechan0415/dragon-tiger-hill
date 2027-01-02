import { BoxGeometry, Mesh, Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';

import { roomOf, Sight } from '../../src/world/sight/sight';

const HERE = new Vector3(1, 1, 1);
const THERE = new Vector3(100, 1, 1);
const box = (x: number) => new Mesh(new BoxGeometry().translate(x, 0, 0));
const row = (length: number) => Array.from({ length }, (_, i) => box(i));
/** A table about ten things, of which only the last two are seen from here. */
const table = () => {
  const head = Int32Array.from([10, 1, ...new Sight(row(10)).prints(), roomOf(HERE.x, HERE.y, HERE.z)]);
  return Uint8Array.from([...new Uint8Array(head.buffer), 0, 0b11]).buffer;
};
const from = (at: Vector3, meshes: Mesh[], hurry = false) => {
  const sight = new Sight(meshes);
  sight.use(table(), hurry);
  sight.update(at);
  return { stale: sight.stale, shown: meshes.map((m) => Number(m.layers.isEnabled(0))).join('') };
};

it('leaves out what is not seen from the room you are in, and nothing in a room it knows nothing about', () => {
  expect(from(HERE, row(10))).toEqual({ stale: 0, shown: '0000000011' });
  expect(from(THERE, row(10))).toEqual({ stale: 0, shown: '1111111111' });
});

it('hides nothing by a table for another city', () => {
  expect(from(HERE, row(11))).toEqual({ stale: 1, shown: '11111111111' });
  expect(from(HERE, row(9))).toEqual({ stale: 1, shown: '111111111' });
  expect(from(HERE, [box(0.5), ...row(10).slice(1)])).toEqual({ stale: 2, shown: '1111111111' });
});

it('in a hurry leaves out what has not changed, wherever it stands now, and always draws the rest', () => {
  const [moved, added] = [box(0.5), box(20)];
  expect(from(HERE, [added, moved, ...row(10).slice(1)], true)).toEqual({ stale: 3, shown: '11000000011' });
});
