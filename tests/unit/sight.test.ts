import { BoxGeometry, Mesh, Vector3 } from 'three/webgpu';
import { expect, it } from 'vitest';

import { roomOf, Sight } from '../../src/world/sight/sight';

const HERE = new Vector3(1, 1, 1);
const THERE = new Vector3(100, 1, 1);
const box = () => new Mesh(new BoxGeometry());
/** Ten things, of which only the last two are seen from here. */
const city = (count = 10, off = 0) => {
  const meshes = Array.from({ length: count }, box);
  const sight = new Sight(meshes);
  const head = Int32Array.from([10, 1, sight.stamp() + off, roomOf(HERE.x, HERE.y, HERE.z)]);
  sight.use(Uint8Array.from([...new Uint8Array(head.buffer), 0, 0b11]).buffer);
  return { sight, shown: () => meshes.map((m) => m.layers.isEnabled(0)) };
};

it('leaves out what is not seen from the room you are in, and brings it back in a room it knows nothing about', () => {
  const { sight, shown } = city();
  sight.update(HERE);
  expect(shown().map(Number).join('')).toBe('0000000011');
  sight.update(THERE);
  expect(shown().every(Boolean)).toBe(true);
});

it('hides nothing by a table for another city', () => {
  for (const { sight, shown } of [city(11), city(10, 1)]) {
    sight.update(HERE);
    expect(shown().every(Boolean)).toBe(true);
  }
});

it('has a stamp that changes when something moves', () => {
  const moved = box();
  moved.geometry.translate(0, 0, 0.5);
  expect(new Sight([box()]).stamp()).toBe(new Sight([box()]).stamp());
  expect(new Sight([moved]).stamp()).not.toBe(new Sight([box()]).stamp());
});
